/**
 * Builds the optimistic Onyx updates for transaction violations and auto-selected categories and tags after a policy's categories,
 * tags, vendors, taxes or rules change. Kept out of ReportUtils so ReportUtils doesn't import ViolationsUtils.
 */
import type PolicyData from '@hooks/usePolicyData/types';

import {hasDependentTags as hasDependentTagsPolicyUtils} from '@libs/PolicyUtils';
import {isInvoiceReport} from '@libs/ReportTypeAndStatus';
import {isOpenOrProcessingReport} from '@libs/ReportUtils';

import type {PolicyTagList} from '@pages/workspace/tags/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyCategory, PolicyTagLists, PolicyTags, PolicyVendor, PolicyVendors, Report, ReportTransactionsAndViolations, Transaction} from '@src/types/onyx';
import type {OnyxData} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import Onyx from 'react-native-onyx';

import ViolationsUtils from './ViolationsUtils';

type PolicyOptimisticOnyxData = OnyxData<
    | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
    | typeof ONYXKEYS.COLLECTION.POLICY
    | typeof ONYXKEYS.COLLECTION.POLICY_TAGS
    | typeof ONYXKEYS.COLLECTION.POLICY_VENDORS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION
>;

/**
 * Returns the list of policy reports (excluding invoice reports) that have transactions to evaluate.
 */
function getNonInvoiceReportItemsForPolicy(policyData: PolicyData): Array<{report: Report; transactionsAndViolations: ReportTransactionsAndViolations}> {
    return policyData.reports.reduce<Array<{report: Report; transactionsAndViolations: ReportTransactionsAndViolations}>>((acc, report) => {
        if (isInvoiceReport(report)) {
            return acc;
        }
        const reportTransactionsAndViolations = policyData.transactionsAndViolations[report.reportID];
        if (!isEmptyObject(reportTransactionsAndViolations) && !isEmptyObject(reportTransactionsAndViolations.transactions)) {
            acc.push({report, transactionsAndViolations: reportTransactionsAndViolations});
        }
        return acc;
    }, []);
}

/**
 * Merges the existing policy data with the optimistic update payloads to produce the post-update view
 * used by both auto-selection and violation calculation.
 */
