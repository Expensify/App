import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider';
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {IOURequestType} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {MergeTransaction, Policy, Report, ReportAction, SearchResults, Transaction} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {TransactionCustomUnit} from '@src/types/onyx/Transaction';

import type {NullishDeep, OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {TupleToUnion} from 'type-fest';

import {SafeString} from 'expensify-common';
import {deepEqual} from 'fast-equals';

import type {TransactionDetails} from './ReportUtils';

import {getDecodedLeafCategoryName} from './CategoryUtils';
import {convertToBackendAmount} from './CurrencyUtils';
import DistanceRequestUtils from './DistanceRequestUtils';
import {getAllNonDeletedTransactions} from './MoneyRequestReportUtils';
import Parser from './Parser';
import {getCommaSeparatedTagNameWithSanitizedColons} from './PolicyUtils';
import {constructReceiptSourceFromFilename} from './ReceiptUtils';
import {getIOUActionForReportID, getIOUActionForTransactionID, getOriginalMessage, isActionOfType, isDeletedAction} from './ReportActionsUtils';
import {getReportName} from './ReportNameUtils';
import {findSelfDMReportID, getReportOrDraftReport, getTransactionDetails, isIOUReport} from './ReportUtils';
import StringUtils from './StringUtils';
import {
    calculateTaxAmount,
    getAmount,
    getAttendeesListDisplayString,
    getCurrency,
    getReimbursable,
    getTaxName,
    getWaypoints,
    hasValidModifiedAmount,
    isDistanceRequest,
    isExpenseSplit,
    isFetchingWaypointsFromServer,
    isFromCreditCardImport,
    isMerchantMissing,
    isOdometerDistanceRequest,
    isPerDiemRequest,
    isScanning,
    isTimeRequest,
    isTransactionPendingDelete,
} from './TransactionUtils';

// Define the specific merge fields we want to handle
const MERGE_FIELDS = ['amount', 'merchant', 'created', 'category', 'tag', 'description', 'taxValue', 'reimbursable', 'billable', 'attendees', 'reportID'] as const;
const COMMUTER_EXCLUSION_CUSTOM_UNIT_KEYS = ['commuterExclusion', 'reimbursableDistance', 'commuterExclusionType', 'commuterExclusionMethod'] as const;
/** The custom unit's commuter exclusion fields, where null clears the stored value through Onyx.merge */
type CommuterExclusionCustomUnitUpdate = {[Key in TupleToUnion<typeof COMMUTER_EXCLUSION_CUSTOM_UNIT_KEYS>]?: TransactionCustomUnit[Key] | null};
// Some fields are dependant on others. We need to automatically derive the correct field values depending on user selection.
const DERIVED_MERGE_FIELDS = [...MERGE_FIELDS, 'taxCode', 'taxAmount'] as const;
type MergeFieldKey = TupleToUnion<typeof MERGE_FIELDS>;
type DerivedMergeFieldKey = TupleToUnion<typeof DERIVED_MERGE_FIELDS>;
type MergeFieldOption = {
    transaction: Transaction;
    transactionDetails: TransactionDetails;
    displayValue: string;
    isSelected: boolean;
};

type MergeFieldData = {
    field: MergeFieldKey;
    label: string;
    options: MergeFieldOption[];
};

/** Type for merge transaction values that can be null to clear existing values in Onyx */
type MergeTransactionUpdateValues = NullishDeep<MergeTransaction>;

const MERGE_FIELD_TRANSLATION_KEYS = {
    amount: 'iou.amount',
    merchant: 'common.merchant',
    category: 'common.category',
    tag: 'common.tag',
    description: 'common.description',
    reimbursable: 'common.reimbursable',
    billable: 'common.billable',
    created: 'common.date',
    attendees: 'iou.attendees',
    reportID: 'common.report',
    taxValue: 'iou.taxRate',
} as const;

function getMergeFieldErrorText(translate: LocaleContextProps['translate'], mergeField: MergeFieldData) {
    if (mergeField.field === 'attendees') {
        return translate('transactionMerge.detailsPage.pleaseSelectAttendees');
    }

    return translate('transactionMerge.detailsPage.pleaseSelectError', {field: mergeField.label.toLowerCase()});
}

/**
 * Fills the receipt.source for a transaction if it's missing
 * Workaround while wait BE to fix the receipt.source
 * @param transaction - The transaction to update the receipt source for
 * @returns The updated transaction with receipt.source filled if it was missing
 */
function fillMissingReceiptSource(transaction: Transaction) {
    // If receipt.source already exists, no need to modify
    if (!transaction.receipt || !!transaction.receipt.source || !transaction.receipt.filename) {
        return transaction;
    }

    return {
        ...transaction,
        receipt: {
            ...transaction.receipt,
            source: constructReceiptSourceFromFilename(transaction.receipt.filename),
        },
    };
}

const getTransactionFromMergeTransaction = (mergeTransaction: OnyxEntry<MergeTransaction>, transactionID: string) => {
    if (!mergeTransaction?.eligibleTransactions) {
        return undefined;
    }
    const transaction = mergeTransaction.eligibleTransactions.find((eligibleTransaction) => eligibleTransaction.transactionID === transactionID);
    return transaction ? fillMissingReceiptSource(transaction) : transaction;
};

/**
 * Check if the user should navigate to the receipt review page
 * @param transactions - array of target and source transactions
 * @returns True if both transactions have a receipt
 */
function shouldNavigateToReceiptReview(transactions: Array<OnyxEntry<Transaction>>): boolean {
    // Distance request's amount/currency/receipt depend on merchant selection
    return transactions.every((transaction) => !isDistanceRequest(transaction) && transaction?.receipt?.receiptID);
}

// Check if whether merge value is truly "empty" (null, undefined, empty string, or empty array)
// For boolean fields, false is a valid value, not an empty value
function isEmptyMergeValue(value: unknown) {
    return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
}

/**
 * Get the value of a specific merge field from a transaction
 * @param transactionDetails - The transaction details to extract the field value from
 * @param transaction - The transaction to extract the field value from
 * @param field - The merge field key to get the value for
 * @returns The value of the specified field from the transaction
 */
function getMergeFieldValue(transactionDetails: TransactionDetails | undefined, transaction: OnyxEntry<Transaction>, field: DerivedMergeFieldKey) {
    if (!transactionDetails || !transaction) {
        return '';
    }

    if (field === 'description') {
        return transactionDetails.comment;
    }
    if (field === 'reimbursable') {
        return getReimbursable(transaction);
    }
    if (field === 'reportID') {
        return transaction.reportID;
    }
    if (field === 'merchant' && isMerchantMissing(transaction)) {
        return '';
    }
    if (field === 'taxValue') {
        return transaction.taxValue;
    }

    return transactionDetails[field];
}

/**
 * Get the translation key for a specific merge field
 * @param field - The merge field key to get the translation key for
 * @returns The translation key string for the specified field
 */
function getMergeFieldTranslationKey(field: MergeFieldKey) {
    return MERGE_FIELD_TRANSLATION_KEYS[field];
}

function getMergeFields(targetTransaction: OnyxEntry<Transaction>) {
    const excludeFields: MergeFieldKey[] = [];

    // Distance request's amount/currency/receipt depend on merchant selection
    // Distance request's tax depends on distance rate
    if (isDistanceRequest(targetTransaction)) {
        excludeFields.push('amount', 'taxValue');
    }

    return MERGE_FIELDS.filter((field) => !excludeFields.includes(field));
}

function getTransactionsAndReportsFromSearch(
    searchResults: SearchResults,
    transactionIDs: string[],
): {
    transactions: Transaction[];
    reports: Report[];
    policies: Policy[];
} {
    const transaction1 = searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDs.at(0)}`];
    const transaction2 = searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDs.at(1)}`];
    const policyID1 = searchResults.data[`${ONYXKEYS.COLLECTION.REPORT}${transaction1?.reportID}`]?.policyID;
    const policyID2 = searchResults.data[`${ONYXKEYS.COLLECTION.REPORT}${transaction2?.reportID}`]?.policyID;

    return {
        transactions: [transaction1, transaction2].filter((transaction) => !!transaction),
        reports: [searchResults.data[`${ONYXKEYS.COLLECTION.REPORT}${transaction1?.reportID}`], searchResults.data[`${ONYXKEYS.COLLECTION.REPORT}${transaction2?.reportID}`]].filter(
            (report) => !!report,
        ),
        policies: [searchResults.data[`${ONYXKEYS.COLLECTION.POLICY}${policyID1}`], searchResults.data[`${ONYXKEYS.COLLECTION.POLICY}${policyID2}`]].filter((policy) => !!policy),
    };
}

