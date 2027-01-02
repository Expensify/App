import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import type {UpdateMoneyRequestParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {isCategoryVisibleToMember} from '@libs/CategoryUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {getChangedTagLevels} from '@libs/MerchantRuleSuggestionUtils';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import {rand64} from '@libs/NumberUtils';
import {hasDependentTags, isGroupPolicy, isTaxTrackingEnabled, isWorkflowApprover} from '@libs/PolicyUtils';
import {getReportTransactions} from '@libs/ReportTransactions';
import type {TransactionDetails} from '@libs/ReportUtils';
import {
    buildOptimisticModifiedExpenseReportAction,
    getOutstandingChildRequest,
    getParsedComment,
    getTransactionDetails,
    hasViolations as hasViolationsReportUtils,
    isCurrentUserSubmitter,
    isExpenseOrBillReport,
    isExpenseReport,
    isInvoiceReport as isInvoiceReportReportUtils,
    isOneTransactionThread,
    isOpenReport,
    isPolicyAdmin,
    isReportManager,
    isSelfDM,
    isTrackExpenseReport,
    shouldEnableNegative,
} from '@libs/ReportUtils';
import {
    getAmount,
    getClearedPendingFields,
    getDistanceRateTaxUpdates,
    getMerchant,
    getTag,
    getUpdatedTransaction,
    hasLocallyKnownDistance,
    hasSubmissionBlockingViolationInReport,
    haveWaypointAddressesChanged,
    isDistanceRequest as isDistanceRequestTransactionUtils,
    isFetchingWaypointsFromServer,
    isMapBasedDistanceRequest,
    isOnHold,
    isScanning,
} from '@libs/TransactionUtils';
import {removeTransactionFromDuplicateTransactionViolation} from '@libs/TransactionUtils/duplicates';
import getTransactionRevertValues from '@libs/TransactionUtils/getTransactionRevertValues';
import ViolationsUtils, {syncCustomUnitRateOutOfDateRangeViolation} from '@libs/Violations/ViolationsUtils';

import {trackMerchantRuleSuggestion} from '@userActions/MerchantRuleSuggestion';
import {buildOptimisticPolicyRecentlyUsedTags} from '@userActions/Policy/Tag';
import {stringifyWaypointsForAPI} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {Unit} from '@src/types/onyx/Policy';
import type RecentlyUsedTags from '@src/types/onyx/RecentlyUsedTags';
import type {OnyxData} from '@src/types/onyx/Request';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import type {Routes, TransactionChanges, WaypointCollection} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxKey, OnyxUpdate} from 'react-native-onyx';

import {getUnixTime} from 'date-fns';
// eslint-disable-next-line you-dont-need-lodash-underscore/union-by
import lodashUnionBy from 'lodash/unionBy';
import Onyx from 'react-native-onyx';

import {getAllTransactionViolations, getRecentAttendees} from '.';
import {getUpdatedMoneyRequestReportData, mergePolicyRecentlyUsedCategories, mergePolicyRecentlyUsedCurrencies} from './MoneyRequestBuilder';

type UpdateMoneyRequestData<TKey extends OnyxKey> = {
    params: UpdateMoneyRequestParams;
    onyxData: OnyxData<TKey>;
};

type UpdateMoneyRequestDateParams = {
    translate: LocaleContextProps['translate'];
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    transactions: OnyxCollection<OnyxTypes.Transaction>;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    value: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    isOffline: boolean;
    hash?: number;
    delegateAccountID: number | undefined;
    policyForTrackExpense?: OnyxEntry<OnyxTypes.Policy>;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    distanceOriginalPolicy?: OnyxEntry<OnyxTypes.Policy>;
    isTrackIntentUser: boolean | undefined;
    personalPolicyOutputCurrency: string | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    /** RNVP of `parentReport`. When `undefined`, falls back to the module-level Onyx cache */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

type SearchSnapshotOnyxData = {
    optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
    successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
    failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
};

type SearchSnapshotUpdateParams = {
    hash?: number;
    transactionID: string | undefined;
    updatedTransaction: OnyxTypes.Transaction;
    pendingFields: OnyxTypes.Transaction['pendingFields'];
    clearedPendingFields: OnyxTypes.Transaction['pendingFields'];
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    optimisticViolations?: OnyxEntry<OnyxTypes.TransactionViolations>;
    currentTransactionViolations?: OnyxEntry<OnyxTypes.TransactionViolations>;
};

function getEditRevertValues(transaction: OnyxEntry<OnyxTypes.Transaction>, optimisticTransaction: OnyxEntry<NullishDeep<OnyxTypes.Transaction>>) {
    return getTransactionRevertValues(transaction, {...optimisticTransaction, receipt: undefined});
}

/**
 * Builds Onyx writes for the Search snapshot.
 * Search result rows render from snapshot data, so TRANSACTION writes alone do not refresh the list.
 */
function getSearchSnapshotUpdates({
    hash,
    transactionID,
    updatedTransaction,
    pendingFields,
    clearedPendingFields,
    transaction,
    optimisticViolations,
    currentTransactionViolations,
}: SearchSnapshotUpdateParams): SearchSnapshotOnyxData {
    if (!hash || !transactionID) {
        return {
            optimisticData: [],
            successData: [],
            failureData: [],
        };
    }

    const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
    const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
    const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;

    const optimisticSnapshotData: SearchResultDataType = {};
    optimisticSnapshotData[transactionKey] = {...updatedTransaction, pendingFields};
    if (optimisticViolations !== undefined) {
        optimisticSnapshotData[violationsKey] = optimisticViolations;
    }

    const successSnapshotData: NullishDeep<SearchResultDataType> = {};
    successSnapshotData[transactionKey] = {pendingFields: clearedPendingFields};

    const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
    failureSnapshotData[transactionKey] = {...getEditRevertValues(transaction, updatedTransaction), pendingFields: clearedPendingFields};
    if (currentTransactionViolations !== undefined) {
        failureSnapshotData[violationsKey] = currentTransactionViolations;
    }

    return {
        optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: snapshotKey, value: {data: optimisticSnapshotData}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: snapshotKey, value: {data: successSnapshotData}}],
        failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: snapshotKey, value: {data: failureSnapshotData}}],
    };
}

function getRecalculatedDistanceRateIDForExpenseDate({
    transaction,
    transactionThreadReport,
    parentReport,
    policy,
    expenseDate,
}: {
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    expenseDate: string;
}): string | undefined {
    if (!transaction || !isDistanceRequestTransactionUtils(transaction)) {
        return undefined;
    }

    const isTrackExpense = isTrackExpenseReport(transactionThreadReport) && isSelfDM(parentReport);
    const isWorkspaceDistanceExpense = isExpenseReport(parentReport);

    if (!isWorkspaceDistanceExpense && !isTrackExpense) {
        return undefined;
    }

    if (!policy || !isGroupPolicy(policy)) {
        return undefined;
    }

    const currentRateID = transaction.comment?.customUnit?.customUnitRateID;
    if (!currentRateID || currentRateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID) {
        return undefined;
    }

    const currentMileageRate = DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: currentRateID, policy});
    if (currentMileageRate && currentMileageRate.enabled !== false && DistanceRequestUtils.isRateEligibleForDate(currentMileageRate, expenseDate)) {
        return undefined;
    }

    const newRateID = DistanceRequestUtils.getCustomUnitRateID({
        reportID: parentReport?.reportID,
        isPolicyExpenseChat: isWorkspaceDistanceExpense,
        isTrackDistanceExpense: isTrackExpense,
        policy,
        expenseDate,
    });

    if (newRateID === currentRateID || newRateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID) {
        return undefined;
    }

    const newMileageRate = DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: newRateID, policy});
    if (!newMileageRate || !DistanceRequestUtils.isRateEligibleForDate(newMileageRate, expenseDate)) {
        return undefined;
    }

    return newRateID;
}

/** Updates the created date of an expense */
function updateMoneyRequestDate({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    transactions,
    transactionViolations,
    value,
    policy,
    policyTags,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    isOffline,
    hash,
    delegateAccountID,
    policyForTrackExpense,
    reportPolicyTags,
    distanceOriginalPolicy,
    isTrackIntentUser,
    personalPolicyOutputCurrency,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: UpdateMoneyRequestDateParams) {
    const isTrackExpense = isTrackExpenseReport(transactionThreadReport) && isSelfDM(parentReport);
    const effectivePolicy = isTrackExpense ? policyForTrackExpense : policy;
    const currentTransactionViolations = transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? [];
    const newRateID = getRecalculatedDistanceRateIDForExpenseDate({
        transaction,
        transactionThreadReport,
        parentReport,
        policy: effectivePolicy,
        expenseDate: value,
    });
    const currentRateID = transaction?.comment?.customUnit?.customUnitRateID;
    const shouldRecalculateRate = !!(newRateID && newRateID !== currentRateID && transaction && effectivePolicy);

    if (shouldRecalculateRate) {
        const distanceRateTaxUpdates =
            !isTrackExpense && isTaxTrackingEnabled(true, effectivePolicy, true) && transaction
                ? getDistanceRateTaxUpdates(effectivePolicy, transaction, newRateID, rules, getCurrencyDecimals)
                : undefined;

        updateMoneyRequestDistanceRate({
            translate,
            isVendorMatchingBetaEnabled,
            transaction,
            transactionThreadReport,
            parentReport,
            iouReportTransactions,
            iouReportOwnerLogin,
            rateID: newRateID,
            created: value,
            policy: effectivePolicy,
            policyTagList: policyTags,
            policyCategories,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            hash,
            transactions,
            transactionViolations,
            isOffline,
            updatedTaxAmount: distanceRateTaxUpdates?.taxAmount,
            updatedTaxCode: distanceRateTaxUpdates?.taxCode,
            updatedTaxValue: distanceRateTaxUpdates?.taxValue,
            distanceOriginalPolicy,
            currentTransactionViolations,
            reportPolicyTags,
            isTrackIntentUser,
            personalPolicyOutputCurrency,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            parentReportNameValuePairs,
        });
        return;
    }

    const transactionChanges: TransactionChanges = {
        created: value,
    };
    let data: UpdateMoneyRequestData<UpdateMoneyRequestDataKeys>;

    if (isTrackExpense) {
        data = getUpdateTrackExpenseParams({
            translate,
            transactionID,
            transaction,
            transactionThread: transactionThreadReport,
            transactionThreadParentReport: parentReport,
            transactionChanges,
            policy: effectivePolicy,
            delegateAccountID,
            currencyContext: {getCurrencyDecimals, getCurrencySymbol},
            rules,
            hash,
            distanceOriginalPolicy,
            currentTransactionViolations,
        });
    } else {
        data = getUpdateMoneyRequestParams({
            translate,
            isVendorMatchingBetaEnabled,
            transactionID,
            transaction,
            transactionThreadReport,
            iouReport: parentReport,
            iouReportTransactions,
            iouReportOwnerLogin,
            transactionChanges,
            policy: effectivePolicy,
            policyTagList: policyTags,
            reportPolicyTags,
            policyCategories,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            isOffline,
            hash,
            delegateAccountID,
            distanceOriginalPolicy,
            violations: currentTransactionViolations,
            isTrackIntentUser,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            iouReportNameValuePairs: parentReportNameValuePairs,
        });
        removeTransactionFromDuplicateTransactionViolation(data.onyxData, transactionID, transactions, transactionViolations);
    }
    const {params, onyxData} = data;
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE, params, onyxData);
}

