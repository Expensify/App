import type {SearchFilterKey, SearchQueryJSON} from '@components/Search/types';

import DateUtils from '@libs/DateUtils';
import {getTransactionDisplayAmount, isExpenseReport, isOptimisticPersonalDetail} from '@libs/ReportUtils';
import {buildSpecificGroupQuery} from '@libs/SearchGroupQueryUtils';
import {buildCannedSearchQuery, buildSearchQueryJSON, getCurrentSearchQueryJSON, getDateFilterRange, getQueryHashes, matchesSearchFilterClauses} from '@libs/SearchQueryUtils';
import {expenseStatusActionMapping, getSuggestedSearches, isEligibleForStatus} from '@libs/SearchSuggestionUtils';
import type {SearchGroupKey} from '@libs/SearchUIUtils';
import {getAmount, getCurrency, getMerchant, getReimbursable, getTransactionFromAccountID} from '@libs/TransactionUtils';
import getTransactionRevertValues from '@libs/TransactionUtils/getTransactionRevertValues';
import {isInvalidMerchantValue} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {OnyxData} from '@src/types/onyx/Request';
import type {SearchMemberGroup, SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {toZonedTime} from 'date-fns-tz';
import Onyx from 'react-native-onyx';

import {getAllReportActionsFromIOU, getAllReports, getAllSnapshots, getAllTransactions, getCurrentUserPersonalDetails} from './index';

// The Spend footer's selections restrict nothing — they pick which figures the footer prints — so the query is judged
// as if they were not there, and a new expense still lands on the list, which matters most offline.
const FOOTER_FILTER_KEYS = new Set<SearchFilterKey>([
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY,
]);
type GetSearchOnyxUpdateParams = {
    transaction: OnyxTypes.Transaction;
    participant?: Participant;
    currentUserPersonalDetails?: CurrentUserPersonalDetails;
    iouReport?: OnyxEntry<OnyxTypes.Report>;
    iouAction?: OnyxEntry<OnyxTypes.ReportAction>;
    cardList?: OnyxEntry<OnyxTypes.CardList>;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    isFromOneTransactionReport?: boolean;
    isInvoice?: boolean;
    transactionThreadReportID: string | undefined;
    previousMoneyRequestAction?: {
        reportID: string;
        reportActionID: string;
    };
    /** Shared across expenses in a single move so each snapshot receives each policy once. */
    writtenSnapshotPolicyKeys?: Set<string>;
    /** Carries group totals across a move; null keeps an unconvertible group invalidated for the whole batch. */
    updatedSearchGroups?: Map<string, SearchMemberGroup | null>;
};

//  Determines whether the current search results should be optimistically updated
function shouldOptimisticallyUpdateSearch(
    currentSearchQueryJSON: Readonly<SearchQueryJSON>,
    iouReport: OnyxEntry<OnyxTypes.Report>,
    isInvoice: boolean | undefined,
    currentUserAccountID: number,
    transaction?: OnyxEntry<OnyxTypes.Transaction>,
    transactionFromAccountID = currentUserAccountID,
) {
    if (
        currentSearchQueryJSON.type !== CONST.SEARCH.DATA_TYPES.INVOICE &&
        currentSearchQueryJSON.type !== CONST.SEARCH.DATA_TYPES.EXPENSE &&
        currentSearchQueryJSON.type !== CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT
    ) {
        return false;
    }

    const policyFilters = currentSearchQueryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
    const matchesPolicyFilters = matchesSearchFilterClauses(policyFilters, (value, operator) => operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && iouReport?.policyID === String(value));
    if (!matchesPolicyFilters) {
        return false;
    }

    const shouldOptimisticallyUpdateByStatus = isEligibleForStatus(currentSearchQueryJSON, iouReport, transaction?.reportID);
    if (!shouldOptimisticallyUpdateByStatus) {
        return false;
    }

    // Similar hashes omit boolean values, so shortcut matching alone can admit an expense excluded by this filter.
    const reimbursableFilters = currentSearchQueryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE);
    const isReimbursable = getReimbursable(transaction);
    if (
        reimbursableFilters.length > 0 &&
        (!transaction ||
            !matchesSearchFilterClauses(
                reimbursableFilters,
                (value, operator) => operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && String(value) === (isReimbursable ? CONST.SEARCH.BOOLEAN.YES : CONST.SEARCH.BOOLEAN.NO),
            ))
    ) {
        return false;
    }

    // Merchant filters can be checked locally, so matching expenses must not wait for a server response, especially offline.
    const merchantFilters = currentSearchQueryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);
    if (merchantFilters.length) {
        if (!transaction) {
            return false;
        }
        const merchant = getMerchant(transaction).toLowerCase();
        const matchesMerchantFilters = matchesSearchFilterClauses(merchantFilters, (value, operator) => {
            const merchantFilter = String(value).toLowerCase();
            if (operator === CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS) {
                return merchant.includes(merchantFilter);
            }
            return operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && merchant === merchantFilter;
        });
        if (!matchesMerchantFilters) {
            return false;
        }
    }

    const validSearchTypes =
        (!isInvoice && currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE) ||
        (isInvoice && currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.INVOICE) ||
        (iouReport?.type === CONST.REPORT.TYPE.EXPENSE && currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);

    if (!validSearchTypes) {
        return false;
    }

    const isReportSearch = currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
    if (isReportSearch) {
        const toFilters = currentSearchQueryJSON.flatFilters.filter(({key}) => key === CONST.SEARCH.SYNTAX_FILTER_KEYS.TO);
        if (
            toFilters.length > 0 &&
            (iouReport?.managerID === undefined ||
                !matchesSearchFilterClauses(toFilters, (value, operator) => operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && String(value) === String(iouReport.managerID)))
        ) {
            return false;
        }

        // Reports use their creation date, not an expense date. Reuse Search's date boundaries for presets and comparisons.
        const dateFilters = currentSearchQueryJSON.flatFilters.filter(({key}) => key === CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE);
        const created = iouReport?.created ? DateUtils.formatMachineDateWithUTCTimeZone(iouReport.created) : undefined;
        // Report creation dates are UTC, so relative ranges must not cross calendar boundaries in the device's timezone.
        const now = dateFilters.length > 0 ? toZonedTime(new Date(), 'UTC') : undefined;
        if (
            dateFilters.length > 0 &&
            (!created ||
                !matchesSearchFilterClauses(dateFilters, (value, operator) => {
                    const {start, end} = getDateFilterRange(
                        {...currentSearchQueryJSON, flatFilters: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, filters: [{value, operator}]}]},
                        CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                        now,
                    );
                    return !!created && !!(start || end) && (!start || created >= start) && (!end || created <= end);
                }))
        ) {
            return false;
        }
    }

    // `status` and `policyID` are regular filters now, but they used to be root keys. They are already accounted for by the
    // status/policyID checks above, so they don't count as restrictive flat filters when deciding whether to optimistically update.
    const flatFilters = currentSearchQueryJSON.flatFilters.filter(
        (filter) =>
            !FOOTER_FILTER_KEYS.has(filter.key) &&
            filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT &&
            filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS &&
            filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID &&
            (!isReportSearch || (filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE && filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.TO)),
    );
    const hasNoFlatFilters = flatFilters.length === 0;

    // Admins can update another employee's expenses, so From filters must not use the acting user's identity.
    const itemFromAccountID = isInvoice ? currentUserAccountID : transactionFromAccountID;
    const fromAccountID = currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT ? iouReport?.ownerAccountID : itemFromAccountID;
    const fromAccountIDString = String(fromAccountID);
    const fromFilters = flatFilters.filter(({key}) => key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
    const matchesFromQuery: boolean =
        fromAccountID !== undefined &&
        fromFilters.length > 0 &&
        matchesSearchFilterClauses(fromFilters, (value, operator) => operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && String(value) === fromAccountIDString);

    // Shortcut hashes omit From values, so a matching shortcut must not bypass an excluded owner.
    if (fromFilters.length > 0 && !matchesFromQuery) {
        return false;
    }

    if (hasNoFlatFilters || (matchesFromQuery && fromFilters.length === flatFilters.length)) {
        return true;
    }

    const suggestedSearches = getSuggestedSearches(currentUserAccountID);
    // Workspace clauses have already matched above and must not change which action shortcut this query uses.
    const similarSearchHash = policyFilters.length
        ? getQueryHashes({
              ...currentSearchQueryJSON,
              flatFilters: currentSearchQueryJSON.flatFilters.filter((filter) => filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID),
          }).similarSearchHash
        : currentSearchQueryJSON.similarSearchHash;
    const submitQueryJSON = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SUBMIT].searchQueryJSON;
    const approveQueryJSON = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.APPROVE].searchQueryJSON;
    const unapprovedCashSimilarSearchHash = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH].similarSearchHash;

    const matchesSubmitQuery = submitQueryJSON?.similarSearchHash === similarSearchHash && expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.DRAFTS](iouReport);

    const matchesApproveQuery = approveQueryJSON?.similarSearchHash === similarSearchHash && expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING](iouReport);

    const matchesUnapprovedCashQuery =
        unapprovedCashSimilarSearchHash === similarSearchHash &&
        isExpenseReport(iouReport) &&
        (expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.DRAFTS](iouReport) || expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING](iouReport)) &&
        !!transaction &&
        isReimbursable;

    return matchesSubmitQuery || matchesApproveQuery || matchesUnapprovedCashQuery;
}