/**
 * Get mergeableData data if one is missing, and conflict fields that need to be resolved by the user
 * @param targetTransaction - The target transaction
 * @param sourceTransaction - The source transaction
 * @param localeCompare - The localize compare function
 * @param searchReports - The search reports to use for report name lookup
 * @param targetTransactionPolicy - The policy of the target transaction
 * @param sourceTransactionPolicy - The policy of the source transaction
 * @returns mergeableData and conflictFields
 */
function getMergeableDataAndConflictFields(
    targetTransaction: OnyxEntry<Transaction>,
    sourceTransaction: OnyxEntry<Transaction>,
    localeCompare: LocaleContextProps['localeCompare'],
    translate: LocaleContextProps['translate'],
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    searchReports: Array<OnyxEntry<Report>> = [],
    targetTransactionPolicy?: OnyxEntry<Policy>,
    sourceTransactionPolicy?: OnyxEntry<Policy>,
) {
    const conflictFields: string[] = [];
    const mergeableData: Record<string, unknown> = {};
    // The same object, typed for the field builders that read the values merged so far
    const mergedSoFar = mergeableData as MergeTransaction;

    // Attendees are compared as stored, without the report-owner display fallback. The owner can only be resolved for
    // reports loaded locally, so applying it would give the two expenses different values when they sit on different reports.
    const targetTransactionDetails = getTransactionDetails(targetTransaction);
    const sourceTransactionDetails = getTransactionDetails(sourceTransaction);

    for (const field of getMergeFields(targetTransaction)) {
        const targetValue = getMergeFieldValue(targetTransactionDetails, targetTransaction, field);
        const sourceValue = getMergeFieldValue(sourceTransactionDetails, sourceTransaction, field);

        const isTargetValueEmpty = isEmptyMergeValue(targetValue);
        const isSourceValueEmpty = isEmptyMergeValue(sourceValue);

        if (field === 'amount') {
            // If target transaction is a card or split expense, always preserve the target transaction's amount and currency
            // Card takes precedence over split expense
            // See https://github.com/Expensify/App/issues/68189#issuecomment-3167156907
            const isTargetExpenseSplit = isExpenseSplit(targetTransaction);
            if (isFromCreditCardImport(targetTransaction) || isTargetExpenseSplit) {
                mergeableData[field] = targetValue;
                mergeableData.currency = getCurrency(targetTransaction);
                if (isTargetExpenseSplit) {
                    mergeableData.originalTransactionID = targetTransaction?.comment?.originalTransactionID;
                }
                continue;
            }

            // When one of the selected expenses has a $0 amount, we should automatically select the non-zero amount.
            if (targetValue === 0 || sourceValue === 0) {
                mergeableData[field] = sourceValue === 0 ? targetValue : sourceValue;
                mergeableData.currency = sourceValue === 0 ? getCurrency(targetTransaction) : getCurrency(sourceTransaction);
                continue;
            }

            // Check for currency differences when values equal
            if (targetValue === sourceValue && getCurrency(targetTransaction) !== getCurrency(sourceTransaction)) {
                conflictFields.push(field);
                continue;
            }

            // When the values are the same and the currencies are the same, we should merge the values
            if (targetValue === sourceValue && getCurrency(targetTransaction) === getCurrency(sourceTransaction)) {
                mergeableData[field] = targetValue;
                mergeableData.currency = getCurrency(targetTransaction);
                continue;
            }
        }

        // We allow user to select unreported report
        if (field === 'reportID') {
            if (targetValue === sourceValue) {
                const updatedValues = getMergeFieldUpdatedValues({
                    transaction: targetTransaction,
                    field,
                    fieldValue: SafeString(targetValue),
                    getCurrencyDecimals,
                    translate,
                    mergeTransaction: mergedSoFar,
                    searchReports,
                    // Both expenses share the report, so the merged expense stays on that report's workspace
                    destinationPolicy: targetTransactionPolicy,
                });
                Object.assign(mergeableData, updatedValues);
            } else {
                conflictFields.push(field);
            }
            continue;
        }

        // Use the reimbursable flag coming from card transactions automatically
        // See https://github.com/Expensify/App/issues/69598
        if (field === 'reimbursable' && isFromCreditCardImport(targetTransaction)) {
            mergeableData[field] = targetValue;
            continue;
        }

        if (field === 'attendees') {
            const targetAttendeeLogins = ((targetValue as Attendee[] | undefined)?.map((attendee) => attendee.email) ?? []).filter((login): login is string => !!login).sort(localeCompare);
            const sourceAttendeeLogins = ((sourceValue as Attendee[] | undefined)?.map((attendee) => attendee.email) ?? []).filter((login): login is string => !!login).sort(localeCompare);

            // An expense with no attendees has nothing to choose between, so the other side's attendees are kept
            if (isTargetValueEmpty || isSourceValueEmpty || deepEqual(targetAttendeeLogins, sourceAttendeeLogins)) {
                mergeableData[field] = isTargetValueEmpty ? sourceValue : targetValue;
            } else {
                conflictFields.push(field);
            }
            continue;
        }

        if (isTargetValueEmpty || isSourceValueEmpty || targetValue === sourceValue) {
            const selectedTransaction = isTargetValueEmpty ? sourceTransaction : targetTransaction;
            const selectedFieldValue = isTargetValueEmpty ? sourceValue : targetValue;
            const selectedPolicy = isTargetValueEmpty ? sourceTransactionPolicy : targetTransactionPolicy;
            const updatedValues = getMergeFieldUpdatedValues({
                transaction: selectedTransaction,
                field,
                fieldValue: selectedFieldValue as MergeTransaction[typeof field],
                getCurrencyDecimals,
                translate,
                mergeTransaction: mergedSoFar,
                searchReports,
                policy: selectedPolicy,
                // Nothing conflicts, so the merged expense stays on the report it is already on
                destinationPolicy: selectedPolicy,
            });
            Object.assign(mergeableData, updatedValues);
        } else {
            conflictFields.push(field);
        }
    }
    return {mergeableData, conflictFields};
}