/** Updates the billable field of an expense */
function updateMoneyRequestBillable({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    value,
    policy,
    policyTagList,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    isOffline,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: {
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactionID: string | undefined;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    value: boolean;
    translate: LocaleContextProps['translate'];
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    isOffline: boolean;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    if (!transactionID || !transactionThreadReport?.reportID) {
        return;
    }
    const transactionChanges: TransactionChanges = {
        billable: value,
    };
    const {params, onyxData} = getUpdateMoneyRequestParams({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        iouReport: parentReport,
        iouReportTransactions,
        iouReportOwnerLogin,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyCategories,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        isOffline,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        iouReportNameValuePairs: parentReportNameValuePairs,
    });
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_BILLABLE, params, onyxData);
    trackMerchantRuleSuggestion({
        transactionID,
        field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.BILLABLE,
        reportID: transactionThreadReport.reportID,
        policy,
        policyCategories,
        transaction,
        parentReport,
        currentUserLogin: currentUserEmailParam,
        currentUserAccountID: currentUserAccountIDParam,
    });
}

function updateMoneyRequestReimbursable({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    value,
    policy,
    policyTagList,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    isOffline,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    violations,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: {
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactionID: string | undefined;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    value: boolean;
    translate: LocaleContextProps['translate'];
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    isOffline: boolean;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    violations: OnyxEntry<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    if (!transactionID || !transactionThreadReport?.reportID) {
        return;
    }
    const transactionChanges: TransactionChanges = {
        reimbursable: value,
    };
    const {params, onyxData} = getUpdateMoneyRequestParams({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        iouReport: parentReport,
        iouReportTransactions,
        iouReportOwnerLogin,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyCategories,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        isOffline,
        delegateAccountID,
        isTrackIntentUser,
        violations,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        iouReportNameValuePairs: parentReportNameValuePairs,
    });
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_REIMBURSABLE, params, onyxData);
    trackMerchantRuleSuggestion({
        transactionID,
        field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.REIMBURSABLE,
        reportID: transactionThreadReport.reportID,
        policy,
        policyCategories,
        transaction,
        parentReport,
        currentUserLogin: currentUserEmailParam,
        currentUserAccountID: currentUserAccountIDParam,
    });
}

/** Updates the merchant field of an expense */
function updateMoneyRequestMerchant({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    value,
    policy,
    policyTagList,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    isOffline,
    hash,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    violations,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: {
    translate: LocaleContextProps['translate'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    value: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    isOffline: boolean;
    hash?: number;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    violations: OnyxEntry<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    /** RNVP of `parentReport`. When `undefined`, falls back to the module-level Onyx cache */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    const transactionChanges: TransactionChanges = {
        merchant: value,
    };
    let data: UpdateMoneyRequestData<UpdateMoneyRequestDataKeys>;

    if (isTrackExpenseReport(transactionThreadReport) && isSelfDM(parentReport)) {
        data = getUpdateTrackExpenseParams({
            translate,
            transactionID,
            transaction,
            transactionThread: transactionThreadReport,
            transactionThreadParentReport: parentReport,
            transactionChanges,
            policy,
            delegateAccountID,
            currencyContext: {getCurrencyDecimals, getCurrencySymbol},
            rules,
            hash,
        });
    } else {
        data = getUpdateMoneyRequestParams({
            translate,
            isVendorMatchingBetaEnabled,
            transactionID,
            transaction,
            transactionThreadReport,
            iouReport: parentReport,
            iouReportTransactions,
            iouReportOwnerLogin,
            transactionChanges,
            policy,
            policyTagList,
            reportPolicyTags,
            policyCategories,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            isOffline,
            hash,
            delegateAccountID,
            isTrackIntentUser,
            violations,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            iouReportNameValuePairs: parentReportNameValuePairs,
        });
    }
    const {params, onyxData} = data;
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_MERCHANT, params, onyxData);
}

/** Updates the attendees list of an expense */
function updateMoneyRequestAttendees({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    attendees,
    policy,
    policyTagList,
    policyCategories,
    violations,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    isOffline,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: {
    translate: LocaleContextProps['translate'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    attendees: Attendee[];
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    violations: OnyxEntry<OnyxTypes.TransactionViolations> | undefined;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    isOffline: boolean;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    const transactionChanges: TransactionChanges = {
        attendees,
    };
    const data = getUpdateMoneyRequestParams({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        iouReport: parentReport,
        iouReportTransactions,
        iouReportOwnerLogin,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyCategories,
        violations,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        isOffline,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        iouReportNameValuePairs: parentReportNameValuePairs,
    });
    const {params, onyxData} = data;
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_ATTENDEES, params, onyxData);
}

type UpdateMoneyRequestVendorParams = {
    transactionID: string;
    vendorID: string;
    vendorName: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport?: OnyxEntry<OnyxTypes.Report>;
    parentReport?: OnyxEntry<OnyxTypes.Report>;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    delegateAccountID: number | undefined;
    transactionViolations: OnyxEntry<OnyxTypes.TransactionViolations>;
};

/**
 * Update the QBO vendor matched to a non-reimbursable expense. The vendor lives on the transaction's
 * `comment.vendor` NVP as `{ externalID, wasManuallySet }`. `wasManuallySet` is hard-coded to `true` here
 * because this action is only called from user-driven flows (the App vendor picker, etc.); the PHP
 * fuzzy matcher writes auto-matches directly via `UpdateMoneyRequestVendor` with `wasManuallySet=false`.
 *
 * Passing `vendorID=''` clears the vendor from the transaction.
 */
function updateMoneyRequestVendor({
    transactionID,
    vendorID,
    vendorName,
    transaction,
    transactionThreadReport,
    parentReport,
    policy,
    delegateAccountID,
    transactionViolations,
}: UpdateMoneyRequestVendorParams) {
    // The caller passes the transaction so failureData can restore the actual previous vendor on API
    // failure instead of clearing it.
    const previousVendor = transaction?.comment?.vendor;
    const isClearing = !vendorID;

    const newVendorOptimisticValue = isClearing ? null : {externalID: vendorID, name: vendorName, wasManuallySet: true};

    // Build an optimistic MODIFIED_EXPENSE so the transaction thread shows "set vendor X" /
    // "changed vendor from X to Y" / "removed the vendor" immediately. Auth's UpdateMoneyRequestVendor
    // command writes the same {externalID, wasManuallySet} shape to the action's originalMessage; the
    // optimistic action mirrors that so the local render matches the eventual server payload.
    const optimisticModifiedExpense =
        transaction && transactionThreadReport?.reportID
            ? buildOptimisticModifiedExpenseReportAction(transactionThreadReport, transaction, {vendor: newVendorOptimisticValue}, isExpenseReport(parentReport), policy, delegateAccountID)
            : null;
    const optimisticReportActionID = optimisticModifiedExpense?.reportActionID ?? rand64();

    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const,
            value: {
                comment: {
                    vendor: newVendorOptimisticValue,
                },
                pendingFields: {
                    vendor: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const,
            value: {
                pendingFields: {
                    vendor: null,
                },
            },
        },
    ];

    // Only roll back the vendor when we have a known prior snapshot. If the transaction isn't passed
    // in AND isn't cached in Onyx yet, we don't know what to restore — writing null here would silently
    // clear a vendor we don't know about. The next server sync will reconcile.
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const,
            value: {
                pendingFields: {
                    vendor: null,
                },
                ...(transaction && {
                    comment: {
                        vendor: previousVendor ?? null,
                    },
                }),
            },
        },
    ];

    if (optimisticModifiedExpense && transactionThreadReport?.reportID) {
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}` as const,
                value: {
                    [optimisticModifiedExpense.reportActionID]: optimisticModifiedExpense as OnyxTypes.ReportAction,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}` as const,
                value: {
                    lastReadTime: optimisticModifiedExpense.created,
                },
            },
        );
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}` as const,
            value: {
                [optimisticModifiedExpense.reportActionID]: {pendingAction: null},
            },
        });
        failureData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}` as const,
                value: {
                    [optimisticModifiedExpense.reportActionID]: {
                        ...(optimisticModifiedExpense as OnyxTypes.ReportAction),
                        errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage'),
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}` as const,
                value: {
                    lastReadTime: transactionThreadReport.lastReadTime,
                },
            },
        );
    }

    // Optimistically clear any existing inactive-vendor violation. This is the user-driven write
    // path: the vendor selector RHP only offers vendors that are enabled on the policy, so a user
    // pick is always a valid vendor (resolving the violation); clearing the vendor likewise
    // resolves it (no vendor → no inactive-vendor). Without this, the stale violation persists
    // in Onyx until some unrelated recalculation fires, keeping the expense incorrectly flagged.
    const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;
    const currentViolations = transactionViolations ?? [];
    if (currentViolations.some((violation) => violation.name === CONST.VIOLATIONS.INACTIVE_VENDOR)) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: violationsKey,
            value: currentViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.INACTIVE_VENDOR),
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: violationsKey,
            value: currentViolations,
        });
    }

    API.write(
        WRITE_COMMANDS.UPDATE_MONEY_REQUEST_VENDOR,
        {
            transactionID,
            reportActionID: optimisticReportActionID,
            vendorID,
            vendorName,
            wasManuallySet: true,
        },
        {optimisticData, successData, failureData},
    );
}

type UpdateMoneyRequestTagParams = {
    translate: LocaleContextProps['translate'];
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    tag: string;
    /** Which level of a multi-level tag was edited, so the "Create a rule" callout can seed that level alone */
    tagListIndex?: number;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyRecentlyUsedTags: OnyxEntry<RecentlyUsedTags>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    hash?: number;
    isOffline: boolean;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    violations: OnyxEntry<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    /** RNVP of `parentReport`. When `undefined`, falls back to the module-level Onyx cache */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

/** Updates the tag of an expense */
function updateMoneyRequestTag({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    tag,
    tagListIndex,
    policy,
    policyTagList,
    policyRecentlyUsedTags,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    hash,
    isOffline,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    violations,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: UpdateMoneyRequestTagParams) {
    const transactionChanges: TransactionChanges = {
        tag,
    };
    const {params, onyxData} = getUpdateMoneyRequestParams({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        iouReport: parentReport,
        iouReportTransactions,
        iouReportOwnerLogin,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyRecentlyUsedTags,
        policyCategories,
        hash,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        isOffline,
        delegateAccountID,
        isTrackIntentUser,
        violations,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        iouReportNameValuePairs: parentReportNameValuePairs,
    });
    // Callers that edit one level of a multi-level tag say which. The rest, like the Search table, hand over a whole
    // tag, so the edited levels come from comparing it with the one `transaction` still holds. Worked out before the
    // write, because by the time the response lands the transaction already holds the new tag.
    let editedTagLevels: number[] | undefined;
    if (tagListIndex !== undefined) {
        editedTagLevels = [tagListIndex];
    } else if (transaction) {
        editedTagLevels = getChangedTagLevels(getTag(transaction), tag);
    }
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAG, params, onyxData);
    trackMerchantRuleSuggestion({
        transactionID,
        field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG,
        reportID: transactionThreadReport?.reportID,
        policy,
        policyCategories,
        transaction,
        parentReport,
        editedTagLevels,
        currentUserLogin: currentUserEmailParam,
        currentUserAccountID: currentUserAccountIDParam,
    });
}

/** Updates the created tax amount of an expense */
function updateMoneyRequestTaxAmount({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    taxAmount,
    policy,
    policyTagList,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: {
    translate: LocaleContextProps['translate'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    taxAmount: number;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    /** RNVP of `parentReport` */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    const transactionChanges = {
        taxAmount,
    };
    const {params, onyxData} = getUpdateMoneyRequestParams({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        iouReport: parentReport,
        iouReportTransactions,
        iouReportOwnerLogin,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyCategories,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        iouReportNameValuePairs: parentReportNameValuePairs,
    });
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAX_AMOUNT, params, onyxData);
}

type UpdateMoneyRequestTaxRateParams = {
    translate: LocaleContextProps['translate'];
    transactionID: string | undefined;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    taxCode: string;
    taxAmount: number;
    taxValue: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    violations: OnyxEntry<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    /** RNVP of `parentReport` */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

/** Updates the created tax rate of an expense */
function updateMoneyRequestTaxRate({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    taxCode,
    taxAmount,
    taxValue,
    policy,
    policyTagList,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    violations,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: UpdateMoneyRequestTaxRateParams) {
    const transactionChanges = {
        taxCode,
        taxAmount,
        taxValue,
    };
    const {params, onyxData} = getUpdateMoneyRequestParams({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        iouReport: parentReport,
        iouReportTransactions,
        iouReportOwnerLogin,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyCategories,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        delegateAccountID,
        isTrackIntentUser,
        violations,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        iouReportNameValuePairs: parentReportNameValuePairs,
    });

    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAX_RATE, params, onyxData);
    trackMerchantRuleSuggestion({
        transactionID,
        field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX,
        reportID: transactionThreadReport?.reportID,
        policy,
        policyCategories,
        transaction,
        parentReport,
        currentUserLogin: currentUserEmailParam,
        currentUserAccountID: currentUserAccountIDParam,
    });
}

type UpdateMoneyRequestDistanceParams = {
    translate: LocaleContextProps['translate'];
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    waypoints?: WaypointCollection;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    distance?: number;
    routes?: Routes;
    selectedRouteKey?: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    transactionBackup: OnyxEntry<OnyxTypes.Transaction>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    odometerStart?: number;
    odometerEnd?: number;
    odometerUnit?: Unit;
    distanceOriginalPolicy?: OnyxEntry<OnyxTypes.Policy>;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    personalPolicyOutputCurrency: string | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    violations: OnyxEntry<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    /** RNVP of `parentReport` */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

/** Updates the waypoints of a distance expense */
function updateMoneyRequestDistance({
    translate,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    waypoints,
    recentWaypoints = [],
    distance,
    routes = undefined,
    selectedRouteKey,
    policy,
    policyTagList,
    policyCategories,
    transactionBackup,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    odometerStart,
    odometerEnd,
    odometerUnit,
    distanceOriginalPolicy,
    delegateAccountID,
    isTrackIntentUser,
    personalPolicyOutputCurrency,
    reportPolicyTags,
    violations,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: UpdateMoneyRequestDistanceParams) {
    const transactionChanges: TransactionChanges = {
        // Don't sanitize waypoints here - keep all fields for Onyx optimistic data (e.g., keyForList)
        // Sanitization happens when building API params
        ...(waypoints && {waypoints}),
        // Only include routes when the caller explicitly provided them. Including `routes: undefined`
        // would make the optimistic merge wipe the existing route, briefly blanking the map thumbnail
        // and report preview before the server response restores it.
        ...(routes !== undefined && {routes}),
        ...(distance && {distance}),
        ...(selectedRouteKey !== undefined && {selectedRouteKey}),
        ...(odometerStart !== undefined && {odometerStart}),
        ...(odometerEnd !== undefined && {odometerEnd}),
    };
    let data: UpdateMoneyRequestData<UpdateMoneyRequestDataKeys | typeof ONYXKEYS.NVP_RECENT_WAYPOINTS>;

    if (isTrackExpenseReport(transactionThreadReport) && isSelfDM(parentReport)) {
        data = getUpdateTrackExpenseParams({
            translate,
            transactionID: transaction?.transactionID,
            transaction,
            transactionThread: transactionThreadReport,
            transactionThreadParentReport: parentReport,
            transactionChanges,
            policy,
            delegateAccountID,
            currencyContext: {personalPolicyOutputCurrency, getCurrencyDecimals, getCurrencySymbol},
            rules,
            distanceOriginalPolicy,
        });
    } else {
        data = getUpdateMoneyRequestParams({
            translate,
            isVendorMatchingBetaEnabled,
            transactionID: transaction?.transactionID,
            transaction,
            transactionThreadReport,
            iouReport: parentReport,
            iouReportTransactions,
            iouReportOwnerLogin,
            transactionChanges,
            policy,
            policyTagList,
            reportPolicyTags,
            policyCategories,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            isTrackIntentUser,
            personalPolicyOutputCurrency,
            violations,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            iouReportNameValuePairs: parentReportNameValuePairs,
        });
    }
    const {params, onyxData} = data;

    if (odometerStart !== undefined) {
        params.odometerStart = odometerStart;
    }
    if (odometerEnd !== undefined) {
        params.odometerEnd = odometerEnd;
    }
    if (odometerUnit !== undefined) {
        params.odometerUnit = odometerUnit;
    }
    const selectedRouteDistance = selectedRouteKey ? transaction?.routes?.[selectedRouteKey]?.distance : undefined;
    if (selectedRouteDistance) {
        params.selectedRouteDistance = selectedRouteDistance;
    }

    if (!distance) {
        const recentServerValidatedWaypoints = recentWaypoints.filter((item) => !item.pendingAction);
        onyxData?.failureData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.NVP_RECENT_WAYPOINTS}`,
            value: recentServerValidatedWaypoints,
        });
    }

    if (transactionBackup) {
        // We need to include all keys of the optimisticData's waypoints in the failureData for onyx merge to properly reset
        // waypoint keys that do not exist in the failureData's waypoints. For instance, if the optimisticData waypoints had
        // three keys and the failureData waypoint had only 2 keys then the third key that doesn't exist in the failureData
        // waypoints should be explicitly reset otherwise onyx merge will leave it intact.
        const allWaypointKeys = [...new Set([...Object.keys(transactionBackup.comment?.waypoints ?? {}), ...Object.keys(transaction?.comment?.waypoints ?? {})])];
        const onyxWaypoints = allWaypointKeys.reduce((acc: NullishDeep<WaypointCollection>, key) => {
            acc[key] = transactionBackup.comment?.waypoints?.[key] ? {...transactionBackup.comment?.waypoints?.[key]} : null;
            return acc;
        }, {});
        const allModifiedWaypointsKeys = [...new Set([...Object.keys(waypoints ?? {}), ...Object.keys(transaction?.modifiedWaypoints ?? {})])];
        const onyxModifiedWaypoints = allModifiedWaypointsKeys.reduce((acc: NullishDeep<WaypointCollection>, key) => {
            acc[key] = transactionBackup.modifiedWaypoints?.[key] ? {...transactionBackup.modifiedWaypoints?.[key]} : null;
            return acc;
        }, {});
        // A route switch alone leaves the routes untouched, so keep them instead of forcing a re-fetch that would
        // briefly blank the map.
        const shouldClearRoutes = routes !== undefined || haveWaypointAddressesChanged(transactionBackup?.comment?.waypoints, waypoints);
        onyxData?.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`,
            value: {
                comment: {
                    waypoints: onyxWaypoints,
                    customUnit: {
                        quantity: transactionBackup?.comment?.customUnit?.quantity ?? null,
                        routeDistanceMeters: transactionBackup?.comment?.customUnit?.routeDistanceMeters ?? null,
                    },
                    // When the routes are cleared below, restore the backed up selection instead of keeping a key that points at a route that no longer exists
                    selectedRouteKey: transactionBackup?.comment?.selectedRouteKey ?? null,
                },
                modifiedWaypoints: onyxModifiedWaypoints,
                ...(shouldClearRoutes && {routes: null}),

                // The restored waypoints are the trip this was decided for, so bring it back alongside them
                commuterExclusionPreview: transactionBackup?.commuterExclusionPreview ?? null,
            },
        });
    }

    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE, params, onyxData);
}

/**
 * An admin or approver coding a member's expense to a category the member can't use is overriding their category
 * visibility, so categoryNotAllowed is dismissed for everyone, matching the dismissal the backend saves. Any other
 * category change drops that dismissal, so the violation shows again if the expense later ends up on a category the
 * member can't use without an override.
 */
function buildCategoryOverrideDismissalOnyxData({
    transactionID,
    transaction,
    category,
    policy,
    iouReport,
    policyCategories,
    currentUserAccountID,
    currentUserEmail,
    iouReportOwnerLogin,
    rules,
    hash,
}: {
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    category: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountID: number;
    currentUserEmail: string;
    iouReportOwnerLogin: string | undefined;
    rules: OnyxCollection<OnyxTypes.Rule>;
    hash: number | undefined;
}): {
    optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
    failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
} {
    const ownerAccountID = iouReport?.ownerAccountID;
    const newPolicyCategory = category ? policyCategories?.[category] : undefined;
    // The same reviewers who can edit the expense: a draft report's managerID can be stale, so the owner's workflow
    // approver is read from the policy, as canEditMoneyRequest does
    const isWorkflowApproverEditing =
        isExpenseReport(iouReport) && isOpenReport(iouReport) && isWorkflowApprover(policy, iouReportOwnerLogin, rules, iouReport?.total ?? 0, currentUserEmail);
    const isReviewer = isPolicyAdmin(policy) || isReportManager(iouReport, currentUserAccountID) || isWorkflowApproverEditing;
    // A category that isn't loaded is left alone, since whether the member can use it isn't known
    const isOverridingVisibility =
        ownerAccountID !== undefined && ownerAccountID !== currentUserAccountID && isReviewer && !!newPolicyCategory && !isCategoryVisibleToMember(newPolicyCategory, ownerAccountID);
    const previousDismissal = transaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED];

    let optimisticDismissal: Record<string, string | number> | null;
    if (isOverridingVisibility) {
        optimisticDismissal = {[currentUserEmail]: getUnixTime(new Date())};
    } else if (previousDismissal) {
        optimisticDismissal = null;
    } else {
        return {optimisticData: [], failureData: []};
    }

    // The dismissal is merged, so on failure a key this change added is removed with null, and the old ones come back
    const failureDismissal = previousDismissal ? {...previousDismissal, ...(isOverridingVisibility && !previousDismissal[currentUserEmail] ? {[currentUserEmail]: null} : {})} : null;

    const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
    const buildUpdates = (dismissal: Record<string, string | number | null> | null): Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> => {
        const transactionUpdate = {comment: {dismissedViolations: {[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]: dismissal}}};
        const updates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [
            {onyxMethod: Onyx.METHOD.MERGE, key: transactionKey, value: transactionUpdate},
        ];
        if (hash) {
            const snapshotData: NullishDeep<SearchResultDataType> = {};
            snapshotData[transactionKey] = transactionUpdate;
            updates.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, value: {data: snapshotData}});
        }
        return updates;
    };
    return {optimisticData: buildUpdates(optimisticDismissal), failureData: buildUpdates(failureDismissal)};
}

/** Updates the category of an expense */
function updateMoneyRequestCategory({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    category,
    policy,
    policyTagList,
    policyCategories,
    policyRecentlyUsedCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    hash,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    violations,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: {
    translate: LocaleContextProps['translate'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    category: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    policyRecentlyUsedCategories: OnyxEntry<OnyxTypes.RecentlyUsedCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    hash?: number;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    violations: OnyxEntry<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    /** RNVP of `parentReport`. When `undefined`, falls back to the module-level Onyx cache */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    const transactionChanges: TransactionChanges = {
        category,
    };

    const {params, onyxData} = getUpdateMoneyRequestParams({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        iouReport: parentReport,
        iouReportTransactions,
        iouReportOwnerLogin,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyCategories,
        policyRecentlyUsedCategories,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        hash,
        delegateAccountID,
        isTrackIntentUser,
        violations,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        iouReportNameValuePairs: parentReportNameValuePairs,
    });
    const categoryOverrideDismissalOnyxData = buildCategoryOverrideDismissalOnyxData({
        transactionID,
        transaction,
        category,
        policy,
        iouReport: parentReport,
        policyCategories,
        currentUserAccountID: currentUserAccountIDParam,
        currentUserEmail: currentUserEmailParam,
        iouReportOwnerLogin,
        rules,
        hash,
    });
    onyxData.optimisticData?.push(...categoryOverrideDismissalOnyxData.optimisticData);
    onyxData.failureData?.push(...categoryOverrideDismissalOnyxData.failureData);

    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_CATEGORY, params, onyxData);
    trackMerchantRuleSuggestion({
        transactionID,
        field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY,
        reportID: transactionThreadReport?.reportID,
        policy,
        policyCategories,
        transaction,
        parentReport,
        currentUserLogin: currentUserEmailParam,
        currentUserAccountID: currentUserAccountIDParam,
    });
}

/** Updates the description of an expense */
function updateMoneyRequestDescription({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    comment,
    policy,
    policyTagList,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    hash,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    violations,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    policyVendors,
    parentReportNameValuePairs,
}: {
    translate: LocaleContextProps['translate'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    comment: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    policyVendors?: OnyxEntry<OnyxTypes.PolicyVendors>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    hash?: number;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    violations: OnyxEntry<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    /** RNVP of `parentReport`. When `undefined`, falls back to the module-level Onyx cache */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    const parsedComment = getParsedComment(comment);
    const transactionChanges: TransactionChanges = {
        comment: parsedComment,
    };
    let data: UpdateMoneyRequestData<UpdateMoneyRequestDataKeys>;

    if (isTrackExpenseReport(transactionThreadReport) && isSelfDM(parentReport)) {
        data = getUpdateTrackExpenseParams({
            translate,
            transactionID,
            transaction,
            transactionThread: transactionThreadReport,
            transactionThreadParentReport: parentReport,
            transactionChanges,
            policy,
            delegateAccountID,
            currencyContext: {getCurrencyDecimals, getCurrencySymbol},
            rules,
            hash,
        });
    } else {
        data = getUpdateMoneyRequestParams({
            translate,
            isVendorMatchingBetaEnabled,
            transactionID,
            transaction,
            transactionThreadReport,
            iouReport: parentReport,
            iouReportTransactions,
            iouReportOwnerLogin,
            transactionChanges,
            policy,
            policyTagList,
            reportPolicyTags,
            policyCategories,
            policyVendors,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            hash,
            delegateAccountID,
            isTrackIntentUser,
            violations,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            iouReportNameValuePairs: parentReportNameValuePairs,
        });
    }
    const {params, onyxData} = data;
    params.description = parsedComment;
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DESCRIPTION, params, onyxData);
    trackMerchantRuleSuggestion({
        transactionID,
        field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.DESCRIPTION,
        reportID: transactionThreadReport?.reportID,
        policy,
        policyCategories,
        transaction,
        parentReport,
        currentUserLogin: currentUserEmailParam,
        currentUserAccountID: currentUserAccountIDParam,
    });
}

/** Updates the distance rate of an expense */
function updateMoneyRequestDistanceRate({
    translate,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    rateID,
    created,
    policy,
    policyTagList,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    updatedTaxAmount,
    updatedTaxCode,
    updatedTaxValue,
    delegateAccountID,
    hash,
    transactions,
    transactionViolations,
    isOffline,
    shouldBuildOptimisticModifiedExpenseReportAction = true,
    distanceOriginalPolicy,
    currentTransactionViolations: currentTransactionViolationsParam,
    isTrackIntentUser,
    personalPolicyOutputCurrency,
    reportPolicyTags,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: {
    translate: LocaleContextProps['translate'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    rateID: string;
    created?: string;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    updatedTaxAmount?: number;
    updatedTaxCode?: string;
    updatedTaxValue?: string;
    delegateAccountID: number | undefined;
    hash?: number;
    transactions?: OnyxCollection<OnyxTypes.Transaction>;
    transactionViolations?: OnyxCollection<OnyxTypes.TransactionViolations>;
    isOffline?: boolean;
    shouldBuildOptimisticModifiedExpenseReportAction?: boolean;
    distanceOriginalPolicy?: OnyxEntry<OnyxTypes.Policy>;
    currentTransactionViolations?: OnyxEntry<OnyxTypes.TransactionViolations>;
    isTrackIntentUser: boolean | undefined;
    personalPolicyOutputCurrency: string | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    /** RNVP of `parentReport` */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
}) {
    const transactionChanges: TransactionChanges = {
        customUnitRateID: rateID,
        ...(created ? {created} : {}),
        ...(typeof updatedTaxAmount === 'number' ? {taxAmount: updatedTaxAmount} : {}),
        ...(updatedTaxCode ? {taxCode: updatedTaxCode} : {}),
        ...(updatedTaxValue ? {taxValue: updatedTaxValue} : {}),
    };

    if (transaction?.transactionID) {
        const existingDistanceUnit = transaction?.comment?.customUnit?.distanceUnit;
        const newDistanceUnit = DistanceRequestUtils.getRateByCustomUnitRateID({
            customUnitRateID: rateID,
            policy,
        })?.unit;

        // If the distanceUnit is set and the rate is changed to one that has a different unit, mark the merchant as modified to make the distance field pending
        if (existingDistanceUnit && newDistanceUnit && newDistanceUnit !== existingDistanceUnit) {
            transactionChanges.merchant = getMerchant(transaction);
        }
    }

    let data: UpdateMoneyRequestData<UpdateMoneyRequestDataKeys>;

    const currentTransactionViolations =
        currentTransactionViolationsParam ?? (transaction?.transactionID ? transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] : undefined);

    if (isTrackExpenseReport(transactionThreadReport) && isSelfDM(parentReport)) {
        data = getUpdateTrackExpenseParams({
            translate,
            transactionID: transaction?.transactionID,
            transaction,
            transactionThread: transactionThreadReport,
            transactionThreadParentReport: parentReport,
            transactionChanges,
            policy,
            delegateAccountID,
            currencyContext: {personalPolicyOutputCurrency, getCurrencyDecimals, getCurrencySymbol},
            rules,
            hash,
            shouldBuildOptimisticModifiedExpenseReportAction,
            distanceOriginalPolicy,
            currentTransactionViolations,
        });
    } else {
        data = getUpdateMoneyRequestParams({
            translate,
            isVendorMatchingBetaEnabled,
            transactionID: transaction?.transactionID,
            transaction,
            transactionThreadReport,
            iouReport: parentReport,
            iouReportTransactions,
            iouReportOwnerLogin,
            transactionChanges,
            policy,
            policyTagList,
            reportPolicyTags,
            policyCategories,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            isOffline,
            hash,
            delegateAccountID,
            shouldBuildOptimisticModifiedExpenseReportAction,
            distanceOriginalPolicy,
            violations: currentTransactionViolations,
            isTrackIntentUser,
            personalPolicyOutputCurrency,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            iouReportNameValuePairs: parentReportNameValuePairs,
        });
        if (created && transaction?.transactionID && transactions && transactionViolations) {
            removeTransactionFromDuplicateTransactionViolation(data.onyxData, transaction.transactionID, transactions, transactionViolations);
        }
    }
    const {params, onyxData} = data;
    // `taxAmount`, `taxCode`, and optionally `created` only need to be updated in the optimistic data, so we need to remove them from the params
    const {taxAmount, taxCode, created: createdParam, ...paramsWithoutOptimisticOnlyData} = params;
    const paramsForAPI = createdParam ? {...paramsWithoutOptimisticOnlyData, created: createdParam} : paramsWithoutOptimisticOnlyData;
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE, paramsForAPI, onyxData);
}

type UpdateMoneyRequestAmountAndCurrencyParams = {
    translate: LocaleContextProps['translate'];
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    currency: string;
    amount: number;
    taxAmount: number;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    policyTagList?: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyCategories?: OnyxEntry<OnyxTypes.PolicyCategories>;
    taxCode: string;
    taxValue: string;
    allowNegative?: boolean;
    transactions: OnyxCollection<OnyxTypes.Transaction>;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    policyRecentlyUsedCurrencies: string[];
    hash?: number;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    /** RNVP of `parentReport`. When `undefined`, falls back to the module-level Onyx cache */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

/** Updates the amount and currency fields of an expense */
function updateMoneyRequestAmountAndCurrency({
    translate,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportTransactions,
    iouReportOwnerLogin,
    currency,
    amount,
    taxAmount,
    policy,
    policyTagList,
    policyCategories,
    taxCode,
    taxValue,
    allowNegative = false,
    transactions,
    transactionViolations,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    policyRecentlyUsedCurrencies,
    hash,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: UpdateMoneyRequestAmountAndCurrencyParams) {
    const transactionChanges = {
        amount,
        currency,
        taxCode,
        taxAmount,
        taxValue,
    };

    let data: UpdateMoneyRequestData<UpdateMoneyRequestDataKeys>;

    if (isTrackExpenseReport(transactionThreadReport) && isSelfDM(parentReport)) {
        data = getUpdateTrackExpenseParams({
            translate,
            transactionID,
            transaction,
            transactionThread: transactionThreadReport,
            transactionThreadParentReport: parentReport,
            transactionChanges,
            policy,
            delegateAccountID,
            currencyContext: {getCurrencyDecimals, getCurrencySymbol},
            rules,
            hash,
        });
    } else {
        data = getUpdateMoneyRequestParams({
            translate,
            isVendorMatchingBetaEnabled,
            transactionID,
            transaction,
            transactionThreadReport,
            iouReport: parentReport,
            iouReportTransactions,
            iouReportOwnerLogin,
            transactionChanges,
            policy,
            policyTagList,
            reportPolicyTags,
            policyCategories: policyCategories ?? null,
            allowNegative,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            policyRecentlyUsedCurrencies,
            hash,
            delegateAccountID,
            isTrackIntentUser,
            violations: transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`],
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            iouReportNameValuePairs: parentReportNameValuePairs,
        });
        removeTransactionFromDuplicateTransactionViolation(data.onyxData, transactionID, transactions, transactionViolations);
    }
    const {params, onyxData} = data;
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_AMOUNT_AND_CURRENCY, params, onyxData);
}