/**
 * The default Spend > Expenses and Reports pages render from the canned suggested-search snapshots
 * (`type:expense` / `type:expense_report`). Those snapshots normally get their `search.inputQuery`
 * only from the `search()` action when the page is actually opened (see Search.ts).
 * If the user never opened the page before going offline, that snapshot has no recorded query, so the
 * fan-out loop in `getSearchOnyxUpdate` never patches the snapshot the page reads and it stays empty.
 *
 * These canned queries are deterministic and don't depend on a visit, so we register their hashes here
 * and let the existing loop patch them exactly as it would after a visit. This is cheap: the query
 * strings are trivial to build and `buildSearchQueryJSON` is internally cached.
 */
function getDefaultSearchQueriesByHash(): Record<string, string> {
    const defaultQueryStrings = [buildCannedSearchQuery(), buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT})];
    const queriesByHash: Record<string, string> = {};
    for (const queryString of defaultQueryStrings) {
        const queryJSON = buildSearchQueryJSON(queryString);
        if (!queryJSON) {
            continue;
        }
        queriesByHash[queryJSON.hash] = queryString;
    }
    return queriesByHash;
}

function getSearchOnyxUpdate({
    participant,
    transaction,
    iouReport,
    iouAction,
    cardList,
    policy,
    transactionThreadReportID,
    isFromOneTransactionReport,
    isInvoice,
    previousMoneyRequestAction,
    currentUserPersonalDetails: passedCurrentUserPersonalDetails,
    writtenSnapshotPolicyKeys,
    updatedSearchGroups,
}: GetSearchOnyxUpdateParams):
    | {
          optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>>;
          successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
          failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
      }
    | undefined {
    const toAccountID = participant?.accountID;
    // Callers that already have the current user's details (e.g. read from the CurrentUserPersonalDetails context) pass them in.
    // The rest fall back to the Onyx subscription until they are migrated.
    const currentUserPersonalDetails = passedCurrentUserPersonalDetails ?? getCurrentUserPersonalDetails();
    const fromAccountID = currentUserPersonalDetails?.accountID;

    if (toAccountID === undefined || fromAccountID === undefined) {
        return;
    }

    const transactionFromAccountID = isInvoice ? fromAccountID : (getTransactionFromAccountID(transaction, iouAction, iouReport, cardList) ?? fromAccountID);
    const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
    const previousTransaction = getAllTransactions()[transactionKey];
    const previousReport = getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${previousTransaction?.reportID}`];
    const hasRepricedTransaction =
        !!previousTransaction &&
        previousTransaction.reportID !== transaction.reportID &&
        previousTransaction.reportID !== CONST.REPORT.TRASH_REPORT_ID &&
        (getAmount(previousTransaction) !== getAmount(transaction) || getCurrency(previousTransaction) !== getCurrency(transaction));

    // Common transaction payload merged into every matching snapshot.
    const baseSnapshotData: NullishDeep<SearchResultDataType> = {};
    baseSnapshotData[ONYXKEYS.PERSONAL_DETAILS_LIST] = {
        [toAccountID]: {
            accountID: toAccountID,
            displayName: participant?.displayName,
            login: participant?.login,
        },
        [fromAccountID]: {
            accountID: fromAccountID,
            avatar: currentUserPersonalDetails?.avatar,
            displayName: currentUserPersonalDetails?.displayName,
            login: currentUserPersonalDetails?.login,
        },
    };
    const hasGenuineModifiedMerchant = !!transaction.modifiedMerchant && !isInvalidMerchantValue(transaction.modifiedMerchant);
    baseSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = {
        ...(transactionThreadReportID && {transactionThreadReportID}),
        ...(isFromOneTransactionReport && {isFromOneTransactionReport}),
        ...transaction,
        // Onyx.merge can't clear a key by spreading `undefined`, so a stale snapshot `modifiedMerchant` (e.g. the
        // `(none)`/`Expense` placeholder a self-DM split inherits) would win over `merchant` in `isMerchantMissing`
        // and show a false "Missing Merchant". Clear it with `''` unless it's a genuine user edit (#99500).
        modifiedMerchant: hasGenuineModifiedMerchant ? transaction.modifiedMerchant : '',
        modifiedAmount: transaction.modifiedAmount ?? '',
        modifiedCurrency: transaction.modifiedCurrency ?? '',
        modifiedCreated: transaction.modifiedCreated ?? transaction.created,
    };
    if (iouReport) {
        baseSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`] = iouReport;
    }
    if (iouAction?.reportActionID) {
        const actionReportID = iouReport?.reportID ?? iouAction.reportID;
        if (actionReportID && actionReportID !== CONST.REPORT.UNREPORTED_REPORT_ID) {
            baseSnapshotData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${actionReportID}`] = {[iouAction.reportActionID]: iouAction};
        }
    }
    if (previousMoneyRequestAction) {
        baseSnapshotData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${previousMoneyRequestAction.reportID}`] = {
            [previousMoneyRequestAction.reportActionID]: {
                originalMessage: {
                    IOUTransactionID: null,
                },
            },
        };
    }

    const isOptimisticToAccountData = isOptimisticPersonalDetail(toAccountID);
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const writtenHashes = new Set<number>();
    const allSnapshots = getAllSnapshots() ?? {};

    // Search renders its cached rows, so reverting only the live transaction would leave the repriced amount visible.
    const addRepricingFailureData = (targetHash: number, snapshotData: NullishDeep<SearchResultDataType>, groupKey?: `${typeof CONST.SEARCH.GROUP_PREFIX}${string}`) => {
        if (!hasRepricedTransaction) {
            return;
        }
        const snapshot = allSnapshots[`${ONYXKEYS.COLLECTION.SNAPSHOT}${targetHash}`];
        const oldTransaction = snapshot?.data?.[transactionKey];
        const rollbackData: NullishDeep<SearchResultDataType> = {};
        rollbackData[transactionKey] = oldTransaction ? getTransactionRevertValues(oldTransaction, snapshotData[transactionKey] ?? undefined) : null;
        const shouldInvalidateGroup = groupKey && Object.hasOwn(snapshotData, groupKey);
        if (shouldInvalidateGroup) {
            // Another queued expense can change this group before failure data lands, so the captured aggregate is no longer safe.
            rollbackData[groupKey] = null;
        }
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${targetHash}`,
            value: {search: {total: null, ...(shouldInvalidateGroup && {invalidatedFromGroups: {[groupKey]: true}})}, data: rollbackData},
        });
    };

    // A filtered view may first match a later expense. Track actual writes so it and each grouped
    // child get the policy without making Onyx merge large contact lists for every expense.
    const buildSnapshotData = (targetHash: number): NullishDeep<SearchResultDataType> => {
        const snapshotData: NullishDeep<SearchResultDataType> = {...baseSnapshotData};
        if (policy) {
            const key = `${targetHash}:${policy.id}`;
            if (!writtenSnapshotPolicyKeys?.has(key)) {
                snapshotData[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`] = policy;
                writtenSnapshotPolicyKeys?.add(key);
            }
        }
        return snapshotData;
    };

    const writeForQuery = (queryJSON: Readonly<SearchQueryJSON>, existingSnapshot: OnyxEntry<OnyxTypes.SearchResults>) => {
        if (writtenHashes.has(queryJSON.hash)) {
            return;
        }
        if (!shouldOptimisticallyUpdateSearch(queryJSON, iouReport, isInvoice, fromAccountID, transaction, transactionFromAccountID)) {
            return;
        }

        const groupFromAccountID = queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT ? iouReport?.ownerAccountID : transactionFromAccountID;
        if (queryJSON.groupBy === CONST.SEARCH.GROUP_BY.FROM && groupFromAccountID === undefined) {
            return;
        }

        const snapshotData = buildSnapshotData(queryJSON.hash);
        let invalidatedFromGroupKey: string | undefined;

        let alreadyInSnapshot = !!existingSnapshot?.data?.[transactionKey];
        // Collapsed From groups have no expense IDs. A move between matching reports must not count the same expense twice.
        if (!alreadyInSnapshot && queryJSON.groupBy === CONST.SEARCH.GROUP_BY.FROM && queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE) {
            const previousAction = previousMoneyRequestAction
                ? getAllReportActionsFromIOU()?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${previousMoneyRequestAction.reportID}`]?.[previousMoneyRequestAction.reportActionID]
                : undefined;
            const previousFromAccountID = getTransactionFromAccountID(previousTransaction, previousAction, previousReport, cardList);
            alreadyInSnapshot =
                !!previousTransaction &&
                previousTransaction.reportID !== transaction.reportID &&
                previousTransaction.reportID !== CONST.REPORT.TRASH_REPORT_ID &&
                !!existingSnapshot?.data?.[`${CONST.SEARCH.GROUP_PREFIX}${groupFromAccountID}`]?.count &&
                previousFromAccountID === groupFromAccountID &&
                shouldOptimisticallyUpdateSearch(queryJSON, previousReport, isInvoice, fromAccountID, previousTransaction, previousFromAccountID);
        }
        if (queryJSON.groupBy === CONST.SEARCH.GROUP_BY.FROM && groupFromAccountID !== undefined) {
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${groupFromAccountID}` as const;
            const groupUpdateKey = `${queryJSON.hash}:${groupFromAccountID}`;
            const existingGroup = updatedSearchGroups?.has(groupUpdateKey) ? updatedSearchGroups.get(groupUpdateKey) : existingSnapshot?.data?.[groupKey];

            if (existingGroup === null || existingSnapshot?.search.invalidatedFromGroups?.[groupKey]) {
                snapshotData[groupKey] = null;
                invalidatedFromGroupKey = groupKey;
                updatedSearchGroups?.set(groupUpdateKey, null);
            } else if (alreadyInSnapshot && hasRepricedTransaction && existingGroup) {
                // A different currency needs a fresh conversion. Keep its expense rows, but do not display an invented total.
                const canUpdateTotal = getCurrency(previousTransaction) === existingGroup.currency && getCurrency(transaction) === existingGroup.currency;
                const updatedGroup: SearchMemberGroup | null = canUpdateTotal
                    ? {
                          ...existingGroup,
                          accountID: groupFromAccountID,
                          total:
                              existingGroup.total - getTransactionDisplayAmount(previousTransaction, previousReport, undefined) + getTransactionDisplayAmount(transaction, iouReport, policy),
                      }
                    : null;
                // Breakdowns and shares also need a fresh answer after a price or workspace change.
                snapshotData[groupKey] = updatedGroup
                    ? {...updatedGroup, percentOfTotal: null, reimbursableTotal: null, nonReimbursableTotal: null, billableTotal: null, nonBillableTotal: null}
                    : null;
                if (!updatedGroup) {
                    invalidatedFromGroupKey = groupKey;
                }
                updatedSearchGroups?.set(groupUpdateKey, updatedGroup);
            } else if (!alreadyInSnapshot) {
                // The group total is in the group's currency, so we can't add an amount in a different currency to it
                const transactionCurrency = getCurrency(transaction);
                const isSameCurrencyAsGroup = !existingGroup?.currency || transactionCurrency === existingGroup.currency;
                const updatedGroup: SearchMemberGroup = {
                    accountID: groupFromAccountID,
                    count: (existingGroup?.count ?? 0) + 1,
                    total: (existingGroup?.total ?? 0) + (isSameCurrencyAsGroup ? getTransactionDisplayAmount(transaction, iouReport, policy) : 0),
                    currency: existingGroup?.currency ?? transactionCurrency,
                };
                snapshotData[groupKey] = updatedGroup;
                updatedSearchGroups?.set(groupUpdateKey, updatedGroup);
            }
        }

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const,
            value: {
                search: {
                    // `hash` is what makes an optimistically-created snapshot renderable. The Search page gates
                    // rendering on `isSearchDataLoaded`, which requires `snapshot.search.hash === queryJSON.hash`.
                    // When the page was visited before, `search()` already stamped this hash on the snapshot, so a
                    // partial MERGE renders; on a never-visited page the snapshot is created by this MERGE, so it
                    // must carry the hash itself or `isSearchDataLoaded` stays false and the page shows "Nothing to show".
                    hash: queryJSON.hash,
                    type: queryJSON.type,
                    hasResults: true,
                    isLoading: false,
                    ...(hasRepricedTransaction && {total: null}),
                    ...(invalidatedFromGroupKey && {invalidatedFromGroups: {[invalidatedFromGroupKey]: true}}),
                },
                data: snapshotData,
            },
        });
        addRepricingFailureData(
            queryJSON.hash,
            snapshotData,
            queryJSON.groupBy === CONST.SEARCH.GROUP_BY.FROM && groupFromAccountID !== undefined ? `${CONST.SEARCH.GROUP_PREFIX}${groupFromAccountID}` : undefined,
        );
        writtenHashes.add(queryJSON.hash);

        if (isOptimisticToAccountData) {
            // The optimistic personal detail is cleared from PERSONAL_DETAILS_LIST on API success, but the snapshot's report still references
            // that optimistic accountID via report.managerID. Re-merging the personal detail into the snapshot in successData prevents the
            // "To" column from briefly going blank before Search API delivers the real data.
            // See https://github.com/Expensify/App/issues/61310 for more information.
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const,
                value: {
                    data: {
                        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                            [toAccountID]: {
                                accountID: toAccountID,
                                displayName: participant?.displayName,
                                login: participant?.login,
                            },
                        },
                    },
                },
            });
        }

        // For a group-by:from view, also pre-populate the per-member transactions snapshot
        // so that opening the group row immediately shows the new transaction.
        if (queryJSON.groupBy === CONST.SEARCH.GROUP_BY.FROM && groupFromAccountID !== undefined) {
            const groupTransactionsQueryJSON = buildSpecificGroupQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, groupFromAccountID);

            if (groupTransactionsQueryJSON?.hash && !writtenHashes.has(groupTransactionsQueryJSON.hash)) {
                const childSnapshotData = buildSnapshotData(groupTransactionsQueryJSON.hash);
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupTransactionsQueryJSON.hash}` as const,
                    value: {
                        search: {
                            // See the note above: the per-member snapshot must carry its own hash to be renderable when created optimistically.
                            hash: groupTransactionsQueryJSON.hash,
                            type: groupTransactionsQueryJSON.type,
                            ...(!allSnapshots[`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupTransactionsQueryJSON.hash}`] && {offset: 0, hasMoreResults: false}),
                            hasResults: true,
                            isLoading: false,
                            ...(hasRepricedTransaction && {total: null}),
                        },
                        data: childSnapshotData,
                    },
                });
                addRepricingFailureData(groupTransactionsQueryJSON.hash, childSnapshotData);
                writtenHashes.add(groupTransactionsQueryJSON.hash);
            }
        }
    };

    // 1. Always cover the currently-active search query. Its snapshot may not exist yet
    //    (e.g. user opened the filter for the first time while offline), but Onyx MERGE will create it.
    const currentSearchQueryJSON = getCurrentSearchQueryJSON();
    if (currentSearchQueryJSON) {
        writeForQuery(currentSearchQueryJSON, allSnapshots[`${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchQueryJSON.hash}`]);
    }

    // 2. Update every other loaded snapshot whose recorded query also matches this transaction.
    //    This catches cases like creating an expense from a chat while a `from:<me>` filter or
    //    `groupBy:from` view is loaded but not the currently active search. Each snapshot records the
    //    query it was searched with in `search.inputQuery` (see Search.ts), so an evicted snapshot drops out on its own.
    //    The deterministic default canned hashes (see getDefaultSearchQueriesByHash) are also patched so the
    //    default Spend > Expenses / Reports pages are patched even when they were never visited. Recorded
    //    queries take precedence so a real visited entry is never shadowed by the canned default.
    const defaultQueriesByHash = getDefaultSearchQueriesByHash();
    const snapshotPrefixLength = ONYXKEYS.COLLECTION.SNAPSHOT.length;
    for (const [snapshotKey, snapshot] of Object.entries(allSnapshots)) {
        const inputQuery = snapshot?.search?.inputQuery;
        if (!inputQuery) {
            continue;
        }
        delete defaultQueriesByHash[snapshotKey.slice(snapshotPrefixLength)];
        const queryJSON = buildSearchQueryJSON(inputQuery);
        if (!queryJSON) {
            continue;
        }
        writeForQuery(queryJSON, allSnapshots[`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`]);
    }
    for (const [hashString, queryString] of Object.entries(defaultQueriesByHash)) {
        if (!queryString) {
            continue;
        }
        const queryJSON = buildSearchQueryJSON(queryString);
        if (!queryJSON) {
            continue;
        }
        writeForQuery(queryJSON, allSnapshots[`${ONYXKEYS.COLLECTION.SNAPSHOT}${hashString}`]);
    }

    if (optimisticData.length === 0) {
        return;
    }

    // Written with the snapshots so a snapshot this batch creates or restores after an eviction always has an access record
    const lastAccessed = Date.now();
    const accessUpdate: OnyxUpdate<typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS,
        value: Object.fromEntries([...writtenHashes].map((hash) => [hash, {lastAccessed}])),
    };

    return {
        optimisticData: [...optimisticData, accessUpdate],
        successData,
        failureData,
    };
}

/**
 * Marks whole group rows as pending delete in a grouped search snapshot.
 *
 * A group row's own snapshot entry is the only thing that outlives its child transactions: the children are
 * cleared from their per-group sub-snapshot as soon as the delete succeeds, while the group entry survives until
 * the next Search response drops it. Flagging the entry is what keeps the row out of the list across that gap.
 *
 * The flag needs no successData: the Search response replaces the whole snapshot, so it clears itself.
 */
function getGroupPendingDeleteOnyxUpdate(hash: number | undefined, groupKeys: SearchGroupKey[]): OnyxData<typeof ONYXKEYS.COLLECTION.SNAPSHOT> | undefined {
    if (hash === undefined || groupKeys.length === 0) {
        return;
    }

    const buildGroupData = (pendingAction: OnyxCommon.PendingAction | null): NullishDeep<SearchResultDataType> => {
        const groupData: NullishDeep<SearchResultDataType> = {};
        for (const groupKey of groupKeys) {
            groupData[groupKey] = {pendingAction};
        }
        return groupData;
    };

    return {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                value: {data: buildGroupData(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                value: {data: buildGroupData(null)},
            },
        ],
    };
}

export {getGroupPendingDeleteOnyxUpdate, getSearchOnyxUpdate, shouldOptimisticallyUpdateSearch};