/**
 * Get the report ID for an expense, if it's unreported, we'll return the self DM report ID
 */
function getReportIDForExpense(transaction: OnyxEntry<Transaction>) {
    if (!transaction) {
        return undefined;
    }

    const isUnreportedExpense = !transaction.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;

    if (isUnreportedExpense) {
        return findSelfDMReportID();
    }

    return transaction.reportID;
}

/**
 * Get the report ID for the transaction thread of a transaction
 * @param transaction - The transaction to get the report ID for
 * @returns The report ID for the transaction thread
 */
function getTransactionThreadReportID(transaction: OnyxEntry<Transaction>) {
    if (transaction?.transactionThreadReportID) {
        return transaction.transactionThreadReportID;
    }
    const iouActionOfTargetTransaction = getIOUActionForReportID(getReportIDForExpense(transaction), transaction?.transactionID);
    return iouActionOfTargetTransaction?.childReportID;
}

/**
 * Whether merging the source away leaves the target's report with a single expense (a one-transaction thread report).
 */
function willReportBecomeOneTransactionReportAfterMerge(
    reportID: string | undefined,
    sourceTransactionID: string | undefined,
    reportTransactionsCollection: OnyxCollection<Transaction>,
    searchResultsData: SearchResults['data'] | undefined,
    reportActions: ReportAction[],
    isOffline: boolean,
): boolean {
    if (!reportID || reportID === CONST.REPORT.UNREPORTED_REPORT_ID || reportID === CONST.REPORT.SPLIT_REPORT_ID) {
        return false;
    }

    // In the Search snapshot only transactions carry a string transactionID, so this narrows without a cast.
    const isSearchResultTransaction = (value: unknown): value is Transaction =>
        typeof value === 'object' && value !== null && 'transactionID' in value && typeof value.transactionID === 'string';

    // Merge both sources by transactionID; Onyx overrides the snapshot so the optimistic values win over stale rows.
    const transactionsByID: Record<string, Transaction> = {};
    for (const value of Object.values(searchResultsData ?? {})) {
        if (!isSearchResultTransaction(value) || value.reportID !== reportID) {
            continue;
        }
        transactionsByID[value.transactionID] = value;
    }
    for (const transaction of Object.values(reportTransactionsCollection ?? {})) {
        if (!transaction || transaction.reportID !== reportID) {
            continue;
        }
        transactionsByID[transaction.transactionID] = transaction;
    }

    // Count exactly what SearchMoneyRequestReportPage renders: getAllNonDeletedTransactions drops rows whose IOU action
    // was deleted (a deleted expense can leave its transaction behind) and hides superseded pending card auths, then we
    // apply the same online-only pending-delete filter the page uses for its visible transactions.
    const visibleTransactions = getAllNonDeletedTransactions(transactionsByID, reportActions, isOffline, true).filter(
        (transaction) => transaction.transactionID !== sourceTransactionID && (isOffline || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
    );

    return visibleTransactions.length <= 1;
}

/**
 * Build the merged transaction data for display by combining target transaction with merge transaction updates
 * @param targetTransaction - The target transaction to merge into
 * @param mergeTransaction - The merge transaction containing the updates
 * @returns The merged transaction data, or null if there is no merge transaction
 */
function buildMergedTransactionData(targetTransaction: OnyxEntry<Transaction>, mergeTransaction: OnyxEntry<MergeTransaction>): Transaction | null {
    if (!mergeTransaction) {
        return null;
    }

    // The kept expense can be deleted while the confirm page is open, we still want to show the chosen details
    const baseTransaction: Transaction = targetTransaction ?? {
        transactionID: mergeTransaction.targetTransactionID,
        amount: mergeTransaction.amount,
        currency: mergeTransaction.currency,
        merchant: mergeTransaction.merchant,
        created: mergeTransaction.created,
        reportID: mergeTransaction.reportID,
    };

    return {
        ...baseTransaction,
        amount: mergeTransaction.amount,
        modifiedAmount: mergeTransaction.amount,
        modifiedCurrency: mergeTransaction.currency,
        merchant: mergeTransaction.merchant,
        modifiedMerchant: mergeTransaction.merchant,
        category: mergeTransaction.category,
        tag: mergeTransaction.tag,
        comment: {
            ...baseTransaction.comment,
            comment: mergeTransaction.description,
            customUnit: mergeTransaction.customUnit,
            waypoints: mergeTransaction.waypoints,
            attendees: mergeTransaction.attendees,
            ...(mergeTransaction.odometerStart !== undefined && {odometerStart: mergeTransaction.odometerStart}),
            ...(mergeTransaction.odometerEnd !== undefined && {odometerEnd: mergeTransaction.odometerEnd}),
            ...(mergeTransaction.odometerStartImage !== undefined && {odometerStartImage: mergeTransaction.odometerStartImage}),
            ...(mergeTransaction.odometerEndImage !== undefined && {odometerEndImage: mergeTransaction.odometerEndImage}),
        },
        reimbursable: mergeTransaction.reimbursable,
        billable: mergeTransaction.billable,
        receipt: mergeTransaction.receipt,
        created: mergeTransaction.created,
        modifiedCreated: mergeTransaction.created,
        reportID: mergeTransaction.reportID,
        reportName: mergeTransaction.reportName,
        routes: mergeTransaction.routes,
        taxValue: mergeTransaction.taxValue,
        taxAmount: mergeTransaction.taxAmount,
        taxCode: mergeTransaction.taxCode,
        taxName: mergeTransaction.taxName,
        ...(mergeTransaction.iouRequestType && {iouRequestType: mergeTransaction.iouRequestType}),
    };
}

/**
 * Determines whether two transactions can be merged together.
 */
function areTransactionsEligibleForMerge(transaction1: OnyxEntry<Transaction>, transaction2: OnyxEntry<Transaction>) {
    // Both transactions are required
    if (!transaction1 || !transaction2) {
        return false;
    }

    // Do not allow merging transactions that are pending delete
    if (isTransactionPendingDelete(transaction1) || isTransactionPendingDelete(transaction2)) {
        return false;
    }

    if (isScanning(transaction1) || isScanning(transaction2)) {
        return false;
    }

    if (isFetchingWaypointsFromServer(transaction1) || isFetchingWaypointsFromServer(transaction2)) {
        return false;
    }

    // Do not allow merging two card transactions
    if (isFromCreditCardImport(transaction1) && isFromCreditCardImport(transaction2)) {
        return false;
    }

    // Do not allow merging two split expenses
    if (isExpenseSplit(transaction1) && isExpenseSplit(transaction2)) {
        return false;
    }

    // Do not allow merging two $0 transactions
    if (getAmount(transaction1, false, false) === 0 && getAmount(transaction2, false, false) === 0) {
        return false;
    }

    // Do not allow merging a per diem and a card transaction
    if ((isPerDiemRequest(transaction1) && isFromCreditCardImport(transaction2)) || (isPerDiemRequest(transaction2) && isFromCreditCardImport(transaction1))) {
        return false;
    }

    if (isIOUReport(transaction1?.reportID) || isIOUReport(transaction2?.reportID)) {
        return false;
    }

    if (isDistanceRequest(transaction1) !== isDistanceRequest(transaction2)) {
        return false;
    }

    if (isTimeRequest(transaction1) !== isTimeRequest(transaction2)) {
        return false;
    }

    return true;
}

/**
 * A transaction missing from Onyx doesn't count as deleted, because merge candidates can be on reports that were never
 * loaded. A delete made elsewhere is caught through report actions instead: the IOU action is marked deleted until the
 * delete is confirmed, and after that it is removed and a DELETED_TRANSACTION action names the transaction.
 *
 * @param isSourcePendingDelete - whether the live source transaction has a delete waiting to be sent
 * @param sourceReportActions - actions of the source expense's report, and of the self DM for an unreported expense
 */
function isMergeSourceDeleted(sourceTransactionID: string, isSourcePendingDelete: boolean, sourceReportActions: ReportAction[]): boolean {
    if (isSourcePendingDelete) {
        return true;
    }

    // A live IOU action wins, so an expense that was deleted and then restored can still be merged
    const sourceIOUAction = getIOUActionForTransactionID(sourceReportActions, sourceTransactionID, true);
    if (sourceIOUAction) {
        return isDeletedAction(sourceIOUAction);
    }

    return sourceReportActions.some(
        (reportAction) => isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION) && getOriginalMessage(reportAction)?.transactionID === sourceTransactionID,
    );
}

