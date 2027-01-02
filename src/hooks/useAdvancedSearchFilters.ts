import {isFilterableBankAccount} from '@libs/BankAccountUtils';
import {hasVendorFeatureOnAnyPolicy, isGroupPolicy, isPendingDeletePolicy, isPolicyFeatureEnabled} from '@libs/PolicyUtils';
import {getReportFieldsWithoutFailedAdds} from '@libs/ReportUtils';
import {getHasOptionAvailability} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Policy} from '@src/types/onyx';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {filterCardsHiddenFromSearch} from '@selectors/Card';
import {emailSelector} from '@selectors/Session';

import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePersonalAndWorkspaceCardList from './usePersonalAndWorkspaceCardList';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';
import useWorkspaceList from './useWorkspaceList';

/**
 * typeFiltersKeys is stored as an object keyed by the different search types.
 * Each value is then an array of arrays where each inner array is a separate section in the UI.
 */
const typeFiltersKeys = {
    [CONST.SEARCH.DATA_TYPES.EXPENSE]: [
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY,
        ],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE, CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED, CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS, CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_USER_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_PAYROLL_ID,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY,
        ],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED, CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED, CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.ORDER_DEAL_NUMBERS,
        ],
    ],
    [CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT]: [
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_USER_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_PAYROLL_ID,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS,
        ],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED, CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED, CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.ORDER_DEAL_NUMBERS,
        ],
    ],
    [CONST.SEARCH.DATA_TYPES.INVOICE]: [
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY,
        ],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED, CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED, CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED, CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID, CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
        ],
    ],
    [CONST.SEARCH.DATA_TYPES.BILL]: [
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY,
        ],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED, CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED, CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED, CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID, CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
        ],
    ],
    [CONST.SEARCH.DATA_TYPES.TRIP]: [
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
        ],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY,
        ],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED, CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED, CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED, CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID, CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED, CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID, CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE, CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN],
    ],
    [CONST.SEARCH.DATA_TYPES.CHAT]: [
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID],
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.IN,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.IS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
        ],
    ],
    [CONST.SEARCH.DATA_TYPES.TASK]: [
        [
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
        ],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION, CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE, CONST.SEARCH.SYNTAX_FILTER_KEYS.IN],
    ],
};

/** A trip search that returns trip rooms only filters by what a trip row has */
const tripRoomFiltersKeys: (typeof typeFiltersKeys)[typeof CONST.SEARCH.DATA_TYPES.TRIP] = [
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID],
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE],
];

function shouldDisplayFilter(numberOfFilters: number, isFeatureEnabled: boolean, singlePolicyCondition = false): boolean {
    return (numberOfFilters !== 0 || singlePolicyCondition) && isFeatureEnabled;
}

/**
 * Selector that pre-computes all policy-derived flags in a single pass.
 * Returns a small object so Onyx's deepEqual comparison is trivially cheap,
 * preventing re-renders when policy data changes but derived values don't.
 */
const policyDerivedSelector = (policies: OnyxCollection<Policy>) => {
    let areTagsEnabled = false;
    let areTaxEnabled = false;
    let isAttendeeTrackingEnabled = false;
    let hasReportFields = false;
    let hasAnyTaxRates = false;
    let hasNonPersonalPolicies = false;

    for (const policy of Object.values(policies ?? {})) {
        if (!policy) {
            continue;
        }
        // Category is only offered when there is a group workspace to have categories. Pending join requests and workspaces
        // pending delete don't count, but archived workspaces still do so old expenses can be filtered by category.
        if (!hasNonPersonalPolicies && isGroupPolicy(policy) && !policy.isJoinRequestPending && !isPendingDeletePolicy(policy)) {
            hasNonPersonalPolicies = true;
        }
        if (!areTagsEnabled) {
            areTagsEnabled = isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED);
        }
        if (!areTaxEnabled) {
            areTaxEnabled = isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED);
        }
        if (!isAttendeeTrackingEnabled) {
            isAttendeeTrackingEnabled = isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.IS_ATTENDEE_TRACKING_ENABLED);
        }
        if (!hasReportFields) {
            hasReportFields = Object.values(getReportFieldsWithoutFailedAdds(policy.fieldList)).some((val) => val.type !== CONST.POLICY.DEFAULT_FIELD_LIST_TYPE);
        }
        if (!hasAnyTaxRates && policy.taxRates?.taxes && Object.keys(policy.taxRates.taxes).length > 0) {
            hasAnyTaxRates = true;
        }
    }

    return {areTagsEnabled, areTaxEnabled, isAttendeeTrackingEnabled, hasReportFields, hasAnyTaxRates, hasNonPersonalPolicies};
};

/**
 * Extracts only the fields needed for advanced search filter visibility checks.
 * Strips heavyweight fields like connections, customUnits, rules, exportLayouts, etc.
 */