type GetUpdateMoneyRequestParamsType = {
    translate: LocaleContextProps['translate'];
    transactionID: string | undefined;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    transactionChanges: TransactionChanges;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTagList: OnyxTypes.OnyxInputOrEntry<OnyxTypes.PolicyTagLists>;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyRecentlyUsedTags?: OnyxEntry<RecentlyUsedTags>;
    policyCategories: OnyxTypes.OnyxInputOrEntry<OnyxTypes.PolicyCategories>;
    policyRecentlyUsedCategories?: OnyxEntry<OnyxTypes.RecentlyUsedCategories>;
    violations?: OnyxEntry<OnyxTypes.TransactionViolations>;
    hash?: number;
    allowNegative?: boolean;
    newTransactionReportID?: string | undefined;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions?: OnyxTypes.Transaction[];
    iouReportOwnerLogin: string | undefined;
    shouldBuildOptimisticModifiedExpenseReportAction?: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    policyRecentlyUsedCurrencies?: string[];
    isSplitTransaction?: boolean;
    /** The split remains on its report, so editing it must not change report membership or activity. */
    isEditingExistingSplit?: boolean;
    isSelfDMSplit?: boolean;
    // TODO: This will be required eventually. Ref: https://github.com/Expensify/App/issues/66407
    isOffline?: boolean;
    delegateAccountID: number | undefined;
    distanceOriginalPolicy?: OnyxEntry<OnyxTypes.Policy>;
    isTrackIntentUser: boolean | undefined;
    personalPolicyOutputCurrency?: string;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    policyVendors?: OnyxEntry<OnyxTypes.PolicyVendors>;
    /** RNVP of `iouReport`. Falls back to the module-level Onyx cache when omitted */
    iouReportNameValuePairs?: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

type UpdateMoneyRequestDataKeys =
    | typeof ONYXKEYS.COLLECTION.REPORT
    | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION
    | typeof ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES
    | typeof ONYXKEYS.RECENTLY_USED_CURRENCIES
    | typeof ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
    | typeof ONYXKEYS.NVP_RECENT_ATTENDEES
    | typeof ONYXKEYS.COLLECTION.SNAPSHOT
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT
    // Carried on failure only, to forget an edit the server rejected
    | typeof ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION;

/**
 * @param params.violations - pass all violations including those generated on the server. Otherwise, server violations will be lost in the local optimistic calculation.
 */
function getUpdateMoneyRequestParams(
    params: GetUpdateMoneyRequestParamsType,
): UpdateMoneyRequestData<UpdateMoneyRequestDataKeys> & {updatedMoneyRequestReport: ReturnType<typeof getUpdatedMoneyRequestReportData>['updatedMoneyRequestReport']} {
    const {
        translate,
        transactionID,
        transaction,
        transactionThreadReport,
        transactionChanges,
        policy,
        policyTagList,
        reportPolicyTags,
        policyRecentlyUsedTags,
        policyCategories,
        policyRecentlyUsedCategories,
        violations,
        hash,
        allowNegative,
        newTransactionReportID,
        iouReportTransactions,
        iouReport,
        iouReportOwnerLogin,
        shouldBuildOptimisticModifiedExpenseReportAction = true,
        currentUserAccountIDParam,
        currentUserEmailParam,
        isASAPSubmitBetaEnabled,
        policyRecentlyUsedCurrencies,
        isSplitTransaction,
        isEditingExistingSplit = false,
        isSelfDMSplit,
        isOffline,
        delegateAccountID,
        distanceOriginalPolicy,
        isTrackIntentUser,
        personalPolicyOutputCurrency,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        isVendorMatchingBetaEnabled,
        policyVendors: policyVendorsParam,
        iouReportNameValuePairs,
    } = params;
    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES
            | typeof ONYXKEYS.RECENTLY_USED_CURRENCIES
            | typeof ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.NVP_RECENT_ATTENDEES
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [];
    const successData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [];

    // Step 1: Detect whether the waypoint addresses actually changed.
    // The transaction being updated is passed in by the caller. The manual-distance submit path always sends
    // waypoints to keep the BE in sync, even when the user only edited the distance number, so we compare the
    // addresses to skip the optimistic side effects (pending field, route clearing, render-path swap to
    // interactive map) that would otherwise make the parent map briefly disappear on a pure distance edit.
    const hasWaypointAddressesChanged = 'waypoints' in transactionChanges && haveWaypointAddressesChanged(transaction?.comment?.waypoints, transactionChanges.waypoints);
    const shouldSuppressWaypointsAsPending = 'waypoints' in transactionChanges && !hasWaypointAddressesChanged;

    // Step 2: Set any "pending fields" (ones updated while the user was offline) to have error messages in the failureData
    const pendingFields: OnyxTypes.Transaction['pendingFields'] = Object.fromEntries(
        Object.keys(transactionChanges)
            .filter((key) => !(shouldSuppressWaypointsAsPending && key === 'waypoints'))
            .map((key) => [key, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE]),
    );
    // Flag `merchant` as pending on any edit that causes the BE to regenerate the receipt
    // (waypoints / distance / rate). It bridges the gap between API ack and the Pusher push that
    // delivers the new `receipt.source`, keeping `ReportActionItemImage` on `ConfirmedRoute` so the
    // stale receipt URL doesn't briefly render. It also drives the Distance row's offline-feedback
    // strikethrough for pure distance edits.
    const shouldFlagMerchantPending =
        'waypoints' in transactionChanges || 'distance' in transactionChanges || 'customUnitRateID' in transactionChanges || 'selectedRouteKey' in transactionChanges;
    if (shouldFlagMerchantPending) {
        pendingFields.merchant = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
    }

    // Odometer and pure manual receipts are uploaded, not regenerated, so their page count has to survive the edit.
    const shouldClearReceiptPageCount = shouldFlagMerchantPending && isMapBasedDistanceRequest(transaction);
    const clearedPendingFields = getClearedPendingFields(transactionChanges);
    // `getClearedPendingFields` only clears `merchant` for distance edits, so when we artificially
    // flag it for waypoint/rate edits we must also clear it here. Otherwise the flag persists past
    // API ack if the Pusher receipt push is missed/delayed (e.g. flaky subscription, incognito),
    // leaving the receipt frame stuck on `ConfirmedRoute` instead of switching to the new image.
    if (shouldFlagMerchantPending) {
        clearedPendingFields.merchant = null;
    }
    const errorFields = Object.fromEntries(Object.keys(pendingFields).map((key) => [key, getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage')]));

    const isTransactionOnHold = isOnHold(transaction);
    const isFromExpenseReport = isExpenseOrBillReport(iouReport) || isInvoiceReportReportUtils(iouReport);
    // Drop the waypoints from the changes fed to getUpdatedTransaction when they didn't actually change,
    // so we skip the waypoints branch that flips isLoading and clobbers amount/merchant before being
    // re-overridden by the distance branch.
    const transactionChangesForOptimisticMerge: TransactionChanges = shouldSuppressWaypointsAsPending
        ? Object.fromEntries(Object.entries(transactionChanges).filter(([key]) => key !== 'waypoints'))
        : transactionChanges;
    const updatedTransaction: OnyxEntry<OnyxTypes.Transaction> = transaction
        ? getUpdatedTransaction({
              translate,
              transaction,
              transactionChanges: transactionChangesForOptimisticMerge,
              isFromExpenseReport,
              isSplitTransaction,
              policy,
              personalPolicyOutputCurrency,
              getCurrencySymbol,
              getCurrencyDecimals,
              rules,
              isEditedByOwner: isCurrentUserSubmitter(iouReport, currentUserAccountIDParam),
          })
        : undefined;

    const transactionDetails = getTransactionDetails(updatedTransaction, undefined, allowNegative);

    // Skip serialization when waypoints are already a serialized string, otherwise stringifyWaypointsForAPI would turn each character into its own empty waypoint.
    if (transactionDetails?.waypoints && typeof transactionDetails.waypoints !== 'string') {
        transactionDetails.waypoints = stringifyWaypointsForAPI(transactionDetails.waypoints);
    }

    const dataToIncludeInParams: Partial<TransactionDetails> = Object.fromEntries(Object.entries(transactionDetails ?? {}).filter(([key]) => key in transactionChanges));

    // Preserve the caller's full-precision distance so the server doesn't fire `increasedDistance`
    // when the rounded display value drifts above the exact route distance.
    if ('distance' in transactionChanges && typeof transactionChanges.distance === 'number') {
        dataToIncludeInParams.distance = transactionChanges.distance;
    }

    const apiParams: UpdateMoneyRequestParams = {
        ...dataToIncludeInParams,
        reportID: iouReport?.reportID,
        transactionID,
    };

    const hasPendingWaypoints = 'waypoints' in transactionChanges;
    const hasModifiedDistanceRate = 'customUnitRateID' in transactionChanges;
    const hasModifiedCreated = 'created' in transactionChanges;
    const hasModifiedAmount = 'amount' in transactionChanges;
    const hasModifiedMerchant = 'merchant' in transactionChanges;
    // For split transactions, the merchant and amount are already computed in transactionChanges,
    // so we can build a valid optimistic MODIFIED_EXPENSE even when waypoints are pending.

    // For selfDM splits, optimistically update the underlying transaction so that MoneyRequestView shows the new amount immediately.
    if (isSelfDMSplit && isSplitTransaction && transaction && updatedTransaction && transactionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                amount: updatedTransaction.amount,
                modifiedAmount: updatedTransaction.modifiedAmount,
                currency: updatedTransaction.currency,
                modifiedCurrency: updatedTransaction.modifiedCurrency,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                amount: transaction.amount,
                modifiedAmount: transaction.modifiedAmount,
                currency: transaction.currency,
                modifiedCurrency: transaction.modifiedCurrency,
            },
        });
    }
    const hasSplitDistanceMessageFields = !!isSplitTransaction && hasModifiedMerchant && hasModifiedAmount;
    // When distance is provided alongside waypoints (route was already calculated), we have valid
    // merchant/amount data to build the optimistic report action instead of waiting for the server.
    const hasDistanceWithWaypoints = hasPendingWaypoints && 'distance' in transactionChanges;
    if (transaction && updatedTransaction && (hasPendingWaypoints || hasModifiedDistanceRate)) {
        // Delete the draft transaction when editing waypoints when the server responds successfully and there are no errors
        successData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`,
            value: null,
        });

        // Revert the transaction's amount to the original value on failure.
        // The IOU Report will be fully reverted in the failureData further below.
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                amount: transaction.amount,
                modifiedAmount: transaction.modifiedAmount,
                modifiedMerchant: transaction.modifiedMerchant,
                modifiedCurrency: transaction.modifiedCurrency,
                reportID: transaction.reportID,
            },
        });
    }

    // Step 3: Build the modified expense report actions
    // We don't create a modified report action if:
    // - we're updating the waypoints (unless it's a split transaction with computed merchant + amount)
    // - we're updating the distance rate while the waypoints are still pending AND the distance isn't known locally
    // - we're merging two expenses (server does not create MODIFIED_EXPENSE in this flow)
    // In these cases, there isn't a valid optimistic mileage data we can use,
    // and the report action is created on the server with the distance-related response from the MapBox API.
    // For split transactions, the merchant and amount are already available in transactionChanges,
    // so we can build the optimistic report action even when waypoints are pending.
    const updatedReportAction = shouldBuildOptimisticModifiedExpenseReportAction
        ? buildOptimisticModifiedExpenseReportAction(
              transactionThreadReport,
              transaction,
              transactionChanges,
              isFromExpenseReport,
              policy,
              delegateAccountID,
              updatedTransaction,
              allowNegative,
          )
        : null;
    if (
        (!hasPendingWaypoints || hasSplitDistanceMessageFields || hasDistanceWithWaypoints) &&
        !(hasModifiedDistanceRate && isFetchingWaypointsFromServer(transaction) && !hasLocallyKnownDistance(transaction)) &&
        updatedReportAction
    ) {
        apiParams.reportActionID = updatedReportAction.reportActionID;

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [updatedReportAction.reportActionID]: updatedReportAction as OnyxTypes.ReportAction,
            },
        });
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
            value: {
                lastReadTime: updatedReportAction.created,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
            value: {
                lastReadTime: transactionThreadReport?.lastReadTime,
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [updatedReportAction.reportActionID]: {pendingAction: null},
            },
        });

        // Don't push error to failureData when updating distance requests
        // The error will be handled by API response for distance requests
        const isDistanceTransaction = transaction && isDistanceRequestTransactionUtils(transaction);

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [updatedReportAction.reportActionID]: isDistanceTransaction
                    ? null
                    : {
                          ...(updatedReportAction as OnyxTypes.ReportAction),
                          errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage'),
                      },
            },
        });
    }

    // Step 4: Compute the IOU total and update the report preview message (and report header) so LHN amount owed is correct.
    // If the diff is indeterminate we cannot calculate the new iou report total from front-end due to currency differences.
    const {updatedMoneyRequestReport: calculatedMoneyRequestReport, isTotalIndeterminate} = getUpdatedMoneyRequestReportData(
        iouReport,
        updatedTransaction,
        transaction,
        isTransactionOnHold,
        policy,
        getCurrencyDecimals,
        updatedReportAction?.actorAccountID,
        transactionChanges,
        undefined, // additionalTransactionsForFormula
        iouReportNameValuePairs,
    );

    const updatedMoneyRequestReport = calculatedMoneyRequestReport && {
        ...calculatedMoneyRequestReport,
        ...(isTotalIndeterminate && {pendingFields: {...calculatedMoneyRequestReport.pendingFields, total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}),
    };
    const optimisticReportUpdate = {...updatedMoneyRequestReport};
    if (isEditingExistingSplit) {
        delete optimisticReportUpdate.transactionCount;
        delete optimisticReportUpdate.lastReadTime;
        delete optimisticReportUpdate.lastVisibleActionCreated;
    }

    optimisticData.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: optimisticReportUpdate,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.parentReportID}`,
            value: getOutstandingChildRequest(updatedMoneyRequestReport),
        },
    );
    if (!isEditingExistingSplit && updatedReportAction && isOneTransactionThread(transactionThreadReport ?? undefined, iouReport ?? undefined, undefined, isOffline)) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: {
                lastReadTime: updatedReportAction.created,
            },
        });
    }
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
        value: {pendingAction: null, ...(isTotalIndeterminate && {pendingFields: {total: iouReport?.pendingFields?.total ?? null}})},
    });

    const optimisticTransaction = {
        ...updatedTransaction,
        // Clear the stale page count until the regenerated receipt arrives.
        ...(shouldClearReceiptPageCount && updatedTransaction?.receipt ? {receipt: {...updatedTransaction.receipt, pageCount: null}} : {}),
        reportID: newTransactionReportID ?? updatedTransaction?.reportID,
    };

    // Optimistically modify the transaction and the transaction thread
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            ...optimisticTransaction,
            pendingFields,
            errorFields: null,
        },
    });

    if (updatedReportAction && transactionThreadReport?.reportID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}`,
            value: {
                lastActorAccountID: updatedReportAction.actorAccountID,
            },
        });
    }

    if (isScanning(transaction) && ('amount' in transactionChanges || 'currency' in transactionChanges)) {
        if (transactionThreadReport?.parentReportActionID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                value: {
                    [transactionThreadReport?.parentReportActionID]: {
                        originalMessage: {
                            whisperedTo: [],
                        },
                    },
                },
            });
        }

        if (iouReport?.parentReportActionID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.parentReportID}`,
                value: {
                    [iouReport.parentReportActionID]: {
                        originalMessage: {
                            whisperedTo: [],
                        },
                    },
                },
            });
        }
    }

    // Update recently used categories if the category is changed
    const hasModifiedCategory = 'category' in transactionChanges;
    if (hasModifiedCategory) {
        const optimisticPolicyRecentlyUsedCategories = mergePolicyRecentlyUsedCategories(transactionChanges.category, policyRecentlyUsedCategories);
        if (optimisticPolicyRecentlyUsedCategories.length) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES}${iouReport?.policyID}`,
                value: optimisticPolicyRecentlyUsedCategories,
            });
        }
    }

    // Update recently used currencies if the currency is changed
    if ('currency' in transactionChanges) {
        const optimisticRecentlyUsedCurrencies = mergePolicyRecentlyUsedCurrencies(transactionChanges.currency, policyRecentlyUsedCurrencies);
        if (optimisticRecentlyUsedCurrencies.length) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.RECENTLY_USED_CURRENCIES,
                value: optimisticRecentlyUsedCurrencies,
            });
        }
    }

    // Update recently used categories if the tag is changed
    const hasModifiedTag = 'tag' in transactionChanges;
    if (hasModifiedTag) {
        const optimisticPolicyRecentlyUsedTags = buildOptimisticPolicyRecentlyUsedTags({
            policyTags: reportPolicyTags ?? {},
            policyRecentlyUsedTags,
            transactionTags: transactionChanges.tag,
        });
        if (!isEmptyObject(optimisticPolicyRecentlyUsedTags)) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${iouReport?.policyID}`,
                value: optimisticPolicyRecentlyUsedTags,
            });
        }
    }

    if ('attendees' in transactionChanges) {
        // Update violation limit, if we modify attendees. The given limit value is for a single attendee, if we have multiple attendees we should multiply limit by attendee count
        const overLimitViolation = violations?.find((violation) => violation.name === 'overLimit');
        if (overLimitViolation) {
            const limitForSingleAttendee = overLimitViolation.data?.amount ?? 0;
            if (limitForSingleAttendee * (transactionChanges?.attendees?.length ?? 1) > Math.abs(getAmount(transaction))) {
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                    value: violations?.filter((violation) => violation.name !== 'overLimit') ?? [],
                });
            }
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_RECENT_ATTENDEES,
            value: lodashUnionBy(
                transactionChanges.attendees?.map(({avatarUrl, displayName, email}) => ({avatarUrl, displayName, ...(email ? {email} : {})})) ?? [],
                getRecentAttendees(),
                (attendee) => attendee.email || attendee.displayName,
            ).slice(0, CONST.IOU.MAX_RECENT_ATTENDEES),
        });
    }

    if (Array.isArray(apiParams?.attendees)) {
        // The API requires the email key even for external guests who have no email.
        apiParams.attendees = JSON.stringify(apiParams.attendees.map((attendee) => ({...attendee, email: attendee.email ?? ''})));
    }

    // Clear out the error fields and loading states on success. Keep `routes`: the BE never returns it,
    // so it's the only source `ConfirmedRoute`/the preview can draw the map from while the receipt
    // regenerates after a rate/distance edit (GH #90057); a waypoint edit clears + re-fetches it anyway.
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            pendingFields: clearedPendingFields,
            isLoading: false,
            errorFields: null,
        },
    });

    // Clear out loading states, pending fields, and add the error fields
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            ...getEditRevertValues(transaction, optimisticTransaction),
            pendingFields: clearedPendingFields,
            isLoading: false,
            errorFields,
        },
    });

    if (iouReport) {
        // Split edits must not roll back unrelated report updates received while the request was pending.
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                ...(isSplitTransaction
                    ? {
                          total: iouReport.total ?? null,
                          unheldTotal: iouReport.unheldTotal ?? null,
                          nonReimbursableTotal: iouReport.nonReimbursableTotal ?? null,
                          unheldNonReimbursableTotal: iouReport.unheldNonReimbursableTotal ?? null,
                          reimbursableTotal: iouReport.reimbursableTotal ?? null,
                          unheldReimbursableTotal: iouReport.unheldReimbursableTotal ?? null,
                          ownerAccountID: iouReport.ownerAccountID ?? null,
                          managerID: iouReport.managerID ?? null,
                          reportName: iouReport.reportName ?? null,
                          ...(!isEditingExistingSplit && {lastReadTime: iouReport.lastReadTime ?? null}),
                      }
                    : iouReport),
                ...(isTotalIndeterminate && {pendingFields: {total: iouReport.pendingFields?.total ?? null}}),
            },
        });
    }

    const hasModifiedCurrency = 'currency' in transactionChanges;
    const hasModifiedComment = 'comment' in transactionChanges;
    const hasModifiedReimbursable = 'reimbursable' in transactionChanges;
    const hasModifiedTaxCode = 'taxCode' in transactionChanges;
    const hasModifiedDate = 'date' in transactionChanges;
    const hasModifiedDistance = 'distance' in transactionChanges;
    const hasModifiedAttendees = 'attendees' in transactionChanges;
    const hasModifiedSelectedRouteKey = 'selectedRouteKey' in transactionChanges;

    const isInvoice = isInvoiceReportReportUtils(iouReport);
    if (
        transactionID &&
        policy &&
        isGroupPolicy(policy) &&
        !isInvoice &&
        updatedTransaction &&
        (hasPendingWaypoints ||
            hasModifiedTag ||
            hasModifiedCategory ||
            hasModifiedComment ||
            hasModifiedMerchant ||
            hasModifiedDistanceRate ||
            hasModifiedDistance ||
            hasModifiedSelectedRouteKey ||
            hasModifiedDate ||
            hasModifiedCurrency ||
            hasModifiedAmount ||
            hasModifiedCreated ||
            hasModifiedReimbursable ||
            hasModifiedTaxCode ||
            hasModifiedAttendees)
    ) {
        const currentTransactionViolations = violations ?? [];
        // If the amount, currency or date have been modified, we remove the duplicate violations since they would be out of date as the transaction has changed
        let optimisticViolations =
            hasModifiedAmount || hasModifiedDate || hasModifiedCurrency
                ? currentTransactionViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION)
                : currentTransactionViolations;
        optimisticViolations =
            hasModifiedCategory && transactionChanges.category === ''
                ? optimisticViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY)
                : optimisticViolations;
        if (hasModifiedDistanceRate) {
            optimisticViolations = optimisticViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE);
        }
        // Clearing the tag can't be "out of policy"; strip it here since the recompute skips tag logic when tags
        // aren't required and the tag is now empty, which would otherwise leave the stale violation offline.
        optimisticViolations =
            hasModifiedTag && transactionChanges.tag === '' ? optimisticViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.TAG_OUT_OF_POLICY) : optimisticViolations;
        if (hasPendingWaypoints) {
            optimisticViolations = optimisticViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.NO_ROUTE);
        }
        if (hasModifiedDistanceRate || hasModifiedDistance || hasModifiedSelectedRouteKey || hasPendingWaypoints) {
            // Clear stale distance-related violations while the server reprocesses.
            // The server will re-evaluate and re-add any that legitimately apply.
            optimisticViolations = optimisticViolations.filter(
                (violation) =>
                    !(violation.name === CONST.VIOLATIONS.MODIFIED_AMOUNT && violation.data?.type === CONST.MODIFIED_AMOUNT_VIOLATION_DATA.DISTANCE) &&
                    violation.name !== CONST.VIOLATIONS.INCREASED_DISTANCE,
            );
        }

        const violationsOnyxData = ViolationsUtils.getViolationsOnyxData({
            updatedTransaction,
            transactionViolations: optimisticViolations,
            policy,
            policyTagList: policyTagList ?? {},
            policyCategories: policyCategories ?? {},
            hasDependentTags: hasDependentTags(policy, policyTagList ?? {}),
            isInvoiceTransaction: isInvoice,
            isSelfDM: isSelfDM(iouReport),
            iouReport,
            ownerLogin: iouReportOwnerLogin,
            isFromExpenseReport,
            distanceOriginalPolicy,
            isVendorMatchingBetaEnabled,
            policyVendors: policyVendorsParam,
        });
        optimisticData.push(violationsOnyxData);
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: currentTransactionViolations,
        });

        if (hash) {
            const snapshotUpdates = getSearchSnapshotUpdates({
                hash,
                transactionID,
                updatedTransaction,
                pendingFields,
                clearedPendingFields,
                transaction,
                optimisticViolations: Array.isArray(violationsOnyxData.value) ? violationsOnyxData.value : [],
                currentTransactionViolations,
            });

            optimisticData.push(...snapshotUpdates.optimisticData);
            successData.push(...snapshotUpdates.successData);
            failureData.push(...snapshotUpdates.failureData);
        }

        // A submitted report's next step only depends on its reimbursable spend when the policy has Optional approvals, which have no approvers.
        // Otherwise it keeps waiting on the same approver, so we don't rebuild it.
        if (
            violationsOnyxData &&
            ((iouReport?.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN) === CONST.REPORT.STATUS_NUM.OPEN ||
                (hasModifiedReimbursable && iouReport?.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED && policy.approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL))
        ) {
            const moneyRequestReport = updatedMoneyRequestReport ?? iouReport ?? undefined;
            // Callers that don't pass iouReportTransactions yet fall back to the deprecated global until they are migrated.
            const reportTransactions = [
                ...(iouReportTransactions ?? getReportTransactions(moneyRequestReport?.reportID)).filter((reportTransaction) => reportTransaction.transactionID !== transactionID),
                updatedTransaction,
            ];
            const shouldFixViolations = hasSubmissionBlockingViolationInReport(
                reportTransactions,
                // TODO: https://github.com/Expensify/App/issues/66512
                // eslint-disable-next-line @typescript-eslint/no-deprecated
                getAllTransactionViolations(),
                transactionID,
                Array.isArray(violationsOnyxData.value) ? violationsOnyxData.value : null,
            );
            // TODO: https://github.com/Expensify/App/issues/66512
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            const hasViolations = hasViolationsReportUtils(moneyRequestReport?.reportID, getAllTransactionViolations(), currentUserAccountIDParam, currentUserEmailParam);
            const optimisticNextStep = buildOptimisticNextStep({
                report: moneyRequestReport,
                predictedNextStatus: moneyRequestReport?.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN,
                shouldFixViolations,
                currentUserAccountIDParam,
                currentUserEmailParam,
                hasViolations,
                isASAPSubmitBetaEnabled,
                policy,
                isTrackIntentUser,
                rules,
                personalDetailsByLogins: undefined,
            });
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReport?.reportID}`,
                value: {
                    nextStep: optimisticNextStep,
                    pendingFields: {
                        nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReport?.reportID}`,
                value: {
                    nextStep: moneyRequestReport?.nextStep ?? null,
                    pendingFields: {
                        nextStep: null,
                    },
                },
            });
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReport?.reportID}`,
                value: {
                    pendingFields: {
                        nextStep: null,
                    },
                },
            });
        }
    }

    // Reset the transaction thread to its original state
    if (transactionThreadReport?.reportID) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}`,
            value: transactionThreadReport,
        });
    }

    return {
        params: apiParams,
        onyxData: {optimisticData, successData, failureData},
        updatedMoneyRequestReport,
    };
}