/**
 * Determines the correct target and source transactions for merging based on transaction types.
 *
 * Rules:
 * - The target transaction (transaction to keep) is selected based on the following priority: card transaction > split expense > cash transaction
 * - Users cannot merge two card expenses
 * - Users cannot merge two split expenses
 * - Users can merge any other combinations
 *
 * @param targetTransaction - The transaction where the merge action is started from
 * @param sourceTransaction - The selected transaction to be merged with the target transaction
 * @param targetTransactionPolicy - The policy of the target transaction
 * @param sourceTransactionPolicy - The policy of the source transaction
 * @returns An object containing the determined targetTransaction and sourceTransaction, targetTransactionPolicy and sourceTransactionPolicy
 */
function selectTargetAndSourceTransactionsForMerge(
    targetTransaction: OnyxEntry<Transaction>,
    sourceTransaction: OnyxEntry<Transaction>,
    targetTransactionPolicy?: Policy,
    sourceTransactionPolicy?: Policy,
) {
    // If target transaction is a card or split expense, always preserve the target transaction
    // Card takes precedence over split expense
    if (isFromCreditCardImport(sourceTransaction) || (isExpenseSplit(sourceTransaction) && !isFromCreditCardImport(targetTransaction))) {
        return {
            targetTransaction: sourceTransaction,
            sourceTransaction: targetTransaction,
            targetTransactionPolicy: sourceTransactionPolicy,
            sourceTransactionPolicy: targetTransactionPolicy,
        };
    }

    return {targetTransaction, sourceTransaction, targetTransactionPolicy, sourceTransactionPolicy};
}