function getOptimisticPolicyState(
    policyData: PolicyData,
    policyUpdate: Partial<Policy>,
    categoriesUpdate: Record<string, Partial<PolicyCategory>>,
    tagListsUpdate: Record<string, Partial<PolicyTagList>>,
    vendorsUpdate: Record<string, Partial<PolicyVendor>> = {},
) {
    const isPolicyUpdateEmpty = isEmptyObject(policyUpdate);
    const isCategoriesUpdateEmpty = isEmptyObject(categoriesUpdate);
    const isTagListsUpdateEmpty = isEmptyObject(tagListsUpdate);
    const isVendorsUpdateEmpty = isEmptyObject(vendorsUpdate);

    const optimisticPolicy = isPolicyUpdateEmpty ? policyData.policy : {...policyData.policy, ...policyUpdate};

    const optimisticCategories = isCategoriesUpdateEmpty
        ? policyData.categories
        : {
              ...Object.fromEntries(Object.entries(policyData.categories).filter(([categoryName]) => !(categoryName in categoriesUpdate) || !!categoriesUpdate[categoryName])),
              ...Object.entries(categoriesUpdate).reduce<PolicyCategories>((acc, [categoryName, categoryUpdate]) => {
                  if (!categoryUpdate) {
                      return acc;
                  }
                  acc[categoryName] = {
                      ...(policyData.categories?.[categoryName] ?? {}),
                      ...categoryUpdate,
                  };
                  return acc;
              }, {}),
          };

    const optimisticTagLists = isTagListsUpdateEmpty
        ? policyData.tags
        : {
              ...Object.fromEntries(Object.entries(policyData.tags ?? {}).filter(([tagListName]) => !(tagListName in tagListsUpdate) || !!tagListsUpdate[tagListName])),
              ...Object.entries(tagListsUpdate).reduce<PolicyTagLists>((acc, [tagListName, tagListUpdate]) => {
                  if (!tagListUpdate) {
                      return acc;
                  }

                  const tagList = policyData.tags?.[tagListName];
                  const tags = tagList?.tags ?? {};
                  const tagsUpdate = tagListUpdate?.tags ?? {};

                  acc[tagListName] = {
                      ...tagList,
                      ...tagListUpdate,
                      tags: {
                          ...((): PolicyTags => {
                              // Shallow-copy the existing tags instead of rebuilding the map through
                              // Object.fromEntries(Object.entries(...).filter(...)). For very large tag lists
                              // (tens of thousands of entries) that entries/filter/fromEntries round-trip is a
                              // heavy synchronous cost that runs on every single-tag toggle; a spread skips the
                              // intermediate arrays. Deletions (a falsy update) are still dropped to preserve the
                              // previous filter's semantics.
                              const optimisticTags: PolicyTags = {...tags};
                              for (const [tagName, tagUpdate] of Object.entries(tagsUpdate)) {
                                  if (!tagUpdate) {
                                      delete optimisticTags[tagName];
                                      continue;
                                  }
                                  optimisticTags[tagName] = {
                                      ...(tags[tagName] ?? {}),
                                      ...tagUpdate,
                                  };
                              }
                              return optimisticTags;
                          })(),
                      },
                  };
                  return acc;
              }, {}),
          };

    const optimisticVendors: PolicyVendors | undefined = isVendorsUpdateEmpty
        ? policyData.vendors
        : {
              ...(policyData.vendors ?? {}),
              ...Object.entries(vendorsUpdate).reduce<PolicyVendors>((acc, [vendorID, vendorUpdate]) => {
                  const existingVendor = policyData.vendors?.[vendorID];
                  if (!vendorUpdate || !existingVendor) {
                      return acc;
                  }
                  acc[vendorID] = {
                      ...existingVendor,
                      ...vendorUpdate,
                  };
                  return acc;
              }, {}),
          };

    const hasDependentTagsValue = hasDependentTagsPolicyUtils(optimisticPolicy, optimisticTagLists);

    return {
        optimisticPolicy,
        optimisticCategories,
        optimisticTagLists,
        optimisticVendors,
        hasDependentTagsValue,
        isPolicyUpdateEmpty,
        isCategoriesUpdateEmpty,
        isTagListsUpdateEmpty,
        isVendorsUpdateEmpty,
    };
}

/**
 * Auto-selects the sole remaining enabled category/tag for transactions on open or processing reports
 * when a category/tag is being deleted or disabled. Pushes optimistic transaction merges and matching
 * failure rollbacks to the provided OnyxData object, and returns the per-transaction updates so callers
 * can hand them to `pushTransactionViolationsOnyxData` for violation recomputation.
 *
 * Call this BEFORE `pushTransactionViolationsOnyxData` so that violations are recomputed against
 * the auto-selected values (suppressing the violation that would otherwise be created).
 */