function advancedSearchPoliciesSelector(policies: OnyxCollection<Policy>): OnyxCollection<Policy> {
    if (!policies) {
        return policies;
    }
    const result: OnyxCollection<Policy> = {};
    for (const [key, policy] of Object.entries(policies)) {
        if (!policy) {
            continue;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- returns a Policy subset consumed by useWorkspaceList, WorkspaceSelector, and getHasOptionAvailability, which expect OnyxCollection<Policy>
        result[key] = {
            id: policy.id,
            name: policy.name,
            type: policy.type,
            role: policy.role,
            employeeList: policy.employeeList,
            owner: policy.owner,
            avatarURL: policy.avatarURL,
            isJoinRequestPending: policy.isJoinRequestPending,
            pendingAction: policy.pendingAction,
            errors: policy.errors,
            taxRates: policy.taxRates,
            tax: policy.tax,
            areTagsEnabled: policy.areTagsEnabled,
            areInvoicesEnabled: policy.areInvoicesEnabled,
            isAttendeeTrackingEnabled: policy.isAttendeeTrackingEnabled,
            fieldList: policy.fieldList,
            archivedDate: policy.archivedDate,
        } as Policy;
    }
    return result;
}

/**
 * Checks whether a single policy's tag lists contain at least one tag.
 * Short-circuits on the first tag found.
 */
function useAdvancedSearchFiltersWorkspaces(policies: OnyxCollection<Policy>, searchTerm?: string) {
    const {localeCompare} = useLocalize();
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});

    const {sections: workspaces, shouldShowSearchInput: shouldShowWorkspaceSearchInput} = useWorkspaceList({
        policies,
        currentUserLogin,
        shouldShowPendingDeletePolicy: false,
        selectedPolicyIDs: undefined,
        searchTerm: searchTerm ?? '',
        localeCompare,
        includeArchivedPolicy: true,
    });

    return {workspaces, shouldShowWorkspaceSearchInput};
}

function shouldDisplayCardFilterSelector(cardList: OnyxEntry<CardList>) {
    return shouldDisplayFilter(Object.keys(filterCardsHiddenFromSearch(cardList)).length, true);
}

function useAdvancedSearchFilters(type: SearchDataTypes | undefined) {
    const shouldDisplayCardFilter = usePersonalAndWorkspaceCardList(shouldDisplayCardFilterSelector);
    const [policies = getEmptyObject<NonNullable<OnyxCollection<Policy>>>()] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: advancedSearchPoliciesSelector});
    const [policyDerived] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: policyDerivedSelector});
    const {isBetaEnabled} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);
    const isVendorFilterAvailableSelector = (allPolicies: OnyxCollection<Policy>) => hasVendorFeatureOnAnyPolicy(allPolicies, isVendorMatchingBetaEnabled);
    const [isVendorFilterAvailable = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: isVendorFilterAvailableSelector});
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const shouldDisplayViolationFilter = getHasOptionAvailability(policies).shouldShowViolations;

    const {workspaces} = useAdvancedSearchFiltersWorkspaces(policies);

    const shouldDisplayCategoryFilter = !!policyDerived?.hasNonPersonalPolicies;
    const shouldDisplayTagFilter = !!policyDerived?.areTagsEnabled;
    // Count business accounts that aren't partially set up, mirroring BankAccountSelector so the row never shows above an empty picker.
    const hasFilterableBankAccount = Object.values(bankAccountList ?? {}).some(isFilterableBankAccount);
    const shouldDisplayBankAccountFilter = shouldDisplayFilter(hasFilterableBankAccount ? 1 : 0, true);
    const shouldDisplayTaxFilter = shouldDisplayFilter(policyDerived?.hasAnyTaxRates ? 1 : 0, policyDerived?.areTaxEnabled ?? false);
    const shouldDisplayWorkspaceFilter = workspaces.some((section) => section.data.length > 0);
    const shouldReturnTripRooms = useShouldReturnTripRooms(type);

    let currentType = type ?? CONST.SEARCH.DATA_TYPES.EXPENSE;

    if (!(currentType in typeFiltersKeys)) {
        currentType = CONST.SEARCH.DATA_TYPES.EXPENSE;
    }

    return (shouldReturnTripRooms ? tripRoomFiltersKeys : typeFiltersKeys[currentType])
        .map((section) =>
            section
                .map((key) => {
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY && !shouldDisplayCategoryFilter) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG && !shouldDisplayTagFilter) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR && !isVendorFilterAvailable) {
                        return;
                    }
                    if (
                        (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID ||
                            key === CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED ||
                            key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED ||
                            key === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS) &&
                        !shouldDisplayCardFilter
                    ) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT && !shouldDisplayBankAccountFilter) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE && !shouldDisplayTaxFilter) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION && !shouldDisplayViolationFilter) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID && !shouldDisplayWorkspaceFilter) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE && !(policyDerived?.isAttendeeTrackingEnabled ?? true)) {
                        return;
                    }
                    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD && !(policyDerived?.hasReportFields ?? false)) {
                        return;
                    }
                    return key;
                })
                .filter((filter): filter is NonNullable<typeof filter> => !!filter),
        )
        .filter((section) => !!section.length);
}

export default useAdvancedSearchFilters;
export {useAdvancedSearchFiltersWorkspaces, advancedSearchPoliciesSelector};
