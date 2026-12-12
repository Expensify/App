import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {convertAttendeesToArray, getAttendeesMinusOwnerCount} from '@libs/AttendeeUtils';
import {isPersonalCard} from '@libs/CardUtils';
import {getDecodedCategoryName, isCategoryMissing, isCategoryVisibleToMember} from '@libs/CategoryUtils';
import DateUtils from '@libs/DateUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {isReceiptError} from '@libs/ErrorUtils';
import {getCurrentUserEmail} from '@libs/Network/NetworkStore';
import Parser from '@libs/Parser';
import {
    arePolicyRulesEnabled,
    getDistanceRateCustomUnitRate,
    getMatchingVendorByID,
    getPerDiemRateCustomUnitRate,
    getSortedTagKeys,
    hasVendorFeature,
    isAttendeeTrackingEnabled as isAttendeeTrackingEnabledForPolicy,
    isDefaultTagName,
    isMatchingVendorListLoaded,
    isTaxTrackingEnabled,
    resolveCurrentTaxCode,
} from '@libs/PolicyUtils';
import {isCurrentUserSubmitter} from '@libs/ReportUtils';
import {isRuleFilterNode} from '@libs/RuleUtils';
import * as TransactionUtils from '@libs/TransactionUtils';
import {hasValidModifiedAmount, isViolationDismissed, shouldShowViolation} from '@libs/TransactionUtils';

import CONST, {HAS_VALUE_TRANSLATION_KEYS} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    Card,
    CardList,
    Policy,
    PolicyCategories,
    PolicyTagLists,
    PolicyTags,
    PolicyVendors,
    Report,
    ReportAction,
    Transaction,
    TransactionViolation,
    ViolationName,
} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {Unit} from '@src/types/onyx/Policy';
import type {RuleFilterNode} from '@src/types/onyx/RuleFilters';
import type {ReceiptError, ReceiptErrors} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import isEmpty from 'lodash/isEmpty';
import keyBy from 'lodash/keyBy';
import reject from 'lodash/reject';
import Onyx from 'react-native-onyx';

import type ViolationFixParams from './types';

import {getNonDefaultViolationTranslation, isNonDefaultViolationName} from './getNonDefaultViolationTranslation';

type ViolationTranslationParams = {
    violation: TransactionViolation;
    translate: LocaleContextProps['translate'];
    dateFnsLocale: LocaleContextProps['dateFnsLocale'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    canEdit?: boolean;
    tags?: PolicyTagLists;
    companyCardPageURL?: string;
    connectionLink?: string;
    card?: Card;
    isMarkAsCash?: boolean;
    routeDistanceMeters?: number | null;
    distanceUnit?: Unit;
    policyVendors?: PolicyVendors;
    transactionCurrency?: string;
};

/**
 * Filters out receiptRequired violation when itemizedReceiptRequired is also present.
 * Itemized receipt requirement supersedes regular receipt requirement.
 */
function filterReceiptViolations<TViolation extends {name: string}>(violations: TViolation[]): TViolation[] {
    const hasItemizedReceiptViolation = violations.some((v) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
    const hasReceiptRequiredViolation = violations.some((v) => v.name === CONST.VIOLATIONS.RECEIPT_REQUIRED);

    if (hasItemizedReceiptViolation && hasReceiptRequiredViolation) {
        return violations.filter((v) => v.name !== CONST.VIOLATIONS.RECEIPT_REQUIRED);
    }
    return violations;
}

function isMaxExpenseAmountRuleEnabled(maxAmount: number | undefined) {
    return typeof maxAmount === 'number' && maxAmount !== CONST.DISABLED_MAX_EXPENSE_VALUE;
}

function hasEnabledTags(tags?: PolicyTags): boolean {
    if (!tags) {
        return false;
    }

    for (const tagName in tags) {
        if (!Object.hasOwn(tags, tagName)) {
            continue;
        }

        if (tags[tagName]?.enabled) {
            return true;
        }
    }

    return false;
}

/**
 * Precomputes whether each tag list has at least one enabled tag so batch callers
 * can pass the lookup into `getViolationsOnyxData` instead of scanning every tag
 * list on every transaction.
 */
function getEnabledTagsByListName(policyTagList?: PolicyTagLists): Map<string, boolean> {
    const enabledTagsByListName = new Map<string, boolean>();
    if (!policyTagList) {
        return enabledTagsByListName;
    }

    for (const tagListName of Object.keys(policyTagList)) {
        enabledTagsByListName.set(tagListName, hasEnabledTags(policyTagList[tagListName]?.tags));
    }

    return enabledTagsByListName;
}

/**
 * Calculates tag out of policy and missing tag violations for the given transaction
 */
function getTagViolationsForSingleLevelTags(
    updatedTransaction: Transaction,
    transactionViolations: TransactionViolation[],
    policyRequiresTags: boolean,
    policyTagList: PolicyTagLists,
    enabledTagsByListName?: ReadonlyMap<string, boolean>,
): TransactionViolation[] {
    const policyTagKeys = Object.keys(policyTagList);
    const policyTagListName = policyTagKeys.at(0) ?? '';
    const policyTags = policyTagList[policyTagListName]?.tags;
    const hasTagOutOfPolicyViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.TAG_OUT_OF_POLICY);
    const hasMissingTagViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.MISSING_TAG);
    const isTagInPolicy = policyTags ? !!policyTags[updatedTransaction.tag ?? '']?.enabled : false;
    const hasEnabledTagsInList = !updatedTransaction.tag || hasMissingTagViolation ? (enabledTagsByListName?.get(policyTagListName) ?? hasEnabledTags(policyTags)) : false;
    let newTransactionViolations = [...transactionViolations];

    // Add 'tagOutOfPolicy' if the tag is not in policy. Not gated on enabled tags remaining, so deleting the
    // last tag still flags a transaction that holds the deleted tag. Mirrors 'categoryOutOfPolicy'.
    if (!hasTagOutOfPolicyViolation && updatedTransaction.tag && !isTagInPolicy) {
        const tagName = policyTagList[policyTagListName]?.name;
        const tagNameToShow = isDefaultTagName(tagName) ? undefined : tagName;
        newTransactionViolations.push({name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION, data: {tagName: tagNameToShow}, showInReview: true});
    }

    // Remove 'tagOutOfPolicy' violation if tag is empty or in policy
    if (hasTagOutOfPolicyViolation && (!updatedTransaction.tag || isTagInPolicy)) {
        newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY});
    }

    // Remove 'missingTag' violation if tag is valid according to policy or there are no enabled tags
    if (hasMissingTagViolation && (isTagInPolicy || !hasEnabledTagsInList)) {
        newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.MISSING_TAG});
    }

    // Add 'missingTag violation' if tag is required, not set, and there are enabled tags
    if (!hasMissingTagViolation && !updatedTransaction.tag && policyRequiresTags && hasEnabledTagsInList) {
        const tagName = policyTagList[policyTagListName]?.name;
        const tagNameToShow = isDefaultTagName(tagName) ? undefined : tagName;
        newTransactionViolations.push({name: CONST.VIOLATIONS.MISSING_TAG, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true, data: {tagName: tagNameToShow}});
    }
    return newTransactionViolations;
}

/**
 * Calculates missing tag violations for policies with dependent tags
 */
function getTagViolationsForDependentTags(policyTagList: PolicyTagLists, transactionViolations: TransactionViolation[], tagName: string) {
    const tagViolations = [...transactionViolations];
    const policyTagKeys = getSortedTagKeys(policyTagList);

    if (!tagName) {
        for (const tagList of Object.values(policyTagList)) {
            tagViolations.push({
                name: CONST.VIOLATIONS.MISSING_TAG,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                data: {tagName: tagList.name},
            });
        }
    } else {
        const tags = TransactionUtils.getTagArrayFromName(tagName);
        // Only flag ALL_TAG_LEVELS_REQUIRED if a required tag level is empty or missing.
        // Previously this used `tags.includes('')` and a length check which flagged any
        // empty/missing level regardless of whether it was required, causing false violations
        // when only some levels were filled (e.g. "Engineering" with non-required second level).
        const hasEmptyRequiredLevel = policyTagKeys.some((key, index) => {
            const tagValue = tags.at(index) ?? '';
            return tagValue === '' && (policyTagList[key]?.required ?? true);
        });
        if (hasEmptyRequiredLevel) {
            tagViolations.push({
                name: CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                data: {},
            });
        }
    }

    return tagViolations;
}