/**
 * @param transactionID
 * @param transactionThreadReportID
 * @param transactionChanges
 * @param [transactionChanges.created] Present when updated the date field
 * @param policy  May be undefined, an empty object, or an object matching the Policy type (src/types/onyx/Policy.ts)
 * @param [shouldBuildOptimisticModifiedExpenseReportAction=true] When true, build an optimistic MODIFIED_EXPENSE report action.
 */
type TrackExpenseCurrencyContext = {
    personalPolicyOutputCurrency?: string;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
};

type GetUpdateTrackExpenseParamsType = {
    translate: LocaleContextProps['translate'];
    transactionID: string | undefined;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    transactionThread: OnyxEntry<OnyxTypes.Report>;
    transactionThreadParentReport: OnyxEntry<OnyxTypes.Report>;
    transactionChanges: TransactionChanges;
    policy: OnyxEntry<OnyxTypes.Policy>;
    delegateAccountID: number | undefined;
    currencyContext: TrackExpenseCurrencyContext;
    rules: OnyxCollection<OnyxTypes.Rule>;
    hash?: number;
    shouldBuildOptimisticModifiedExpenseReportAction?: boolean;
    distanceOriginalPolicy?: OnyxEntry<OnyxTypes.Policy>;
    currentTransactionViolations?: OnyxEntry<OnyxTypes.TransactionViolations>;
};