/**
 * Get display value for merge transaction field
 * @param field - The merge field key to get display value for
 * @param transaction - The transaction to get the field value from
 * @param policy - The policy that the transaction belongs to
 * @param translate - The translation function
 * @returns The formatted display string for the field value
 */
function getDisplayValue(
    field: MergeFieldKey,
    transaction: Transaction,
    transactionDetails: TransactionDetails | undefined,
    policy: Policy | undefined,
    translate: LocaleContextProps['translate'],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    localeCompare: LocaleContextProps['localeCompare'],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reports?: Array<OnyxEntry<Report>>,
    accountIDToName?: Record<string, string>,
): string {
    const fieldValue = getMergeFieldValue(transactionDetails, transaction, field);

    if (isEmptyMergeValue(fieldValue) || fieldValue === undefined) {
        return '';
    }
    if (typeof fieldValue === 'boolean') {
        return fieldValue ? translate('common.yes') : translate('common.no');
    }
    if (field === 'amount') {
        return convertToDisplayString(Number(fieldValue), getCurrency(transaction));
    }
    if (field === 'description') {
        return StringUtils.lineBreaksToSpaces(Parser.htmlToText(SafeString(fieldValue), {accountIDToName}));
    }
    if (field === 'tag') {
        return getCommaSeparatedTagNameWithSanitizedColons(SafeString(fieldValue));
    }
    if (field === 'reportID') {
        if (fieldValue === CONST.REPORT.UNREPORTED_REPORT_ID) {
            return translate('common.none');
        }

        if (transaction?.reportName === '') {
            return translate('common.none');
        }

        // Only chats of a workspace being created are ever drafts, so an expense report has none to resolve
        return transaction?.reportName ?? getReportName(getReportOrDraftReport({reportID: SafeString(fieldValue), searchReports: reports, reportDraft: {}}));
    }
    if (field === 'attendees') {
        return Array.isArray(fieldValue) ? getAttendeesListDisplayString(fieldValue, formatPhoneNumber, localeCompare) : '';
    }

    if (field === 'taxValue') {
        return getTaxName(translate, policy, transaction) ?? transaction.taxValue ?? '';
    }

    if (field === 'category') {
        return getDecodedLeafCategoryName(SafeString(fieldValue));
    }

    return SafeString(fieldValue);
}
/**
 * Build merge fields data array from conflict fields for UI display
 * @param conflictFields - Array of field keys that have conflicts
 * @param targetTransaction - The target transaction
 * @param sourceTransaction - The source transaction
 * @param mergeTransaction - The current merge transaction state
 * @param translate - The translation function
 * @returns Array of merge field data for UI rendering
 */