/**
 * Calculates missing tag violations for policies with independent tags
 */
function getTagViolationForIndependentTags(
    policyTagList: PolicyTagLists,
    transactionViolations: TransactionViolation[],
    transaction: Transaction,
    enabledTagsByListName?: ReadonlyMap<string, boolean>,
) {
    const policyTagKeys = getSortedTagKeys(policyTagList);
    const selectedTags = TransactionUtils.getTagArrayFromName(transaction?.tag ?? '');
    let newTransactionViolations = [...transactionViolations];

    newTransactionViolations = newTransactionViolations.filter(
        (violation) => violation.name !== CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED && violation.name !== CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
    );

    // We first get the errorIndexes for someTagLevelsRequired. If it's not empty, we push SOME_TAG_LEVELS_REQUIRED in Onyx.
    // Otherwise, we put TAG_OUT_OF_POLICY in Onyx (when applicable)
    const errorIndexes = [];
    for (let i = 0; i < policyTagKeys.length; i++) {
        const tagListName = policyTagKeys[i];
        const isTagRequired = policyTagList[tagListName].required ?? true;
        const isTagSelected = !!selectedTags.at(i);
        if (!isTagRequired || (isTagSelected && !(selectedTags.length === 1 && selectedTags.at(0) === ''))) {
            continue;
        }
        const listHasEnabledTags = enabledTagsByListName?.get(tagListName) ?? hasEnabledTags(policyTagList[tagListName].tags);
        if (!listHasEnabledTags) {
            continue;
        }
        errorIndexes.push(i);
    }
    if (errorIndexes.length !== 0) {
        newTransactionViolations.push({
            name: CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            showInReview: true,
            data: {
                errorIndexes,
            },
        });
    } else {
        let hasInvalidTag = false;
        for (let i = 0; i < policyTagKeys.length; i++) {
            const selectedTag = selectedTags.at(i);
            if (!selectedTag) {
                continue;
            }
            const tags = policyTagList[policyTagKeys[i]].tags;
            const isTagInPolicy = !!tags?.[selectedTag]?.enabled;
            if (!isTagInPolicy) {
                newTransactionViolations.push({
                    name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                    data: {
                        tagName: policyTagKeys.at(i),
                    },
                });
                hasInvalidTag = true;
                // The backend emits a single tagOutOfPolicy for the whole multi-level tag (labeled with the first
                // out-of-policy level), so stop here to match it - flagging every level would flash extra errors on
                // the other level rows that vanish once the backend response syncs.
                break;
            }
        }
        if (!hasInvalidTag) {
            newTransactionViolations = reject(newTransactionViolations, {
                name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
            });
        }
    }
    return newTransactionViolations;
}

/**
 * Calculates tag violations for a transaction on a policy with multi level tags
 */
function getTagViolationsForMultiLevelTags(
    updatedTransaction: Transaction,
    transactionViolations: TransactionViolation[],
    policyTagList: PolicyTagLists,
    hasDependentTags: boolean,
    enabledTagsByListName?: ReadonlyMap<string, boolean>,
): TransactionViolation[] {
    const tagViolations = [
        CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED,
        CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
        CONST.VIOLATIONS.MISSING_TAG,
        CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED,
    ] as ViolationName[];
    const filteredTransactionViolations = transactionViolations.filter((violation) => !tagViolations.includes(violation.name));

    if (hasDependentTags) {
        return getTagViolationsForDependentTags(policyTagList, filteredTransactionViolations, updatedTransaction.tag ?? '');
    }

    return getTagViolationForIndependentTags(policyTagList, filteredTransactionViolations, updatedTransaction, enabledTagsByListName);
}

/**
 * Returns a period-separated string of violation messages for missing tag levels in a multi-level tag, based on error indexes.
 */
function getTagViolationMessagesForMultiLevelTags(tagName: string | undefined, errorIndexes: number[], tags: PolicyTagLists, translate: LocaleContextProps['translate']): string {
    if (isEmpty(errorIndexes) || isEmpty(tags)) {
        return translate('violations.someTagLevelsRequired', tagName);
    }
    const tagsWithIndexes = keyBy(Object.values(tags), 'orderWeight');
    return errorIndexes.map((i) => translate('violations.someTagLevelsRequired', tagsWithIndexes[i]?.name)).join('. ');
}

function formatViolationDate(date: string | undefined, dateFnsLocale: DateFnsLocale | undefined): string | undefined {
    if (!date) {
        return undefined;
    }

    return DateUtils.formatToLongDateInUTC(date, dateFnsLocale);
}

const RULE_VIOLATION_FILTER_ORDER = [
    CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.MCC,
];

function flattenRuleViolationAndFilters(filters: RuleFilterNode, filtersByName: Map<string, RuleFilterNode[]>): boolean {
    if (filters.operator === CONST.SEARCH.SYNTAX_OPERATORS.AND) {
        if (!isRuleFilterNode(filters.left) || !isRuleFilterNode(filters.right)) {
            return false;
        }
        return flattenRuleViolationAndFilters(filters.left, filtersByName) && flattenRuleViolationAndFilters(filters.right, filtersByName);
    }

    if (typeof filters.left !== 'string' || !filters.left) {
        return false;
    }

    filtersByName.set(filters.left, [...(filtersByName.get(filters.left) ?? []), filters]);
    return true;
}

function normalizeRuleViolationFilterValues(value: RuleFilterNode['right']): string[] {
    if (isRuleFilterNode(value)) {
        return [];
    }
    return (Array.isArray(value) ? value : [value]).map(String);
}