function pushTransactionAutoSelectionsOnyxData(
    onyxData: PolicyOptimisticOnyxData,
    policyData: PolicyData,
    policyUpdate: Partial<Policy> = {},
    categoriesUpdate: Record<string, Partial<PolicyCategory>> = {},
    tagListsUpdate: Record<string, Partial<PolicyTagList>> = {},
): Map<string, Partial<Transaction>> {
    const autoSelections = new Map<string, Partial<Transaction>>();

    // Auto-selection is only meaningful when categories or tag lists are being updated
    if (isEmptyObject(categoriesUpdate) && isEmptyObject(tagListsUpdate)) {
        return autoSelections;
    }

    const nonInvoiceReportItems = getNonInvoiceReportItemsForPolicy(policyData);
    if (nonInvoiceReportItems.length === 0) {
        return autoSelections;
    }

    const {optimisticCategories, optimisticTagLists} = getOptimisticPolicyState(policyData, policyUpdate, categoriesUpdate, tagListsUpdate);

    const enabledCategoryKeys = Object.entries(optimisticCategories)
        .filter(([, cat]) => cat.enabled && cat.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map(([key]) => key);
    const singleRemainingCategory = enabledCategoryKeys.length === 1 ? enabledCategoryKeys.at(0) : undefined;

    // A category counts as "removed" by this update only when it's deleted or flipped disabled. The backend
    // auto-replaces transactions solely on a delete/disable, so an enable-only update (or toggling an unrelated
    // category) must not rewrite any transaction client-side.
    const removedCategoryKeys = new Set(
        Object.entries(categoriesUpdate)
            .filter(([, categoryUpdate]) => !categoryUpdate || categoryUpdate.enabled === false || categoryUpdate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            .map(([key]) => key),
    );

    const tagListKeys = Object.keys(optimisticTagLists);

    // Auto-replace is scoped to single-level tags only. Web-E's removeTags() throws "NTagging not supported yet" for
    // multi-level tag lists, and the auto-replace metadata we send to Auth doesn't carry tagListIndex/tagListName,
    // so the backend can't know which level of the multi-level tag string should be replaced. Multi-level support
    // is tracked as a separate NTag follow-up.
    let singleRemainingTag: string | undefined;
    let removedTagKeys = new Set<string>();
    if (tagListKeys.length === 1) {
        const tagListName = tagListKeys.at(0) ?? '';
        const enabledTagKeys = Object.entries(optimisticTagLists[tagListName]?.tags ?? {})
            .filter(([, tag]) => tag.enabled && tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            .map(([key]) => key);
        singleRemainingTag = enabledTagKeys.length === 1 ? enabledTagKeys.at(0) : undefined;
        removedTagKeys = new Set(
            Object.entries(tagListsUpdate[tagListName]?.tags ?? {})
                .filter(([, tagUpdate]) => !tagUpdate || tagUpdate.enabled === false || tagUpdate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                .map(([key]) => key),
        );
    }

    for (const {
        report,
        transactionsAndViolations: {transactions},
    } of nonInvoiceReportItems) {
        if (!isOpenOrProcessingReport(report)) {
            continue;
        }

        for (const transaction of Object.values(transactions)) {
            const transactionUpdates: Partial<Transaction> = {};
            const transactionRollback: Partial<Transaction> = {};

            // Category auto-select: only when this update deletes/disables the transaction's own category and a
            // single enabled category remains to move it to. Matches the backend, which auto-replaces on a
            // delete/disable — never on an enable-only update.
            if (singleRemainingCategory && transaction.category && removedCategoryKeys.has(transaction.category)) {
                transactionUpdates.category = singleRemainingCategory;
                transactionRollback.category = transaction.category;
            }

            // Single-level tag auto-select: same rule — only when this update deletes/disables the transaction's
            // own tag and a single enabled tag remains.
            if (singleRemainingTag && tagListKeys.length === 1 && transaction.tag && removedTagKeys.has(transaction.tag)) {
                transactionUpdates.tag = singleRemainingTag;
                transactionRollback.tag = transaction.tag;
            }

            if (Object.keys(transactionUpdates).length === 0) {
                continue;
            }

            autoSelections.set(transaction.transactionID, transactionUpdates);

            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: transactionUpdates,
            });
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: transactionRollback,
            });
        }
    }

    return autoSelections;
}

/**
 * Updates optimistic transaction violations to OnyxData for the given policy and categories onyx update.
 *
 * Pass the map returned by `pushTransactionAutoSelectionsOnyxData` as `transactionAutoSelections` so
 * a transaction whose category/tag was just auto-replaced is evaluated against the new value (and does
 * not get a stale `*OutOfPolicy` violation).
 *
 * @param onyxData - The OnyxData object to push updates to
 * @param policyData - The current policy Data
 * @param policyUpdate - Changed policy properties, if none pass empty object
 * @param categoriesUpdate - Changed categories properties, if none pass empty object
 * @param tagListsUpdate - Changed tag properties, if none pass empty object
 * @param transactionAutoSelections - Auto-selected category/tag updates per transactionID (from `pushTransactionAutoSelectionsOnyxData`)
 * @param vendorsUpdate - Changed vendor properties, if none pass empty object
 */