function buildMergeFieldsData({
    conflictFields,
    targetTransaction,
    sourceTransaction,
    targetReportOwnerAsAttendee,
    sourceReportOwnerAsAttendee,
    mergeTransaction,
    targetTransactionPolicy,
    sourceTransactionPolicy,
    translate,
    convertToDisplayString,
    localeCompare,
    formatPhoneNumber,
    reports,
    accountIDToName,
}: {
    conflictFields: MergeFieldKey[];
    targetTransaction: Transaction | undefined;
    sourceTransaction: Transaction | undefined;
    targetReportOwnerAsAttendee: Attendee | undefined;
    sourceReportOwnerAsAttendee: Attendee | undefined;
    mergeTransaction: MergeTransaction | null | undefined;
    targetTransactionPolicy: Policy | undefined;
    sourceTransactionPolicy: Policy | undefined;
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    localeCompare: LocaleContextProps['localeCompare'];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    reports: Array<OnyxEntry<Report>>;
    accountIDToName: Record<string, string>;
}): MergeFieldData[] {
    const targetTransactionDetails = getTransactionDetails(targetTransaction, undefined, undefined, undefined, targetReportOwnerAsAttendee);
    const sourceTransactionDetails = getTransactionDetails(sourceTransaction, undefined, undefined, undefined, sourceReportOwnerAsAttendee);

    if (!targetTransaction || !sourceTransaction || !targetTransactionDetails || !sourceTransactionDetails) {
        return [];
    }

    return conflictFields.map((field) => {
        const label = translate(getMergeFieldTranslationKey(field) as TranslationPaths);
        const selectedTransactionId = mergeTransaction?.selectedTransactionByField?.[field];

        // Create options for this field
        const options: MergeFieldOption[] = [
            {
                transaction: targetTransaction,
                transactionDetails: targetTransactionDetails,
                displayValue: getDisplayValue(
                    field,
                    targetTransaction,
                    targetTransactionDetails,
                    targetTransactionPolicy,
                    translate,
                    convertToDisplayString,
                    localeCompare,
                    formatPhoneNumber,
                    reports,
                    accountIDToName,
                ),
                isSelected: selectedTransactionId === targetTransaction.transactionID,
            },
            {
                transaction: sourceTransaction,
                transactionDetails: sourceTransactionDetails,
                displayValue: getDisplayValue(
                    field,
                    sourceTransaction,
                    sourceTransactionDetails,
                    sourceTransactionPolicy,
                    translate,
                    convertToDisplayString,
                    localeCompare,
                    formatPhoneNumber,
                    reports,
                    accountIDToName,
                ),
                isSelected: selectedTransactionId === sourceTransaction.transactionID,
            },
        ];

        return {
            field,
            label,
            options,
        };
    });
}

type GetMergeFieldUpdatedValuesParams<K extends MergeFieldKey> = {
    transaction: OnyxEntry<Transaction>;
    field: K;
    fieldValue: MergeTransaction[K];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    translate: LocaleContextProps['translate'];
    mergeTransaction?: OnyxEntry<MergeTransaction>;
    searchReports?: Array<OnyxEntry<Report>>;
    policy?: OnyxEntry<Policy>;

    /**
     * Workspace of the report the merged expense will live on, which is the one whose rules apply to it. Required so
     * that an expense with no workspace, which no rule applies to, has to be passed as undefined rather than omitted.
     */
    destinationPolicy: OnyxEntry<Policy>;
};