function getUpdateTrackExpenseParams(
    params: GetUpdateTrackExpenseParamsType,
): UpdateMoneyRequestData<
    | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION
    | typeof ONYXKEYS.COLLECTION.REPORT
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT
    | typeof ONYXKEYS.COLLECTION.SNAPSHOT
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
> {
    const {
        transactionID,
        transaction,
        transactionThread,
        transactionThreadParentReport: chatReport,
        translate,
        transactionChanges,
        policy,
        delegateAccountID,
        currencyContext,
        rules,
        hash,
        shouldBuildOptimisticModifiedExpenseReportAction = true,
        distanceOriginalPolicy,
        currentTransactionViolations,
    } = params;
    const {personalPolicyOutputCurrency, getCurrencySymbol, getCurrencyDecimals} = currencyContext;
    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [];
    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.SNAPSHOT>
    > = [];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [];

    // Step 1: Set any "pending fields" (ones updated while the user was offline) to have error messages in the failureData
    const pendingFields = Object.fromEntries(Object.keys(transactionChanges).map((key) => [key, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE]));
    const clearedPendingFields = getClearedPendingFields(transactionChanges);
    const errorFields = Object.fromEntries(Object.keys(pendingFields).map((key) => [key, getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage')]));

    // Step 2: Get all the collections being updated
    const policyForTransaction = distanceOriginalPolicy ?? policy;
    const updatedTransaction = transaction
        ? getUpdatedTransaction({
              translate,
              transaction,
              transactionChanges,
              isFromExpenseReport: false,
              policy: policyForTransaction,
              personalPolicyOutputCurrency,
              getCurrencySymbol,
              getCurrencyDecimals,
              rules,
          })
        : null;
    const transactionDetails = getTransactionDetails(updatedTransaction);

    // Leave waypoints that are already a serialized string as they are, because stringifyWaypointsForAPI would turn each character into its own empty waypoint.
    if (transactionDetails?.waypoints && typeof transactionDetails.waypoints !== 'string') {
        transactionDetails.waypoints = stringifyWaypointsForAPI(transactionDetails.waypoints);
    }

    const dataToIncludeInParams: Partial<TransactionDetails> = Object.fromEntries(Object.entries(transactionDetails ?? {}).filter(([key]) => key in transactionChanges));

    // Preserve full-precision distance to avoid `increasedDistance` drift; mirrors `getUpdateMoneyRequestParams`.
    if ('distance' in transactionChanges && typeof transactionChanges.distance === 'number') {
        dataToIncludeInParams.distance = transactionChanges.distance;
    }

    // Same page count clear as `getUpdateMoneyRequestParams`.
    const shouldClearReceiptPageCount =
        ('waypoints' in transactionChanges || 'distance' in transactionChanges || 'customUnitRateID' in transactionChanges || 'selectedRouteKey' in transactionChanges) &&
        isMapBasedDistanceRequest(transaction);

    const apiParams: UpdateMoneyRequestParams = {
        ...dataToIncludeInParams,
        reportID: chatReport?.reportID,
        transactionID,
        policyID: policyForTransaction?.id,
    };

    const hasPendingWaypoints = 'waypoints' in transactionChanges;
    const hasModifiedDistanceRate = 'customUnitRateID' in transactionChanges;
    const hasModifiedCreated = 'created' in transactionChanges;
    const hasModifiedDate = 'date' in transactionChanges;

    let syncedOptimisticViolations: OnyxTypes.TransactionViolations | undefined;
    let currentTransactionViolationsForFailure: OnyxTypes.TransactionViolations | undefined;

    if (
        transactionID &&
        policyForTransaction &&
        updatedTransaction &&
        isDistanceRequestTransactionUtils(updatedTransaction) &&
        (hasModifiedDistanceRate || hasModifiedCreated || hasModifiedDate)
    ) {
        const transactionViolationsList = currentTransactionViolations ?? [];
        const optimisticViolations = hasModifiedDistanceRate
            ? transactionViolationsList.filter((violation) => violation.name !== CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE)
            : transactionViolationsList;

        syncedOptimisticViolations = syncCustomUnitRateOutOfDateRangeViolation(optimisticViolations, updatedTransaction, policyForTransaction);
        currentTransactionViolationsForFailure = transactionViolationsList;
    }

    if (transaction && updatedTransaction && hasPendingWaypoints) {
        // Delete the draft transaction when editing waypoints when the server responds successfully and there are no errors
        successData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`,
            value: null,
        });

        // Revert the transaction's amount to the original value on failure.
        // The IOU Report will be fully reverted in the failureData further below.
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                amount: transaction.amount,
                modifiedAmount: transaction.modifiedAmount,
                modifiedMerchant: transaction.modifiedMerchant,
            },
        });
    }

    // Step 3: Build the modified expense report actions
    // We don't create a modified report action if:
    // - we're updating the waypoints
    // - we're updating the distance rate while the waypoints are still pending AND the distance isn't known locally
    // - we're merging two expenses (server does not create MODIFIED_EXPENSE in this flow)
    // In these cases, there isn't a valid optimistic mileage data we can use,
    // and the report action is created on the server with the distance-related response from the MapBox API
    const allowNegative = shouldEnableNegative(transactionThread ?? undefined);
    const updatedReportAction = shouldBuildOptimisticModifiedExpenseReportAction
        ? buildOptimisticModifiedExpenseReportAction(transactionThread, transaction, transactionChanges, false, policy, delegateAccountID, updatedTransaction, allowNegative)
        : null;
    if (!hasPendingWaypoints && !(hasModifiedDistanceRate && isFetchingWaypointsFromServer(transaction) && !hasLocallyKnownDistance(transaction)) && updatedReportAction) {
        apiParams.reportActionID = updatedReportAction.reportActionID;

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread?.reportID}`,
            value: {
                [updatedReportAction.reportActionID]: updatedReportAction as OnyxTypes.ReportAction,
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread?.reportID}`,
            value: {
                [updatedReportAction.reportActionID]: {pendingAction: null},
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread?.reportID}`,
            value: {
                [updatedReportAction.reportActionID]: {
                    ...(updatedReportAction as OnyxTypes.ReportAction),
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage'),
                },
            },
        });
    }

    const optimisticTransaction = {
        ...updatedTransaction,
        ...(shouldClearReceiptPageCount && updatedTransaction?.receipt ? {receipt: {...updatedTransaction.receipt, pageCount: null}} : {}),
    };

    // Step 4: Update the report preview message (and report header) so LHN amount tracked is correct.
    // Optimistically modify the transaction and the transaction thread
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            ...optimisticTransaction,
            pendingFields,
            errorFields: null,
        },
    });

    if (updatedTransaction) {
        const snapshotUpdates = getSearchSnapshotUpdates({
            hash,
            transactionID,
            updatedTransaction,
            pendingFields,
            clearedPendingFields,
            transaction,
            optimisticViolations: syncedOptimisticViolations,
            currentTransactionViolations: currentTransactionViolationsForFailure,
        });

        optimisticData.push(...snapshotUpdates.optimisticData);
        successData.push(...snapshotUpdates.successData);
        failureData.push(...snapshotUpdates.failureData);
    }

    if (updatedReportAction && transactionThread?.reportID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`,
            value: {
                lastActorAccountID: updatedReportAction.actorAccountID,
            },
        });
    }

    if (isScanning(transaction) && transactionThread?.parentReportActionID && ('amount' in transactionChanges || 'currency' in transactionChanges)) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {[transactionThread.parentReportActionID]: {originalMessage: {whisperedTo: []}}},
        });
    }

    // Clear out the error fields and loading states on success. Keep `routes` (see `getUpdateMoneyRequestParams`) — GH #90057.
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            pendingFields: clearedPendingFields,
            isLoading: false,
            errorFields: null,
        },
    });

    // Clear out loading states, pending fields, and add the error fields
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            ...getEditRevertValues(transaction, optimisticTransaction),
            pendingFields: clearedPendingFields,
            isLoading: false,
            errorFields,
        },
    });

    if (transactionThread?.reportID) {
        // Reset the transaction thread to its original state
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`,
            value: transactionThread,
        });
    }

    if (syncedOptimisticViolations !== undefined && transactionID && currentTransactionViolationsForFailure !== undefined) {
        const violationsOnyxData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS> = {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: syncedOptimisticViolations,
        };
        optimisticData.push(violationsOnyxData);
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: currentTransactionViolationsForFailure,
        });
    }

    return {
        params: apiParams,
        onyxData: {optimisticData, successData, failureData},
    };
}

export {
    getUpdateMoneyRequestParams,
    getUpdateTrackExpenseParams,
    updateMoneyRequestDate,
    updateMoneyRequestBillable,
    updateMoneyRequestReimbursable,
    updateMoneyRequestMerchant,
    updateMoneyRequestAttendees,
    updateMoneyRequestVendor,
    updateMoneyRequestTag,
    updateMoneyRequestTaxAmount,
    updateMoneyRequestTaxRate,
    updateMoneyRequestDistance,
    updateMoneyRequestCategory,
    updateMoneyRequestDescription,
    updateMoneyRequestDistanceRate,
    updateMoneyRequestAmountAndCurrency,
};
export type {UpdateMoneyRequestData, UpdateMoneyRequestDataKeys};