function buildRuleViolationMessage(
    filters: RuleFilterNode | undefined,
    currency: string,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    translate: LocaleContextProps['translate'],
    policyVendors?: PolicyVendors,
): string {
    if (!filters || !isRuleFilterNode(filters)) {
        return translate('violations.ruleViolation.fallback');
    }

    const filtersByName = new Map<string, RuleFilterNode[]>();
    if (!flattenRuleViolationAndFilters(filters, filtersByName)) {
        return translate('violations.ruleViolation.fallback');
    }

    const phrases: string[] = [];
    const adjectives: string[] = [];

    let isAnyExpense = false;
    let hasMerchant = false;

    const orderedFilters = RULE_VIOLATION_FILTER_ORDER.flatMap((filterName) => filtersByName.get(filterName) ?? []);
    for (const filter of orderedFilters) {
        if (typeof filter.left !== 'string') {
            continue;
        }

        const filterName = filter.left;
        const values = normalizeRuleViolationFilterValues(filter.right);
        if (values.length === 0) {
            continue;
        }

        const firstValue = values.at(0) ?? '';
        const hasSingleValue = values.length === 1;
        const filterValuesString = values.join(` ${translate('common.or')} `);
        const op = filter.operator;

        if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE) {
            const expenseTypesString = values
                .map((value) => (value === CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM ? translate('violations.ruleViolation.perDiem') : value))
                .join(` ${translate('common.or')} `);

            const capitalizedExpenseTypesString = `${expenseTypesString.charAt(0).toUpperCase()}${expenseTypesString.slice(1)}`;
            if (op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                adjectives.push(capitalizedExpenseTypesString);
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.notExpenseType', capitalizedExpenseTypesString));
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE || filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE) {
            if (op !== CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && op !== CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                continue;
            }

            const isTrue = (firstValue === CONST.SEARCH.BOOLEAN.YES) !== (op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO);
            if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE) {
                adjectives.push(translate(isTrue ? 'violations.ruleViolation.billable.enabled' : 'violations.ruleViolation.billable.disabled'));
            } else {
                adjectives.push(translate(isTrue ? 'violations.ruleViolation.reimbursable.enabled' : 'violations.ruleViolation.reimbursable.disabled'));
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY) {
            if (op !== CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                continue;
            }

            if (hasSingleValue && (firstValue === CONST.SEARCH.CATEGORY_EMPTY_VALUE || firstValue === CONST.SEARCH.CATEGORY_DEFAULT_VALUE)) {
                phrases.push(translate('violations.ruleViolation.withoutCategory'));
            } else {
                adjectives.push(filterValuesString);
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT) {
            // If the merchant filter equals '.', we match on any merchant
            if (op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && hasSingleValue && firstValue === '.') {
                isAnyExpense = true;
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.fromMerchant', filterValuesString));
                hasMerchant = true;
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.notFromMerchant', filterValuesString));
                hasMerchant = true;
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS) {
                phrases.push(translate('violations.ruleViolation.fromMerchantsContaining', filterValuesString));
                hasMerchant = true;
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_CONTAINS) {
                phrases.push(translate('violations.ruleViolation.notFromMerchantsContaining', filterValuesString));
                hasMerchant = true;
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR) {
            const vendorNamesString = values.map((value) => policyVendors?.[value]?.name ?? value).join(` ${translate('common.or')} `);
            if (op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                const vendorTranslationKey = hasMerchant ? 'violations.ruleViolation.withVendor' : 'violations.ruleViolation.fromVendor';
                phrases.push(translate(vendorTranslationKey, vendorNamesString));
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                const vendorTranslationKey = hasMerchant ? 'violations.ruleViolation.withoutVendor' : 'violations.ruleViolation.notFromVendor';
                phrases.push(translate(vendorTranslationKey, vendorNamesString));
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT) {
            const formattedAmountsString = values.map((value) => convertToDisplayString(Math.abs(Number(value)), currency)).join(` ${translate('common.or')} `);
            if (op === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN) {
                phrases.push(translate('violations.ruleViolation.overAmount', formattedAmountsString));
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.amountOrMore', formattedAmountsString));
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN) {
                phrases.push(translate('violations.ruleViolation.underAmount', formattedAmountsString));
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.amountOrLess', formattedAmountsString));
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG) {
            if (op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                const phrase =
                    hasSingleValue && firstValue === CONST.SEARCH.TAG_EMPTY_VALUE
                        ? translate('violations.ruleViolation.withoutTag')
                        : translate('violations.ruleViolation.tagged', filterValuesString);

                phrases.push(phrase);
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY) {
            if (op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.inCurrency', filterValuesString));
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.notInCurrency', filterValuesString));
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY) {
            if (op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.paidInCurrency', filterValuesString));
            } else if (op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                phrases.push(translate('violations.ruleViolation.notPaidInCurrency', filterValuesString));
            }
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS) {
            const isNegated = op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO || op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_CONTAINS;
            const isEqualToOp = op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO || op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO;
            const isContainsOp = op === CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS || op === CONST.SEARCH.SYNTAX_OPERATORS.NOT_CONTAINS;

            if (!isEqualToOp && !isContainsOp) {
                continue;
            }

            const attributes = values.map((value) => {
                if (value === CONST.SEARCH.HAS_VALUES.ATTACHMENT) {
                    return translate('violations.ruleViolation.attachment');
                }

                const translationKey = HAS_VALUE_TRANSLATION_KEYS[value];

                if (translationKey) {
                    return translate('violations.ruleViolation.attribute', translate(translationKey).toLowerCase());
                }

                return translate('violations.ruleViolation.attribute', value.toLowerCase());
            });

            const attributesTranslationKey = isNegated ? 'violations.ruleViolation.withoutAttributes' : 'violations.ruleViolation.withAttributes';
            phrases.push(translate(attributesTranslationKey, attributes.join(` ${translate('common.or')} `)));
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.MCC && op === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
            phrases.push(
                translate('violations.ruleViolation.atMerchantCode', values.map((value) => translate('violations.ruleViolation.merchantCode', value)).join(` ${translate('common.or')} `)),
            );
        }
    }

    if (adjectives.length === 0 && phrases.length === 0) {
        return isAnyExpense ? translate('violations.ruleViolation.anyExpense') : translate('violations.ruleViolation.fallback');
    }

    const message = translate('violations.ruleViolation.expense', adjectives.join(' '));
    return phrases.length === 0 ? message : `${message} ${phrases.join(' ')}`;
}

/**
 * Extracts unique error messages from errors and actions
 */
function extractErrorMessages(errors: Errors | ReceiptErrors, errorActions: ReportAction[], translate: LocaleContextProps['translate']): string[] {
    const uniqueMessages = new Set<string>();

    const errorsByKey = new Map<string, string | Errors | ReceiptError | null | undefined>(Object.entries(errors));
    for (const action of errorActions) {
        if (!action.errors) {
            continue;
        }
        for (const [key, error] of Object.entries<string | Errors | null | undefined>(action.errors)) {
            errorsByKey.set(key, error);
        }
    }

    // Use object key order so numeric index keys still appear in ascending order when actions add them later.
    for (const errorValue of Object.values(Object.fromEntries(errorsByKey))) {
        if (!errorValue) {
            continue;
        }
        if (typeof errorValue === 'string') {
            uniqueMessages.add(errorValue);
        } else if (isReceiptError(errorValue)) {
            // Use the server rejection message attached by reconcileFailureDataWithServerErrors when present
            // so it deduplicates with transaction.errors, while keeping the generic copy for ordinary upload failures.
            uniqueMessages.add(errorValue.message?.trim() ? errorValue.message : translate('iou.error.receiptFailureMessageShort'));
        } else {
            for (const nestedErrorValue of Object.values(errorValue)) {
                if (!nestedErrorValue) {
                    continue;
                }
                uniqueMessages.add(nestedErrorValue);
            }
        }
    }

    return Array.from(uniqueMessages);
}

/**
 * Checks if a violation has been fixed by the user changing the underlying data.
 * Returns true if the violation should be cleared, false if it should persist.
 */
function getIsViolationFixed(violationError: string, params: ViolationFixParams): boolean {
    const {category, tag, taxCode, taxValue, policyCategories, policyTagLists, policyTaxRates, isMissingAttendees, mileageRate, expenseDate} = params;

    const violationValidators: Record<string, () => boolean> = {
        [`${CONST.VIOLATIONS_PREFIX}${CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY}`]: () => {
            // Category is fixed if it exists and is enabled in policy
            return !!(category && policyCategories?.[category]?.enabled);
        },
        [`${CONST.VIOLATIONS_PREFIX}${CONST.VIOLATIONS.TAG_OUT_OF_POLICY}`]: () => {
            if (!tag) {
                return true;
            }
            if (!policyTagLists) {
                return false;
            }
            const hasAnyEnabledTags = Object.values(policyTagLists).some((tagList) => hasEnabledTags(tagList.tags));
            if (!hasAnyEnabledTags) {
                return true;
            }
            const hasMatchingTag = Object.values(policyTagLists).some((tagList) => !!tagList.tags?.[tag]?.enabled);
            return hasMatchingTag;
        },
        [`${CONST.VIOLATIONS_PREFIX}${CONST.VIOLATIONS.TAX_OUT_OF_POLICY}`]: () => {
            if (!taxCode || !policyTaxRates) {
                return !taxCode;
            }
            const matchingTaxRate = policyTaxRates[resolveCurrentTaxCode({taxRates: {taxes: policyTaxRates}}, taxCode)];
            if (!matchingTaxRate || matchingTaxRate.isDisabled) {
                return false;
            }
            // If taxValue is provided, check that it matches the policy tax rate. If taxValue is not provided, just check that the tax code exists in the policy.
            return taxValue !== undefined ? matchingTaxRate.value === taxValue : true;
        },
        [`${CONST.VIOLATIONS_PREFIX}${CONST.VIOLATIONS.MISSING_ATTENDEES}`]: () => !isMissingAttendees,
        [`${CONST.VIOLATIONS_PREFIX}${CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE}`]: () => {
            if (!expenseDate || !mileageRate) {
                return true;
            }
            return DistanceRequestUtils.isRateEligibleForDate(mileageRate, expenseDate);
        },
    };

    const validator = violationValidators[violationError];
    return validator ? validator() : false;
}

/**
 * Returns whether a violation should be shown when filtering to hard violations only.
 * customUnitRateOutOfDateRange is a WARNING but must still render for date-bound mileage rates.
 */
function isHardViolationOrRateDateWarning(violation: TransactionViolation): boolean {
    return violation.type === CONST.VIOLATION_TYPES.VIOLATION || violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE;
}

/**
 * Syncs the customUnitRateOutOfDateRange violation with the current transaction rate and expense date.
 * Adds, removes, or updates the violation so the rate field reflects the selected rate's date bounds.
 */
function syncCustomUnitRateOutOfDateRangeViolation(violations: TransactionViolation[], transaction: OnyxEntry<Transaction>, policy: OnyxEntry<Policy>): TransactionViolation[] {
    if (!transaction || !TransactionUtils.isDistanceRequest(transaction)) {
        return violations.filter((violation) => violation.name !== CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE);
    }

    const customUnitRateID = transaction.comment?.customUnit?.customUnitRateID;
    const expenseDate = TransactionUtils.getCreated(transaction);
    const isOutOfDateRange = DistanceRequestUtils.isCustomUnitRateOutOfDateRange({customUnitRateID, policy, expenseDate});
    const hasViolation = violations.some((violation) => violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE);

    if (!isOutOfDateRange && !hasViolation) {
        return violations;
    }

    if (!isOutOfDateRange) {
        return violations.filter((violation) => violation.name !== CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE);
    }

    if (!customUnitRateID) {
        return violations;
    }

    const mileageRate = DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID, policy});
    const violationData = {
        startDate: mileageRate?.startDate ?? undefined,
        endDate: mileageRate?.endDate ?? undefined,
    };

    if (!hasViolation) {
        return [
            ...violations,
            {
                name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                type: CONST.VIOLATION_TYPES.WARNING,
                showInReview: true,
                data: violationData,
            },
        ];
    }

    return violations.map((violation) =>
        violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE
            ? {
                  ...violation,
                  data: violationData,
              }
            : violation,
    );
}

/**
 * Adds customUnitOutOfPolicy for a reported distance expense whose workspace rate is disabled.
 * Disabling a rate does not write the violation, so this adds it at render time until the server
 * sends it on the next report load or expense update.
 * It never removes a violation. Clearing one hides warnings the server already wrote, such as a
 * moved expense whose rate is still enabled on the original workspace, or a P2P rate whose
 * participants field is missing when the expense is loaded from Search or another device.
 */
function syncCustomUnitOutOfPolicyViolation(
    violations: TransactionViolation[],
    transaction: OnyxEntry<Transaction>,
    policy: OnyxEntry<Policy>,
    distanceOriginalPolicy?: OnyxEntry<Policy>,
): TransactionViolation[] {
    if (!transaction || !TransactionUtils.isDistanceRequest(transaction) || TransactionUtils.isPerDiemRequest(transaction)) {
        return violations;
    }

    // Unreported expenses are self-DM Track expenses (reportID '0'). Do not add the warning, and do not
    // strip one already present. getViolationsOnyxData owns that case.
    if (TransactionUtils.isExpenseUnreported(transaction)) {
        return violations;
    }

    const customUnitRateID = transaction.comment?.customUnit?.customUnitRateID;
    if (!customUnitRateID || TransactionUtils.isCustomUnitRateIDForP2P(transaction)) {
        return violations;
    }

    let policyForCustomUnitRate = policy;
    if (!getDistanceRateCustomUnitRate(policy, customUnitRateID)) {
        policyForCustomUnitRate = distanceOriginalPolicy ?? policy;
    }

    const customRate = getDistanceRateCustomUnitRate(policyForCustomUnitRate, customUnitRateID);

    // A missing rate (deleted) or an enabled rate stays as Onyx left it. Removing the violation here
    // would hide a server warning when the rate still exists on the workspace that owns it.
    if (!customRate || customRate.enabled !== false) {
        return violations;
    }

    if (violations.some((violation) => violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY)) {
        return violations;
    }

    return [
        ...violations,
        {
            name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            showInReview: true,
        },
    ];
}

const ViolationsUtils = {
    /**
     * Checks a transaction for policy violations and returns an object with Onyx method, key and updated transaction
     * violations.
     */
    getViolationsOnyxData({
        updatedTransaction,
        transactionViolations,
        policy,
        policyTagList,
        policyCategories,
        hasDependentTags,
        isInvoiceTransaction,
        isSelfDM,
        iouReport,
        isFromExpenseReport,
        shouldRemoveRejectedExpenseViolation,
        distanceOriginalPolicy,
        ownerLogin: ownerLoginParam,
        isVendorMatchingBetaEnabled,
        policyVendors: policyVendorsParam,
        enabledTagsByListName,
    }: {
        updatedTransaction: Transaction;
        transactionViolations: TransactionViolation[];
        policy: Policy;
        policyTagList: PolicyTagLists;
        policyCategories: PolicyCategories;
        hasDependentTags: boolean;
        isInvoiceTransaction: boolean;
        isSelfDM?: boolean;
        iouReport?: OnyxEntry<Report>;
        isFromExpenseReport?: boolean;
        shouldRemoveRejectedExpenseViolation?: boolean;
        distanceOriginalPolicy?: OnyxEntry<Policy>;
        ownerLogin: string | undefined;
        /** Undefined while the account betas are still loading, which leaves the inactive vendor violation untouched */
        isVendorMatchingBetaEnabled: boolean | undefined;
        policyVendors?: OnyxEntry<PolicyVendors>;
        /** Optional precomputed map of tag list name -> has at least one enabled tag, for batch callers */
        enabledTagsByListName?: ReadonlyMap<string, boolean>;
    }): OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS> {
        const isScanning = TransactionUtils.isScanning(updatedTransaction);
        const isScanRequest = TransactionUtils.isScanRequest(updatedTransaction);
        const isPartialTransaction = TransactionUtils.isPartialTransaction(updatedTransaction);
        if (isPartialTransaction && isScanning) {
            return {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${updatedTransaction.transactionID}`,
                value: transactionViolations,
            };
        }

        let newTransactionViolations = [...transactionViolations];

        // Remove AUTO_REPORTED_REJECTED_EXPENSE violation when the submitter edits the expense, when the transaction is moved to a different report,
        // or when explicitly requested (e.g. from changeTransactionsReport)
        if (shouldRemoveRejectedExpenseViolation || (iouReport && isFromExpenseReport && isCurrentUserSubmitter(iouReport))) {
            const hasRejectedExpenseViolation = newTransactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE);
            if (hasRejectedExpenseViolation) {
                newTransactionViolations = newTransactionViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE);
            }
        }

        // Only show SmartScan failed when scan failed AND the user hasn't filled required fields yet
        // Note: amount === 0 is a placeholder value for scanning transactions, not a user-entered value
        const hasUserStartedFixingSmartscan =
            (!TransactionUtils.isAmountMissing(updatedTransaction) && updatedTransaction.amount !== 0) || !TransactionUtils.isMerchantMissing(updatedTransaction);
        const shouldShowSmartScanFailedError =
            isScanRequest &&
            updatedTransaction.receipt?.state === CONST.IOU.RECEIPT_STATE.SCAN_FAILED &&
            TransactionUtils.hasMissingSmartscanFields(updatedTransaction, iouReport) &&
            !hasUserStartedFixingSmartscan;
        const hasSmartScanFailedError = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.SMARTSCAN_FAILED);
        if (shouldShowSmartScanFailedError && !hasSmartScanFailedError) {
            newTransactionViolations.push({name: CONST.VIOLATIONS.SMARTSCAN_FAILED, type: CONST.VIOLATION_TYPES.WARNING, showInReview: true});
        }
        if (!shouldShowSmartScanFailedError && hasSmartScanFailedError) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.SMARTSCAN_FAILED});
        }

        // A cleared category cannot be restricted, even when the policy does not require categories.
        if (isCategoryMissing(updatedTransaction.category)) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED});
        }

        // Calculate client-side category violations. Also run when the transaction has a category (not just
        // when the policy requires one) so disabling that category flags it optimistically. Mirrors tags below.
        const policyRequiresCategories = (!!policy.requiresCategory || !isCategoryMissing(updatedTransaction.category)) && !isSelfDM;
        if (policyRequiresCategories) {
            const hasCategoryOutOfPolicyViolation = transactionViolations.some((violation) => violation.name === 'categoryOutOfPolicy');
            const hasMissingCategoryViolation = transactionViolations.some((violation) => violation.name === 'missingCategory');
            const categoryKey = updatedTransaction.category;
            const categoryData = policyCategories?.[categoryKey ?? ''];
            // A category being created optimistically (pendingAction === 'add') is treated as valid
            // so in-situ creation doesn't trigger a "categoryOutOfPolicy" violation before the server confirms it.
            const isCategoryInPolicy = categoryKey ? !!(categoryData?.enabled || categoryData?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) : false;

            // Add 'categoryOutOfPolicy' violation if category is not in policy
            if (!hasCategoryOutOfPolicyViolation && !isCategoryMissing(categoryKey) && !isCategoryInPolicy) {
                newTransactionViolations.push({name: 'categoryOutOfPolicy', type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
            }

            // Remove 'categoryOutOfPolicy' violation if category is in policy
            if (hasCategoryOutOfPolicyViolation && updatedTransaction.category && isCategoryInPolicy) {
                newTransactionViolations = reject(newTransactionViolations, {name: 'categoryOutOfPolicy'});
            }

            // Category restrictions belong to the expense owner, not the user editing the expense.
            const ownerAccountID = iouReport?.ownerAccountID;
            const hasRestrictedCategoryViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED);
            if (hasRestrictedCategoryViolation && ownerAccountID && isCategoryVisibleToMember(categoryData, ownerAccountID)) {
                newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED});
            }

            // Remove 'missingCategory' violation if category is valid according to policy
            if (hasMissingCategoryViolation && (isCategoryInPolicy || isSelfDM)) {
                newTransactionViolations = reject(newTransactionViolations, {name: 'missingCategory'});
            }

            // Add 'missingCategory' violation when categories are required and none is set. isCategoryMissing also
            // covers the 'Uncategorized'/'none' placeholder value, mirroring the categoryOutOfPolicy check above.
            if (!hasMissingCategoryViolation && !!policy.requiresCategory && isCategoryMissing(categoryKey) && !isSelfDM) {
                newTransactionViolations.push({name: 'missingCategory', type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
            }
        } else if (transactionViolations.some((violation) => violation.name === 'missingCategory')) {
            // Categories aren't required and none is set, so a leftover 'missingCategory' is stale (e.g. after the
            // workspace disables categories). Remove it so the optimistic state matches the backend.
            newTransactionViolations = reject(newTransactionViolations, {name: 'missingCategory'});
        }

        // Calculate client-side tag violations
        const policyRequiresTags = (!!policy.requiresTag || !!updatedTransaction?.tag) && !isSelfDM;
        if (policyRequiresTags) {
            newTransactionViolations =
                Object.keys(policyTagList).length === 1
                    ? getTagViolationsForSingleLevelTags(updatedTransaction, newTransactionViolations, policyRequiresTags, policyTagList, enabledTagsByListName)
                    : getTagViolationsForMultiLevelTags(updatedTransaction, newTransactionViolations, policyTagList, hasDependentTags, enabledTagsByListName);
        }

        // Inactive vendor violation, gated on `hasVendorFeature`, which only consults the
        // `vendorMatching` beta for integrations that haven't reached GA. The transaction's
        // vendor is never cleared here because admins need to see what was set so they can re-pick.
        if (isVendorMatchingBetaEnabled !== undefined) {
            const hasInactiveVendorViolation = newTransactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.INACTIVE_VENDOR);
            const isVendorFeatureActive = hasVendorFeature(policy, isVendorMatchingBetaEnabled);
            const transactionVendorID = updatedTransaction.comment?.vendor?.externalID;
            if (!isVendorFeatureActive) {
                // Feature off (e.g. admin switched export type away from credit/debit card) — clear any
                // stale inactive-vendor violation.
                if (hasInactiveVendorViolation) {
                    newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.INACTIVE_VENDOR});
                }
            } else if (transactionVendorID && isMatchingVendorListLoaded(policy)) {
                // Only mutate INACTIVE_VENDOR once the active integration's vendor list has actually
                // hydrated. While the active integration's vendor list is still `undefined` (incl.
                // the Xero `data.contacts === undefined` pre-sync gap), `getMatchingVendorByID`
                // returns `undefined` for every ID — pushing the violation would persist a false
                // positive in Onyx, and rejecting it would strip a legitimate one. Leave the
                // existing violation state untouched until the list arrives.
                const matchedVendor = getMatchingVendorByID(policy, transactionVendorID);
                const isVendorDisabled = policyVendorsParam?.[transactionVendorID]?.enabled === false;
                const isVendorInactive = !matchedVendor || isVendorDisabled;
                const canConfirmVendorEnabled = policyVendorsParam !== undefined && !isVendorDisabled;

                if (isVendorInactive && !hasInactiveVendorViolation) {
                    newTransactionViolations.push({
                        name: CONST.VIOLATIONS.INACTIVE_VENDOR,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        showInReview: true,
                    });
                } else if (!isVendorInactive && canConfirmVendorEnabled && hasInactiveVendorViolation) {
                    newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.INACTIVE_VENDOR});
                }
            } else if (!transactionVendorID && hasInactiveVendorViolation) {
                // Vendor was cleared while the feature is still active — drop the now-stale violation.
                newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.INACTIVE_VENDOR});
            }
        }

        const customUnitRateID = updatedTransaction?.comment?.customUnit?.customUnitRateID;
        const isDistanceRequestForCustomUnit = TransactionUtils.isDistanceRequest(updatedTransaction);
        if (customUnitRateID && customUnitRateID.length > 0 && (!isSelfDM || isDistanceRequestForCustomUnit)) {
            // A P2P distance rate (FAKE_P2P_ID) isn't tied to any workspace, so it can never be "out of policy"
            // when the expense is genuinely P2P (a person chat or self DM). Clear any stale violation instead of
            // flagging it. This prevents a spurious "Rate not valid for this workspace" from appearing optimistically
            // when a P2P expense is created while a workspace policy is still in context (e.g. the new manual expense
            // flow switching the recipient from the default workspace to a person before the API distance response
            // arrives). We must NOT clear it when the transaction is still bound to a policy expense chat, because a
            // track expense moved onto a workspace intentionally keeps FAKE_P2P_ID until the user picks a workspace
            // rate, and the violation is what prompts them to do so — so that case falls through to the rate check below.
            const isTransactionOnPolicyExpenseChat = updatedTransaction.participants?.some((participant) => participant?.isPolicyExpenseChat);
            if (TransactionUtils.isCustomUnitRateIDForP2P(updatedTransaction) && !isTransactionOnPolicyExpenseChat) {
                newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY});
            } else {
                const isPerDiem = TransactionUtils.isPerDiemRequest(updatedTransaction);
                let policyForCustomUnitRate = policy;

                if (!isPerDiem && isDistanceRequestForCustomUnit && !getDistanceRateCustomUnitRate(policy, customUnitRateID)) {
                    policyForCustomUnitRate = distanceOriginalPolicy ?? policy;
                }

                const customRate = isPerDiem ? getPerDiemRateCustomUnitRate(policy, customUnitRateID) : getDistanceRateCustomUnitRate(policyForCustomUnitRate, customUnitRateID);
                // The server returns customUnitOutOfPolicy for a disabled distance rate, a deleted rate, and a rate pending deletion.
                const isDisabledDistanceRate = isDistanceRequestForCustomUnit && customRate?.enabled === false;
                const isRateValid = customRate?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !isDisabledDistanceRate;
                if (customRate && isRateValid) {
                    newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY});
                    newTransactionViolations = syncCustomUnitRateOutOfDateRangeViolation(newTransactionViolations, updatedTransaction, policyForCustomUnitRate);
                } else if ((isSelfDM || TransactionUtils.isExpenseUnreported(updatedTransaction)) && isDistanceRequestForCustomUnit) {
                    // Unreported expenses are self-DM Track expenses. Keep them clear of this warning.
                    newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE});
                    newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY});
                } else {
                    newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE});
                    newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY});
                    newTransactionViolations.push({
                        name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        showInReview: true,
                    });
                }
            }
        }

        const isControlPolicy = policy.type === CONST.POLICY.TYPE.CORPORATE;
        // `getCreated` rather than `modifiedCreated ?? created`: the backend sends `modifiedCreated: ''` when the date
        // was never edited, and `??` only falls back on null/undefined, so the empty string would win.
        const inputDate = TransactionUtils.getCreated(updatedTransaction);
        const shouldDisplayFutureDateViolation = !isInvoiceTransaction && DateUtils.isTransactionDateFuture(inputDate) && isControlPolicy;
        const hasReceiptRequiredViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.RECEIPT_REQUIRED && violation.data);
        const hasCategoryReceiptRequiredViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.RECEIPT_REQUIRED && !violation.data);
        const hasItemizedReceiptRequiredViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
        const existingOverLimitViolation = transactionViolations.find((violation) => violation.name === CONST.VIOLATIONS.OVER_LIMIT);
        const existingCategoryOverLimitViolation = transactionViolations.find((violation) => violation.name === CONST.VIOLATIONS.OVER_CATEGORY_LIMIT);
        const hasOverLimitViolation = !!existingOverLimitViolation;
        const hasOverTripLimitViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.OVER_TRIP_LIMIT);
        const hasCategoryOverLimitViolation = !!existingCategoryOverLimitViolation;
        const hasMissingCommentViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.MISSING_COMMENT);
        const hasMissingAttendeesViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.MISSING_ATTENDEES);
        const hasTaxOutOfPolicyViolation = transactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.TAX_OUT_OF_POLICY);
        const isDistanceRequest = TransactionUtils.isDistanceRequest(updatedTransaction);
        const isPerDiemRequest = TransactionUtils.isPerDiemRequest(updatedTransaction);
        const isTimeRequest = TransactionUtils.isTimeRequest(updatedTransaction);
        const isPolicyTrackTaxEnabled = isTaxTrackingEnabled(true, policy, isDistanceRequest, isPerDiemRequest, isTimeRequest);

        // A disabled tax rate keeps its key (just `isDisabled: true`) but isn't valid, so it stays out of policy. A
        // key-only check would treat it as in-policy and drop the violation on any unrelated recompute (e.g. tag delete).
        // The code is resolved first so a rate whose code was renamed isn't reported as out of policy.
        const taxRate = updatedTransaction.taxCode ? policy.taxRates?.taxes?.[resolveCurrentTaxCode(policy, updatedTransaction.taxCode)] : undefined;
        const isTaxRateValid = !!taxRate && !taxRate.isDisabled;

        const amount = hasValidModifiedAmount(updatedTransaction) ? Number(updatedTransaction.modifiedAmount) : updatedTransaction.amount;
        const currency = updatedTransaction.modifiedCurrency || updatedTransaction.currency;
        const canCalculateAmountViolations = policy.outputCurrency === currency;

        const categoryName = updatedTransaction.category;
        const categoryMaxAmountNoReceipt = policyCategories[categoryName ?? '']?.maxAmountNoReceipt;
        const categoryMaxAmountNoItemizedReceipt = policyCategories[categoryName ?? '']?.maxAmountNoItemizedReceipt;
        const maxAmountNoReceipt = policy.maxExpenseAmountNoReceipt;
        const maxAmountNoItemizedReceipt = policy.maxExpenseAmountNoItemizedReceipt;
        // Amount is stored with opposite sign (negative for expenses), so we negate it to get the actual expense amount
        const expenseAmount = -amount;

        // A SmartScanned multi-day reservation is measured against its average nightly rate rather than its total
        const reservationNights = TransactionUtils.getReservationNights(updatedTransaction);
        const amountForLimitCheck = reservationNights > 0 ? expenseAmount / reservationNights : expenseAmount;
        // The night count decides whether the violation reads as a nightly rate or a total, so an existing violation
        // carrying a different count has to be rebuilt rather than left in place.
        const expectedNights = reservationNights > 0 ? reservationNights : undefined;
        const hasStaleCategoryOverLimitNights = hasCategoryOverLimitViolation && existingCategoryOverLimitViolation?.data?.nights !== expectedNights;

        // The category maxExpenseAmountNoReceipt and maxExpenseAmount settings override the respective policy settings.
        const shouldShowReceiptRequiredViolation =
            canCalculateAmountViolations &&
            !isInvoiceTransaction &&
            typeof categoryMaxAmountNoReceipt !== 'number' &&
            typeof maxAmountNoReceipt === 'number' &&
            isMaxExpenseAmountRuleEnabled(maxAmountNoReceipt) &&
            expenseAmount > maxAmountNoReceipt &&
            !TransactionUtils.hasReceipt(updatedTransaction) &&
            isControlPolicy;
        const shouldShowCategoryReceiptRequiredViolation =
            canCalculateAmountViolations &&
            !isInvoiceTransaction &&
            typeof categoryMaxAmountNoReceipt === 'number' &&
            isMaxExpenseAmountRuleEnabled(categoryMaxAmountNoReceipt) &&
            expenseAmount > categoryMaxAmountNoReceipt &&
            !TransactionUtils.hasReceipt(updatedTransaction) &&
            isControlPolicy;

        const isEligibleForItemizedReceiptViolation = canCalculateAmountViolations && !isInvoiceTransaction && !TransactionUtils.hasReceipt(updatedTransaction) && isControlPolicy;

        // Check for itemized receipt requirement - policy level
        const shouldShowItemizedReceiptRequiredViolation =
            isEligibleForItemizedReceiptViolation &&
            typeof categoryMaxAmountNoItemizedReceipt !== 'number' &&
            typeof maxAmountNoItemizedReceipt === 'number' &&
            isMaxExpenseAmountRuleEnabled(maxAmountNoItemizedReceipt) &&
            expenseAmount > maxAmountNoItemizedReceipt;

        // Check for itemized receipt requirement - category level override
        const shouldShowCategoryItemizedReceiptRequiredViolation =
            isEligibleForItemizedReceiptViolation && typeof categoryMaxAmountNoItemizedReceipt === 'number' && expenseAmount > categoryMaxAmountNoItemizedReceipt;

        const overLimitAmount = policy.maxExpenseAmount;
        const categoryOverLimit = policyCategories[categoryName ?? '']?.maxExpenseAmount;
        const categoryExpenseLimitType = policyCategories[categoryName ?? '']?.expenseLimitType;
        const isIndividualExpenseLimitType = categoryExpenseLimitType === CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE || categoryExpenseLimitType === undefined;
        const amountForCategoryLimitCheck = isIndividualExpenseLimitType ? amountForLimitCheck : expenseAmount;
        const shouldShowOverLimitViolation =
            canCalculateAmountViolations &&
            !isInvoiceTransaction &&
            typeof categoryOverLimit !== 'number' &&
            typeof overLimitAmount === 'number' &&
            isMaxExpenseAmountRuleEnabled(overLimitAmount) &&
            expenseAmount > overLimitAmount &&
            isControlPolicy;
        // Ensure we are comparing amounts in the same currency
        const isSameCurrency = updatedTransaction.currency === currency;
        const shouldShowOverTripLimitViolation =
            canCalculateAmountViolations && !isInvoiceTransaction && TransactionUtils.hasReservationList(updatedTransaction) && isSameCurrency && expenseAmount > -updatedTransaction.amount;
        const shouldCategoryShowOverLimitViolation =
            canCalculateAmountViolations && !isInvoiceTransaction && typeof categoryOverLimit === 'number' && amountForCategoryLimitCheck > categoryOverLimit && isControlPolicy;
        const shouldShowMissingComment =
            !isInvoiceTransaction &&
            policyCategories?.[categoryName ?? '']?.areCommentsRequired &&
            !updatedTransaction.comment?.comment &&
            isControlPolicy &&
            arePolicyRulesEnabled(policy, policyCategories);
        const rawAttendees = updatedTransaction.modifiedAttendees ?? updatedTransaction.comment?.attendees;
        const attendees = convertAttendeesToArray(rawAttendees);
        const isAttendeeTrackingEnabled = isAttendeeTrackingEnabledForPolicy(policy);
        // The expense is valid when at least one attendee isn't the owner. Use the current user as the owner when the report isn't available, e.g. for an expense created offline
        const attendeesMinusOwnerCount = getAttendeesMinusOwnerCount(attendees, ownerLoginParam ?? getCurrentUserEmail());

        const shouldShowMissingAttendees =
            !isInvoiceTransaction &&
            isAttendeeTrackingEnabled &&
            !!policyCategories?.[categoryName ?? '']?.areAttendeesRequired &&
            isControlPolicy &&
            (attendees.length === 0 || attendeesMinusOwnerCount === 0);

        const hasFutureDateViolation = transactionViolations.some((violation) => violation.name === 'futureDate');
        // Add 'futureDate' violation if transaction date is in the future and policy type is corporate
        if (!hasFutureDateViolation && shouldDisplayFutureDateViolation) {
            newTransactionViolations.push({name: CONST.VIOLATIONS.FUTURE_DATE, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
        }

        // Remove 'futureDate' violation if transaction date is not in the future
        if (hasFutureDateViolation && !shouldDisplayFutureDateViolation) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.FUTURE_DATE});
        }

        // Remove itemized receipt required violation if it exists (will be re-added with updated data if still needed)
        if (canCalculateAmountViolations && hasItemizedReceiptRequiredViolation) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED});
        }

        // Add itemized receipt required violation if conditions are met (policy or category level)
        if (canCalculateAmountViolations && (shouldShowItemizedReceiptRequiredViolation || shouldShowCategoryItemizedReceiptRequiredViolation)) {
            newTransactionViolations.push({
                name: CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED,
                data:
                    shouldShowCategoryItemizedReceiptRequiredViolation || !policy.maxExpenseAmountNoItemizedReceipt
                        ? undefined
                        : {
                              amount: policy.maxExpenseAmountNoItemizedReceipt,
                              currency: policy.outputCurrency,
                          },
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            });
        }
        // If itemized receipt is required, don't also show regular receipt required
        const hasItemizedReceiptViolation = shouldShowItemizedReceiptRequiredViolation || shouldShowCategoryItemizedReceiptRequiredViolation;

        // Remove receipt required violation if it exists (will be re-added with updated data if still needed)
        if (canCalculateAmountViolations && (hasReceiptRequiredViolation || hasCategoryReceiptRequiredViolation)) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.RECEIPT_REQUIRED});
        }

        // Add receipt required violation if conditions are met and itemized receipt is not required
        if (canCalculateAmountViolations && !hasItemizedReceiptViolation && (shouldShowReceiptRequiredViolation || shouldShowCategoryReceiptRequiredViolation)) {
            newTransactionViolations.push({
                name: CONST.VIOLATIONS.RECEIPT_REQUIRED,
                data:
                    shouldShowCategoryReceiptRequiredViolation || !policy.maxExpenseAmountNoReceipt
                        ? undefined
                        : {
                              amount: policy.maxExpenseAmountNoReceipt,
                              currency: policy.outputCurrency,
                          },
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            });
        }

        if (canCalculateAmountViolations && hasOverLimitViolation && !shouldShowOverLimitViolation) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.OVER_LIMIT});
        }

        if (canCalculateAmountViolations && hasCategoryOverLimitViolation && (!shouldCategoryShowOverLimitViolation || hasStaleCategoryOverLimitNights)) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.OVER_CATEGORY_LIMIT});
        }

        if (
            canCalculateAmountViolations &&
            ((!hasOverLimitViolation && !!shouldShowOverLimitViolation) || ((!hasCategoryOverLimitViolation || hasStaleCategoryOverLimitNights) && shouldCategoryShowOverLimitViolation))
        ) {
            newTransactionViolations.push({
                name: shouldCategoryShowOverLimitViolation ? CONST.VIOLATIONS.OVER_CATEGORY_LIMIT : CONST.VIOLATIONS.OVER_LIMIT,
                data: {
                    amount: shouldCategoryShowOverLimitViolation ? categoryOverLimit : policy.maxExpenseAmount,
                    currency: policy.outputCurrency,
                    ...(shouldCategoryShowOverLimitViolation && isIndividualExpenseLimitType && reservationNights > 0 ? {nights: reservationNights} : {}),
                },
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            });
        }

        if (canCalculateAmountViolations && !hasOverTripLimitViolation && shouldShowOverTripLimitViolation) {
            newTransactionViolations.push({
                name: CONST.VIOLATIONS.OVER_TRIP_LIMIT,
                data: {
                    amount: -updatedTransaction.amount,
                    currency: updatedTransaction.currency,
                },
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            });
        }

        if (canCalculateAmountViolations && hasOverTripLimitViolation && !shouldShowOverTripLimitViolation) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.OVER_TRIP_LIMIT});
        }

        if (!hasMissingCommentViolation && shouldShowMissingComment) {
            newTransactionViolations.push({
                name: CONST.VIOLATIONS.MISSING_COMMENT,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            });
        }

        if (hasMissingCommentViolation && !shouldShowMissingComment) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.MISSING_COMMENT});
        }

        if (!hasMissingAttendeesViolation && shouldShowMissingAttendees) {
            newTransactionViolations.push({
                name: CONST.VIOLATIONS.MISSING_ATTENDEES,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            });
        }

        if (hasMissingAttendeesViolation && !shouldShowMissingAttendees) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.MISSING_ATTENDEES});
        }

        const hasTransactionTaxData = !!updatedTransaction.taxCode || !!updatedTransaction.taxValue || !!updatedTransaction.taxAmount;

        // When tax tracking is enabled, only a non-empty tax code that isn't a current policy rate is out of policy.
        // A transaction with no tax code (e.g. its tax was deleted) must not be flagged.
        const shouldAddTaxOutOfPolicy = !isTimeRequest && !isPerDiemRequest && (isPolicyTrackTaxEnabled ? !!updatedTransaction.taxCode && !isTaxRateValid : hasTransactionTaxData);

        if (!hasTaxOutOfPolicyViolation && shouldAddTaxOutOfPolicy) {
            newTransactionViolations.push({name: CONST.VIOLATIONS.TAX_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
        }

        if (hasTaxOutOfPolicyViolation && !shouldAddTaxOutOfPolicy) {
            newTransactionViolations = reject(newTransactionViolations, {name: CONST.VIOLATIONS.TAX_OUT_OF_POLICY});
        }
        return {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${updatedTransaction.transactionID}`,
            value: newTransactionViolations,
        };
    },

    /**
     * Gets the translated message for each violation type.
     *
     * Necessary because `translate` throws a type error if you attempt to pass it a template strings, when the
     * possible values could be either translation keys that resolve to  strings or translation keys that resolve to
     * functions.
     */
    getViolationTranslation(params: ViolationTranslationParams): string {
        const {
            violation,
            translate,
            dateFnsLocale,
            convertToDisplayString,
            canEdit = true,
            tags,
            companyCardPageURL,
            connectionLink,
            card,
            isMarkAsCash,
            routeDistanceMeters,
            distanceUnit,
            policyVendors,
            transactionCurrency,
        } = params;
        const {
            brokenBankConnection = false,
            isAdmin = false,
            isTransactionOlderThan7Days = false,
            member,
            category,
            amount = 0,
            currency = CONST.CURRENCY.USD,
            surcharge = 0,
            invoiceMarkup = 0,
            maxAge = 0,
            tagName,
            taxName,
            type,
            rterType,
            cardID,
            message = '',
            errorIndexes = [],
            missingFields = [],
        } = violation.data ?? {};

        if (isNonDefaultViolationName(violation.name)) {
            return getNonDefaultViolationTranslation(violation.name, translate);
        }

        switch (violation.name) {
            case 'allTagLevelsRequired':
                return translate('violations.allTagLevelsRequired');
            case 'autoReportedRejectedExpense':
                return translate('violations.autoReportedRejectedExpense');
            case 'billableExpense':
                return translate('violations.billableExpense');
            case 'cashExpenseWithNoReceipt':
                return translate('violations.cashExpenseWithNoReceipt', !isEmptyObject(violation.data) ? convertToDisplayString(amount, currency) : undefined);
            case 'categoryNotAllowed':
                return translate('violations.categoryNotAllowed');
            case 'categoryOutOfPolicy':
                return translate('violations.categoryOutOfPolicy');
            case 'conversionSurcharge':
                return translate('violations.conversionSurcharge', surcharge);
            case 'customUnitOutOfPolicy':
                return translate('violations.customUnitOutOfPolicy');
            case CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE: {
                const {startDate, endDate} = violation.data ?? {};
                const formattedStartDate = formatViolationDate(startDate, dateFnsLocale);
                const formattedEndDate = formatViolationDate(endDate, dateFnsLocale);
                if (formattedStartDate && formattedEndDate) {
                    return translate('violations.customUnitRateOutOfDateRange', {startDate: formattedStartDate, endDate: formattedEndDate});
                }
                if (formattedStartDate) {
                    return translate('violations.customUnitRateOutOfDateRangeStartOnly', {startDate: formattedStartDate});
                }
                if (formattedEndDate) {
                    return translate('violations.customUnitRateOutOfDateRangeEndOnly', {endDate: formattedEndDate});
                }
                return '';
            }
            case 'duplicatedTransaction':
                return translate('violations.duplicatedTransaction');
            case 'fieldRequired':
                return translate('violations.fieldRequired');
            case 'futureDate':
                return translate('violations.futureDate');
            case 'inactiveVendor':
                return translate('violations.inactiveVendor');
            case 'invoiceMarkup':
                return translate('violations.invoiceMarkup', invoiceMarkup);
            case 'maxAge':
                return translate('violations.maxAge', maxAge);
            case 'missingCategory':
                return translate('violations.missingCategory');
            case 'missingComment':
                return translate('violations.missingComment');
            case 'missingAttendees':
                return translate('violations.missingAttendees');
            case 'missingTag':
                return translate('violations.missingTag', tagName);
            case 'modifiedAmount':
                return translate('violations.modifiedAmount', type, violation.data?.displayPercentVariance);
            case 'modifiedDate':
                return translate('violations.modifiedDate');
            case 'increasedDistance': {
                const distance = routeDistanceMeters ?? 0;
                const formattedRouteDistance = distance > 0 && distanceUnit ? DistanceRequestUtils.getDistanceForDisplayLabel(distance, distanceUnit) : undefined;
                return translate('violations.increasedDistance', formattedRouteDistance);
            }
            case 'nonExpensiworksExpense':
                return translate('violations.nonExpensiworksExpense');
            case 'overAutoApprovalLimit':
                return translate('violations.overAutoApprovalLimit', convertToDisplayString(amount, currency));
            case 'overCategoryLimit':
                return violation.data?.nights
                    ? translate('violations.overCategoryLimitPerNight', convertToDisplayString(amount, currency))
                    : translate('violations.overCategoryLimit', convertToDisplayString(amount, currency));
            case 'overLimit':
                return translate('violations.overLimit', convertToDisplayString(amount, currency));
            case 'overTripLimit':
                return translate('violations.overTripLimit', convertToDisplayString(amount, currency));
            case 'overLimitAttendee':
                return translate('violations.overLimitAttendee', convertToDisplayString(amount, currency));
            case 'perDayLimit':
                return translate('violations.perDayLimit', convertToDisplayString(amount, currency));
            case 'receiptNotSmartScanned':
                return translate('violations.receiptNotSmartScanned');
            case 'receiptRequired':
                return translate('violations.receiptRequired', !isEmptyObject(violation.data) ? convertToDisplayString(amount, currency) : undefined, getDecodedCategoryName(category ?? ''));
            case 'itemizedReceiptRequired':
                return translate('violations.itemizedReceiptRequired', !isEmptyObject(violation.data) ? convertToDisplayString(amount, currency) : undefined);
            case 'customRules':
                return translate('violations.customRules', message);
            case 'ruleViolation':
                return buildRuleViolationMessage(violation.data?.filters, transactionCurrency ?? currency, convertToDisplayString, translate, policyVendors);
            case 'rter': {
                let isPersonalCardViolation = false;
                if (cardID !== undefined && cardID !== null && card) {
                    isPersonalCardViolation = !!isPersonalCard(card);
                }
                return translate(
                    'violations.rter',
                    brokenBankConnection,
                    isAdmin,
                    isTransactionOlderThan7Days,
                    member,
                    rterType,
                    companyCardPageURL,
                    connectionLink,
                    isPersonalCardViolation,
                    isMarkAsCash,
                );
            }
            case 'smartscanFailed':
                return translate('violations.smartscanFailed', {canEdit, missingFields});
            case 'someTagLevelsRequired':
                return getTagViolationMessagesForMultiLevelTags(tagName, errorIndexes, tags ?? {}, translate);
            case 'tagOutOfPolicy':
                return translate('violations.tagOutOfPolicy', tagName);
            case 'taxAmountChanged':
                return translate('violations.taxAmountChanged');
            case 'taxOutOfPolicy':
                return translate('violations.taxOutOfPolicy', taxName);
            case 'taxRateChanged':
                return translate('violations.taxRateChanged');
            case 'taxRequired':
                return translate('violations.taxRequired');
            case 'hold':
                return translate('violations.hold');
            case 'companyCardRequired':
                return translate('violations.companyCardRequired');
            case CONST.VIOLATIONS.PROHIBITED_EXPENSE:
                return translate('violations.prohibitedExpense', violation.data?.prohibitedExpenseRule ?? []);
            case CONST.VIOLATIONS.RECEIPT_GENERATED_WITH_AI:
                return translate('violations.receiptGeneratedWithAI');
            case CONST.VIOLATIONS.NO_ROUTE:
                return translate('violations.noRoute');
            default: {
                // The interpreter should never get here because the switch cases should be exhaustive.
                // If typescript is showing an error below, the switch is out of sync with the
                // `ViolationNames` type — add the missing case (or remove the obsolete one).
                const exhaustiveCheck: never = violation.name;
                return exhaustiveCheck;
            }
        }
    },

    getRBRMessages({
        transaction,
        transactionViolations,
        translate,
        dateFnsLocale,
        convertToDisplayString,
        missingFieldError,
        transactionThreadActions,
        tags,
        companyCardPageURL,
        connectionLink,
        cardList,
        isMarkAsCash,
        canEdit = true,
        policyVendors,
    }: {
        transaction: Transaction;
        transactionViolations: TransactionViolation[];
        translate: LocaleContextProps['translate'];
        dateFnsLocale: LocaleContextProps['dateFnsLocale'];
        convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
        missingFieldError?: string;
        transactionThreadActions?: ReportAction[];
        tags?: PolicyTagLists;
        companyCardPageURL?: string;
        connectionLink?: string;
        cardList?: CardList;
        isMarkAsCash?: boolean;
        canEdit?: boolean;
        policyVendors?: PolicyVendors;
    }): string {
        const errorMessages = extractErrorMessages(transaction?.errors ?? {}, transactionThreadActions?.filter((e) => !!e.errors) ?? [], translate);
        const filteredViolations = filterReceiptViolations(transactionViolations);

        return [
            ...errorMessages,
            ...(missingFieldError ? [`${missingFieldError}.`] : []),
            // Some violations end with a period already so lets make sure the connected messages have only single period between them
            // and end with a single dot.
            ...filteredViolations.map((violation) => {
                const cardID = violation?.data?.cardID;
                const card = cardID ? cardList?.[cardID] : undefined;
                const message = ViolationsUtils.getViolationTranslation({
                    dateFnsLocale,
                    violation,
                    translate,
                    convertToDisplayString,
                    canEdit,
                    tags,
                    companyCardPageURL,
                    connectionLink,
                    card,
                    isMarkAsCash,
                    routeDistanceMeters: transaction?.comment?.customUnit?.routeDistanceMeters,
                    distanceUnit: transaction?.comment?.customUnit?.distanceUnit,
                    policyVendors,
                    transactionCurrency: transaction.currency,
                });
                if (!message) {
                    return;
                }
                const textMessage = Parser.htmlToText(message);
                return textMessage.endsWith('.') ? message : `${message}.`;
            }),
        ]
            .filter(Boolean)
            .join(' ');
    },

    /**
     * Checks if any transactions in the report have violations that should be visible to the current user.
     * Filters violations based on user role (submitter, admin, policy member) and report state.
     * Also filters out dismissed violations.
     *
     * `excludedViolationNames` lets a caller that is answering a narrower question than "is anything visible" drop
     * violations by name first. Callers that pair this with their own name-filtered check must pass the same list here,
     * otherwise an excluded-but-visible violation vouches for a violation that the caller has already filtered out.
     */
    hasVisibleViolationsForUser(
        report: OnyxEntry<Report>,
        violations: OnyxCollection<TransactionViolation[]>,
        currentUserEmail: string,
        currentUserAccountID: number,
        policy: OnyxEntry<Policy>,
        transactions: Transaction[],
        excludedViolationNames: ViolationName[] = [],
    ): boolean {
        if (!report || !violations || !transactions) {
            return false;
        }

        // Check if any transaction has at least one violation visible to the current user
        return transactions.some((transaction) => {
            const transactionViolations = violations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
            if (!transactionViolations) {
                return false;
            }

            // Check if any violation is not dismissed and should be shown based on user role and violation type
            return transactionViolations.some((violation: TransactionViolation) => {
                return (
                    !excludedViolationNames.includes(violation.name) &&
                    !isViolationDismissed(transaction, violation, currentUserEmail, currentUserAccountID, report, currentUserEmail, policy) &&
                    shouldShowViolation(report, policy, violation.name, currentUserEmail, currentUserAccountID, true, transaction)
                );
            });
        });
    },
    hasEnabledTags,
    getEnabledTagsByListName,
};

export {getIsViolationFixed, isHardViolationOrRateDateWarning, syncCustomUnitOutOfPolicyViolation, syncCustomUnitRateOutOfDateRangeViolation};
export default ViolationsUtils;
export {filterReceiptViolations};