/**
 * Build the custom unit's commuter exclusion for a merge selection.
 *
 * A commuter exclusion belongs to the workspace the surviving expense ends up on, and always describes the distance
 * that is selected. Selections are stored with Onyx.merge, which deep merges the custom unit, so both the exclusion of
 * a workspace that is no longer the destination and the reimbursable distance of a previously selected merchant would
 * otherwise survive. The distance field then shows the reimbursable distance in place of the full distance.
 *
 * `iouRequestType` is the type the merged expense ends up with, so that merging reaches the same exclusion that
 * creating the expense on the destination workspace would.
 */
function getCommuterExclusionCustomUnitUpdate(
    selectedCustomUnit: TransactionCustomUnit | undefined,
    previousCustomUnit: TransactionCustomUnit | undefined,
    destinationPolicy: OnyxEntry<Policy>,
    iouRequestType: IOURequestType | undefined,
): CommuterExclusionCustomUnitUpdate {
    const quantity = selectedCustomUnit?.quantity ?? previousCustomUnit?.quantity;
    const distanceUnit = selectedCustomUnit?.distanceUnit ?? previousCustomUnit?.distanceUnit ?? CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;
    // The destination workspace's setting decides the exclusion, so it applies to an expense that arrives from a
    // workspace excluding nothing, and stops applying to one that leaves a workspace that excludes a distance
    const commuterExclusion =
        typeof quantity === 'number' && DistanceRequestUtils.isCommuterExclusionApplicableToRequestType(iouRequestType)
            ? DistanceRequestUtils.getPolicyCommuterExclusionForDistance(destinationPolicy, quantity, distanceUnit)
            : 0;

    if (commuterExclusion > 0 && typeof quantity === 'number') {
        return {
            commuterExclusion,
            reimbursableDistance: Math.max(0, quantity - commuterExclusion),
            commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
        };
    }

    // Null the exclusion keys that hold a value so Onyx removes them, leaving the ones that were never set out of the update
    const clearedUpdate: CommuterExclusionCustomUnitUpdate = {};
    for (const key of COMMUTER_EXCLUSION_CUSTOM_UNIT_KEYS) {
        if (selectedCustomUnit?.[key] === undefined && previousCustomUnit?.[key] === undefined) {
            continue;
        }
        clearedUpdate[key] = null;
    }

    return clearedUpdate;
}

/**
 * Scales an amount that pays for `billedDistance` so that it pays for `newBilledDistance` instead, keeping a merged
 * distance expense's amount on the distance its workspace reimburses once a commuter exclusion is applied or dropped.
 */
function getAmountForBilledDistance(amount: number, billedDistance: number | undefined, newBilledDistance: number | undefined): number {
    if (!amount || !billedDistance || newBilledDistance === undefined || billedDistance === newBilledDistance) {
        return amount;
    }

    return Math.round((amount / billedDistance) * newBilledDistance);
}

/**
 * The distance an amount pays for: the reimbursable distance when a commuter exclusion applies, otherwise the whole distance.
 */
function getBilledDistance(quantity: number | null | undefined, reimbursableDistance: number | null | undefined): number | undefined {
    if (typeof reimbursableDistance === 'number') {
        return reimbursableDistance;
    }

    return typeof quantity === 'number' ? quantity : undefined;
}

/**
 * Build updated values for merge transaction field selection
 * Handles special cases like currency for amount field, report name, tax value and additional fields for distance requests
 */