function pushTransactionViolationsOnyxData(
    onyxData: PolicyOptimisticOnyxData,
    policyData: PolicyData,
    isVendorMatchingBetaEnabled: boolean | undefined,
    policyUpdate: Partial<Policy> = {},
    categoriesUpdate: Record<string, Partial<PolicyCategory>> = {},
    tagListsUpdate: Record<string, Partial<PolicyTagList>> = {},
    transactionAutoSelections: Map<string, Partial<Transaction>> = new Map<string, Partial<Transaction>>(),
    vendorsUpdate: Record<string, Partial<PolicyVendor>> = {},
) {
    const nonInvoiceReportItems = getNonInvoiceReportItemsForPolicy(policyData);
    if (nonInvoiceReportItems.length === 0) {
        return;
    }

    const {
        optimisticPolicy,
        optimisticCategories,
        optimisticTagLists,
        optimisticVendors,
        hasDependentTagsValue,
        isPolicyUpdateEmpty,
        isCategoriesUpdateEmpty,
        isTagListsUpdateEmpty,
        isVendorsUpdateEmpty,
    } = getOptimisticPolicyState(policyData, policyUpdate, categoriesUpdate, tagListsUpdate, vendorsUpdate);

    if (isPolicyUpdateEmpty && isCategoriesUpdateEmpty && isTagListsUpdateEmpty && isVendorsUpdateEmpty) {
        return;
    }

    // taxOutOfPolicy depends only on tax tracking, tax rates and the transaction's own tax data — none of
    // which a category/tag/rules toggle changes. Only let the recompute touch it when the update concerns
    // tax tracking, otherwise an unrelated toggle would flash a spurious "tax no longer valid" violation.
    const isTaxTrackingUpdate = policyUpdate.tax !== undefined;
    const enabledTagsByListName = ViolationsUtils.getEnabledTagsByListName(optimisticTagLists, hasDependentTagsValue);

    // Fast path for a pure single-level tag enable/disable. Toggling one tag can only change the tag
    // violations of transactions that currently hold that tag (plus any transaction whose tag was just
    // auto-selected); every other transaction keeps its existing violations. Restricting the recompute to
    // those transactions turns an O(reports × transactions × tags) pass — which froze the JS thread for a
    // minute on very large tag lists — into O(affected transactions). If any guard below fails we leave
    // `affectedTagNames` undefined and fall back to the full recompute to stay correct:
    // - only a tag-list update (no policy/category change),
    // - a single-level list (multi-level `transaction.tag` is colon-joined and can't be matched by name),
    // - not dependent tags (a toggle there can affect tag *combinations*), and
    // - the list keeps the same "has any enabled tag" state before/after — otherwise the list-wide
    //   `missingTag` calculation for *tagless* transactions changes and they'd be skipped incorrectly.
    let affectedTagNames: Set<string> | undefined;
    const tagListNames = Object.keys(optimisticTagLists ?? {});
    if (isPolicyUpdateEmpty && isCategoriesUpdateEmpty && !isTagListsUpdateEmpty && isVendorsUpdateEmpty && !hasDependentTagsValue && tagListNames.length === 1) {
        const tagListName = tagListNames.at(0) ?? '';
        const originalTags = policyData.tags?.[tagListName]?.tags ?? {};
        const hadEnabledTagsBefore = ViolationsUtils.hasEnabledTags(originalTags);
        const hasEnabledTagsAfter = enabledTagsByListName.get(tagListName) ?? false;
        if (hadEnabledTagsBefore === hasEnabledTagsAfter) {
            affectedTagNames = new Set(Object.keys(tagListsUpdate[tagListName]?.tags ?? {}));
        }
    }

    // Fast path: a vendor-only toggle only affects transactions holding the toggled vendor(s).
    const isVendorOnlyUpdate = isPolicyUpdateEmpty && isCategoriesUpdateEmpty && isTagListsUpdateEmpty && !isVendorsUpdateEmpty;
    const affectedVendorIDs = isVendorOnlyUpdate ? new Set(Object.keys(vendorsUpdate)) : undefined;

    // Fast path: a category-only update cannot change the violations of transactions that use another category.
    const isCategoryOnlyUpdate = isPolicyUpdateEmpty && !isCategoriesUpdateEmpty && isTagListsUpdateEmpty && isVendorsUpdateEmpty;
    const affectedCategoryNames = isCategoryOnlyUpdate ? new Set(Object.keys(categoriesUpdate)) : undefined;

    for (const {
        transactionsAndViolations: {transactions, violations},
    } of nonInvoiceReportItems) {
        for (const transaction of Object.values(transactions)) {
            // Fast path: a single-tag toggle only affects transactions holding the toggled tag(s) or one
            // whose tag was just auto-selected. Skip the recompute for every other transaction.
            if (affectedTagNames && !transactionAutoSelections.has(transaction.transactionID) && !(transaction.tag && affectedTagNames.has(transaction.tag))) {
                continue;
            }

            if (affectedCategoryNames && !transactionAutoSelections.has(transaction.transactionID) && !(transaction.category && affectedCategoryNames.has(transaction.category))) {
                continue;
            }

            // Fast path: a vendor-only toggle only affects transactions holding the toggled vendor(s).
            if (affectedVendorIDs && !transactionAutoSelections.has(transaction.transactionID)) {
                const transactionVendorID = transaction.comment?.vendor?.externalID;
                if (!transactionVendorID || !affectedVendorIDs.has(transactionVendorID)) {
                    continue;
                }
            }

            const pendingUpdate = transactionAutoSelections.get(transaction.transactionID);
            const modifiedTransaction = pendingUpdate ? {...transaction, ...pendingUpdate} : transaction;

            const existingViolations = violations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
            const optimisticViolations = ViolationsUtils.getViolationsOnyxData({
                updatedTransaction: modifiedTransaction,
                transactionViolations: existingViolations ?? [],
                policy: optimisticPolicy,
                policyTagList: optimisticTagLists,
                policyCategories: optimisticCategories,
                hasDependentTags: hasDependentTagsValue,
                isInvoiceTransaction: false,
                ownerLogin: undefined,
                isVendorMatchingBetaEnabled,
                policyVendors: optimisticVendors,
                enabledTagsByListName,
            });

            // Keep the pre-toggle taxOutOfPolicy state when the update isn't about tax tracking.
            const recomputedViolations = optimisticViolations.value;
            if (!isTaxTrackingUpdate && Array.isArray(recomputedViolations)) {
                const preservedTaxViolations = (existingViolations ?? []).filter((violation) => violation.name === CONST.VIOLATIONS.TAX_OUT_OF_POLICY);
                optimisticViolations.value = [...recomputedViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.TAX_OUT_OF_POLICY), ...preservedTaxViolations];
            }

            // Keep existing non-vendor violations when the update is only about vendors.
            if (isVendorOnlyUpdate && Array.isArray(optimisticViolations.value)) {
                const nonVendorViolations = (existingViolations ?? []).filter((violation) => violation.name !== CONST.VIOLATIONS.INACTIVE_VENDOR);
                const vendorViolations = optimisticViolations.value.filter((violation) => violation.name === CONST.VIOLATIONS.INACTIVE_VENDOR);
                optimisticViolations.value = [...nonVendorViolations, ...vendorViolations];
            }

            if (!isEmptyObject(optimisticViolations)) {
                onyxData.optimisticData?.push(optimisticViolations);
                onyxData.failureData?.push({
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                    value: existingViolations ?? null,
                });
            }
        }
    }
}

export {pushTransactionAutoSelectionsOnyxData, pushTransactionViolationsOnyxData};
export type {PolicyOptimisticOnyxData};