function getMergeFieldUpdatedValues<K extends MergeFieldKey>({
    transaction,
    field,
    fieldValue,
    getCurrencyDecimals,
    translate,
    mergeTransaction,
    searchReports,
    policy,
    destinationPolicy,
}: GetMergeFieldUpdatedValuesParams<K>): MergeTransactionUpdateValues {
    const updatedValues: MergeTransactionUpdateValues = {
        [field]: fieldValue,
    };

    if (field === 'amount') {
        updatedValues.currency = getCurrency(transaction);
        const amount = hasValidModifiedAmount(transaction) ? Number(transaction?.modifiedAmount) : (transaction?.amount ?? 0);
        if (mergeTransaction?.taxValue && amount) {
            updatedValues.taxAmount = convertToBackendAmount(calculateTaxAmount(mergeTransaction?.taxValue, amount, getCurrencyDecimals(getCurrency(transaction))));
        }
    }

    if (field === 'reportID') {
        const reportName = transaction?.reportName?.length
            ? transaction?.reportName
            : getReportName(getReportOrDraftReport({reportID: getReportIDForExpense(transaction), searchReports, reportDraft: {}}));
        updatedValues.reportName = reportName.length ? reportName : null;

        // Moving the expense to another workspace changes whether that workspace excludes commuter distance from it,
        // and the amount has to follow the distance that is left to reimburse
        if (isDistanceRequest(transaction)) {
            const previousCustomUnit = mergeTransaction?.customUnit;
            // The merchant selection is what sets the merged expense's type, so it is preferred over the type of the
            // expense whose report was selected here
            const commuterExclusionUpdate = getCommuterExclusionCustomUnitUpdate(
                undefined,
                previousCustomUnit,
                destinationPolicy,
                mergeTransaction?.iouRequestType ?? transaction?.iouRequestType,
            );
            if (Object.keys(commuterExclusionUpdate).length > 0) {
                updatedValues.customUnit = {...previousCustomUnit, ...commuterExclusionUpdate};
            }
            if (typeof mergeTransaction?.amount === 'number') {
                updatedValues.amount = getAmountForBilledDistance(
                    mergeTransaction.amount,
                    getBilledDistance(previousCustomUnit?.quantity, previousCustomUnit?.reimbursableDistance),
                    getBilledDistance(previousCustomUnit?.quantity, commuterExclusionUpdate.reimbursableDistance),
                );
            }
        }
    }

    if (field === 'merchant' && isDistanceRequest(transaction)) {
        const transactionDetails = getTransactionDetails(transaction);
        updatedValues.currency = getCurrency(transaction);
        const selectedCustomUnit = transaction?.comment?.customUnit;
        const commuterExclusionUpdate = getCommuterExclusionCustomUnitUpdate(selectedCustomUnit, mergeTransaction?.customUnit, destinationPolicy, transaction?.iouRequestType);
        updatedValues.customUnit = {
            ...selectedCustomUnit,
            ...commuterExclusionUpdate,
        };
        // The selected expense's amount pays for the distance its own workspace reimbursed, so it is re-scaled to the
        // distance the destination workspace reimburses
        updatedValues.amount = getAmountForBilledDistance(
            getMergeFieldValue(transactionDetails, transaction, 'amount') as number,
            getBilledDistance(selectedCustomUnit?.quantity, selectedCustomUnit?.reimbursableDistance),
            getBilledDistance(selectedCustomUnit?.quantity, commuterExclusionUpdate.reimbursableDistance),
        );
        updatedValues.iouRequestType = transaction?.iouRequestType;
        // For manual distance requests, set waypoints/routes and receipt to null to clear any existing values
        updatedValues.receipt = transaction?.receipt ?? null;
        updatedValues.waypoints = getWaypoints(transaction) ?? null;
        updatedValues.routes = transaction?.routes ?? null;
        // Distance expense tax rate is fixed to the distance rate, so just carry it over
        updatedValues.taxValue = transaction?.taxValue;
        updatedValues.taxCode = transaction?.taxCode;
        updatedValues.taxName = getTaxName(translate, policy, transaction) ?? transaction?.taxValue;
        updatedValues.taxAmount = transaction?.taxAmount;
        // Don't erase this prop
        // The selected rate might not have tax tracking
        // The backend needs it to remove tax from the transaction
        updatedValues.taxPolicyID = policy?.id;

        // Copy odometer readings from the selected transaction for odometer distance requests
        if (isOdometerDistanceRequest(transaction)) {
            updatedValues.odometerStart = transaction?.comment?.odometerStart;
            updatedValues.odometerEnd = transaction?.comment?.odometerEnd;
            updatedValues.odometerStartImage = transaction?.comment?.odometerStartImage;
            updatedValues.odometerEndImage = transaction?.comment?.odometerEndImage;
        }
    }

    if (field === 'taxValue') {
        updatedValues.taxCode = transaction?.taxCode;
        updatedValues.taxName = getTaxName(translate, policy, transaction) ?? transaction?.taxValue ?? '';
        updatedValues.taxPolicyID = policy?.id;
        if (mergeTransaction?.amount) {
            updatedValues.taxAmount = convertToBackendAmount(calculateTaxAmount(transaction?.taxValue, mergeTransaction.amount, getCurrencyDecimals(getCurrency(transaction))));
        }
    }

    return updatedValues;
}

function getRateFromMerchant(merchant: string | undefined): string {
    if (!merchant) {
        return '';
    }

    return merchant.split(CONST.DISTANCE_MERCHANT_SEPARATOR).at(-1)?.trim() ?? '';
}

export {
    getTransactionFromMergeTransaction,
    shouldNavigateToReceiptReview,
    getMergeableDataAndConflictFields,
    getMergeFieldValue,
    getMergeFieldTranslationKey,
    buildMergedTransactionData,
    selectTargetAndSourceTransactionsForMerge,
    isEmptyMergeValue,
    fillMissingReceiptSource,
    getTransactionThreadReportID,
    willReportBecomeOneTransactionReportAfterMerge,
    getDisplayValue,
    buildMergeFieldsData,
    getReportIDForExpense,
    getMergeFieldUpdatedValues,
    getMergeFieldErrorText,
    areTransactionsEligibleForMerge,
    isMergeSourceDeleted,
    DERIVED_MERGE_FIELDS,
    getRateFromMerchant,
    getTransactionsAndReportsFromSearch,
};

export type {MergeFieldKey, MergeFieldData, MergeTransactionUpdateValues};
