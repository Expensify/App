import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider';
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import * as API from '@libs/API';
import type {GetTransactionsForMergingParams, MergeTransactionParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {normalizeAttendeesForAPI} from '@libs/AttendeeUtils';
import getSelectedTransactionOwnerAccountID from '@libs/getSelectedTransactionOwnerAccountID';
import Log from '@libs/Log';
import {
    areTransactionsEligibleForMerge,
    DERIVED_MERGE_FIELDS,
    getMergeableDataAndConflictFields,
    getMergeFieldValue,
    selectTargetAndSourceTransactionsForMerge,
    shouldNavigateToReceiptReview,
} from '@libs/MergeTransactionUtils';
import type {MergeTransactionUpdateValues} from '@libs/MergeTransactionUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import findAllMatchingDynamicSuffixes from '@libs/Navigation/helpers/dynamicRoutesUtils/findAllMatchingDynamicSuffixes';
import getPathWithoutDynamicSuffix from '@libs/Navigation/helpers/dynamicRoutesUtils/getPathWithoutDynamicSuffix';
import Navigation from '@libs/Navigation/Navigation';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isPaidGroupPolicy, isPolicyAdmin, resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {getIOUActionForReportID, getReportAction, getTrackExpenseActionableWhisper} from '@libs/ReportActionsUtils';
import {
    buildOptimisticIOUReportAction,
    getReportOrDraftReport,
    getTransactionDetails,
    isCurrentUserSubmitter,
    isMoneyRequestReportEligibleForMerge,
    isReportManager,
} from '@libs/ReportUtils';
import getTransactionRevertValues from '@libs/TransactionUtils/getTransactionRevertValues';

import CONST from '@src/CONST';
import {isDistanceRequest, isManagedCardTransaction, isTransactionPendingDelete} from '@src/libs/TransactionUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {
    CardList,
    MergeTransaction,
    PersonalDetailsList,
    Policy,
    PolicyCategories,
    PolicyTagLists,
    Report,
    ReportAction,
    ReportActions,
    Rule,
    Transaction,
    TransactionViolations,
} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';
import Onyx from 'react-native-onyx';

import type {UpdateMoneyRequestData, UpdateMoneyRequestDataKeys} from './IOU/UpdateMoneyRequest';

import {getCleanUpTransactionThreadReportOnyxData} from './IOU/DeleteMoneyRequest';
import {getDeleteTrackExpenseInformation} from './IOU/TrackExpense';
import {getUpdateMoneyRequestParams, getUpdateTrackExpenseParams} from './IOU/UpdateMoneyRequest';

/**
 * Setup merge transaction data for merging flow
 */
function setupMergeTransactionData(transactionID: string, values: Partial<MergeTransaction>) {
    Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`, values);
}

/**
 * Sets merge transaction data for a specific transaction
 */
function setMergeTransactionKey(transactionID: string, values: MergeTransactionUpdateValues) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`, values);
}

/**
 * Picks the expense to merge with and clears what was chosen for the previous one.
 * The list of eligible expenses isn't written, because the server's list can arrive just before the press and would be overwritten.
 */
function selectTransactionToMerge(transactionID: string, selectedTransactionID: string, mergeTransaction: OnyxEntry<MergeTransaction>) {
    const {eligibleTransactions, isEligibleTransactionsPreview, ...previousChoices}: Partial<MergeTransaction> = mergeTransaction ?? {};
    const clearedChoices = Object.fromEntries(Object.keys(previousChoices).map((key) => [key, null]));

    setMergeTransactionKey(transactionID, {...clearedChoices, targetTransactionID: transactionID, sourceTransactionID: selectedTransactionID});
}

const MERGE_TRANSACTION_DYNAMIC_PATHS: ReadonlySet<string> = new Set([
    DYNAMIC_ROUTES.MERGE_TRANSACTION_LIST.path,
    DYNAMIC_ROUTES.MERGE_TRANSACTION_RECEIPT.path,
    DYNAMIC_ROUTES.MERGE_TRANSACTION_DETAILS.path,
    DYNAMIC_ROUTES.MERGE_TRANSACTION_CONFIRMATION.path,
]);

/**
 * Navigating between merge-transaction steps can start from a URL that already ends with a
 * previous step's (self-contained) dynamic suffix, e.g. `merge/:transactionID/receipt`. Strip
 * it so the next step's suffix replaces it instead of stacking on top of it.
 */
function getMergeTransactionBasePath(): string {
    const activeRoute = Navigation.getActiveRoute();
    const match = findAllMatchingDynamicSuffixes(activeRoute).find((candidate) => MERGE_TRANSACTION_DYNAMIC_PATHS.has(candidate.pattern));
    if (!match) {
        return activeRoute;
    }
    return getPathWithoutDynamicSuffix(match.pathUsedForMatching, match.actualSuffix, match.pattern) || activeRoute;
}

function setupMergeTransactionDataAndNavigate(
    navigationTransactionID: string,
    transactions: Transaction[],
    localeCompare: LocaleContextProps['localeCompare'],
    translate: LocaleContextProps['translate'],
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    searchReports?: Report[],
    isSelectingSourceTransaction?: boolean,
    isOnSearch?: boolean,
    policies?: Array<OnyxEntry<Policy>>,
) {
    if (!transactions.length || transactions.length > 2) {
        return;
    }

    if (transactions.length === 1) {
        const transaction = transactions.at(0);
        if (transaction) {
            setupMergeTransactionData(navigationTransactionID, {targetTransactionID: transaction.transactionID});
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MERGE_TRANSACTION_LIST.getRoute(transaction.transactionID, isOnSearch), getMergeTransactionBasePath()));
            return;
        }
    }

    const {targetTransaction, sourceTransaction, targetTransactionPolicy, sourceTransactionPolicy} = selectTargetAndSourceTransactionsForMerge(
        transactions.at(0),
        transactions.at(1),
        policies?.at(0),
        policies?.at(1),
    );
    if (!targetTransaction || !sourceTransaction) {
        return;
    }

    const setupData = {targetTransactionID: targetTransaction?.transactionID, sourceTransactionID: sourceTransaction?.transactionID};
    if (isSelectingSourceTransaction) {
        setMergeTransactionKey(navigationTransactionID, setupData);
    } else {
        setupMergeTransactionData(navigationTransactionID, setupData);
    }
    if (shouldNavigateToReceiptReview([targetTransaction, sourceTransaction])) {
        // Navigate to the receipt review page if both transactions have a receipt
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MERGE_TRANSACTION_RECEIPT.getRoute(navigationTransactionID, isOnSearch), getMergeTransactionBasePath()));
    } else {
        const receipt = targetTransaction.receipt?.receiptID ? targetTransaction.receipt : sourceTransaction.receipt;
        if (receipt) {
            setMergeTransactionKey(navigationTransactionID, {receipt});
        }

        // If transactions are identical, skip to the confirmation page
        const {conflictFields, mergeableData} = getMergeableDataAndConflictFields(
            targetTransaction,
            sourceTransaction,
            localeCompare,
            translate,
            getCurrencyDecimals,
            searchReports,
            targetTransactionPolicy,
            sourceTransactionPolicy,
        );
        if (!conflictFields.length) {
            // If there are no conflict fields, we should set mergeable data and navigate to the confirmation page
            setMergeTransactionKey(navigationTransactionID, mergeableData);
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MERGE_TRANSACTION_CONFIRMATION.getRoute(navigationTransactionID, isOnSearch), getMergeTransactionBasePath()));
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MERGE_TRANSACTION_DETAILS.getRoute(navigationTransactionID, isOnSearch), getMergeTransactionBasePath()));
    }
}

/**
 * Fetches eligible transactions for merging
 */
function getTransactionsForMergingFromAPI(transactionID: string) {
    const parameters: GetTransactionsForMergingParams = {
        transactionID,
    };

    // successData is applied after the server's list, so the list is never marked as confirmed before it is replaced
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.MERGE_TRANSACTION>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`,
            value: {isEligibleTransactionsPreview: null},
        },
    ];

    API.read(READ_COMMANDS.GET_TRANSACTIONS_FOR_MERGING, parameters, {successData});
}

type ExpenseOwnerData = {
    currentUserAccountID: number | undefined;
    cardList: OnyxEntry<CardList>;
    nonPersonalAndWorkspaceCards: OnyxEntry<CardList>;
};

/** Needed only while online, to pick the expenses that can be shown before the server answers */
type MergePreviewData = ExpenseOwnerData & {
    targetReport: OnyxEntry<Report>;
};

/**
 * Returns who owns an expense, or undefined when it can't be resolved.
 * An unreported card expense belongs to the cardholder, because admins can also see members' unreported company card expenses.
 */
function getExpenseOwnerAccountID(transaction: Transaction, report: OnyxEntry<Report>, {currentUserAccountID, cardList, nonPersonalAndWorkspaceCards}: ExpenseOwnerData): number | undefined {
    const isUnreportedExpense = !transaction.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    if (!isUnreportedExpense) {
        return report?.ownerAccountID;
    }

    const cardholderAccountID = getSelectedTransactionOwnerAccountID(
        transaction.transactionID,
        {reportID: transaction.reportID, transaction},
        {cardList, nonPersonalAndWorkspaceCards, allReports: undefined},
    );
    if (cardholderAccountID !== undefined) {
        return cardholderAccountID;
    }

    // Without its card loaded, a company card expense could belong to any member. Other unreported expenses are only visible to their owner.
    return isManagedCardTransaction(transaction) ? undefined : currentUserAccountID;
}

/**
 * Fetches eligible transactions for merging locally.
 * This is the FE equivalent of the READ_COMMANDS.GET_TRANSACTIONS_FOR_MERGING API call. Offline it is the final list,
 * online it is a preview that the server's list replaces.
 * Per-candidate admin access is checked against each candidate report’s own workspace so that
 * cross-workspace admin merges are not granted based on the target’s workspace alone.
 * When the candidate’s policy is not in the local cache the candidate is excluded rather than
 * assuming access.
 */
function getTransactionsForMergingLocally(
    transactionID: string,
    targetTransaction: Transaction,
    transactions: OnyxCollection<Transaction>,
    rules: OnyxCollection<Rule>,
    // The full list is needed because eligibility is checked against a different report owner per candidate transaction.
    personalDetails: OnyxEntry<PersonalDetailsList>,
    allPolicies: OnyxCollection<Policy>,
    currentUserLogin: string | undefined,
    allReports?: OnyxCollection<Report>,
    previewData?: MergePreviewData,
) {
    const targetOwnerAccountID = previewData ? getExpenseOwnerAccountID(targetTransaction, previewData.targetReport, previewData) : undefined;

    // The server may leave out another member's unreported card expenses, so an admin only sees them if its list has them
    const isFromOtherMember = !!previewData && targetOwnerAccountID !== previewData.currentUserAccountID;

    // Only preview expenses from the same owner, otherwise an admin would briefly see expenses that the server's list leaves out
    const isHiddenFromPreview = (transaction: Transaction, report?: OnyxEntry<Report>) =>
        !!previewData && (targetOwnerAccountID === undefined || getExpenseOwnerAccountID(transaction, report, previewData) !== targetOwnerAccountID);

    const transactionsArray = Object.values(transactions ?? {});

    const eligibleTransactions = transactionsArray.filter((transaction): transaction is Transaction => {
        if (!transaction || transaction.transactionID === targetTransaction.transactionID) {
            return false;
        }

        const isUnreportedExpense = !transaction?.reportID || transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        if (isUnreportedExpense) {
            if (isFromOtherMember || isHiddenFromPreview(transaction)) {
                return false;
            }
            return areTransactionsEligibleForMerge(targetTransaction, transaction) && !isTransactionPendingDelete(transaction);
        }

        // Resolve admin status against the candidate’s own workspace. If the policy is absent from
        // the local cache we cannot verify access, so we exclude the candidate rather than assuming
        // admin rights.
        // REPORT_DRAFT only ever holds the chats of a workspace being created or an optimistic chat from the share flow, so an expense report never has a draft to resolve
        const candidateReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`] ?? getReportOrDraftReport({reportID: transaction.reportID, reportDraft: {}});
        if (!candidateReport) {
            return false;
        }

        if (isHiddenFromPreview(transaction, candidateReport)) {
            return false;
        }

        const candidatePolicyKey = `${ONYXKEYS.COLLECTION.POLICY}${candidateReport?.policyID}`;
        const candidatePolicy = candidateReport?.policyID ? (allPolicies?.[candidatePolicyKey] ?? null) : null;
        const isCandidatePolicyMissing = !!candidateReport?.policyID && candidatePolicy === null;
        if (isCandidatePolicyMissing) {
            return false;
        }
        const isCandidateAdmin = isPolicyAdmin(candidatePolicy, currentUserLogin);

        return (
            areTransactionsEligibleForMerge(targetTransaction, transaction) &&
            !isTransactionPendingDelete(transaction) &&
            isMoneyRequestReportEligibleForMerge(
                candidateReport,
                isCandidateAdmin,
                rules,
                getLoginByAccountID(candidateReport.ownerAccountID, personalDetails),
                getLoginByAccountID(candidateReport.managerID, personalDetails),
            )
        );
    });

    // An empty preview only means that nothing is stored on this device yet, so keep the loading state until the server answers
    if (previewData && eligibleTransactions.length === 0) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`, {
        eligibleTransactions,
        isEligibleTransactionsPreview: previewData ? true : null,
    });
}

function getTransactionsForMerging({
    isOffline,
    targetTransaction,
    transactions,
    reportTransactions,
    policy,
    report,
    currentUserLogin,
    currentUserAccountID,
    cardList,
    nonPersonalAndWorkspaceCards,
    rules,
    personalDetails,
    allPolicies,
    allReports,
}: {
    isOffline: boolean;
    targetTransaction: Transaction;
    transactions: OnyxCollection<Transaction>;
    reportTransactions: Transaction[];
    policy: OnyxEntry<Policy>;
    report: OnyxEntry<Report>;
    currentUserLogin: string | undefined;
    currentUserAccountID?: number;
    cardList?: OnyxEntry<CardList>;
    nonPersonalAndWorkspaceCards?: OnyxEntry<CardList>;
    rules: OnyxCollection<Rule>;
    /** The full list is needed because eligibility is checked against a different report owner per candidate transaction. */
    personalDetails: OnyxEntry<PersonalDetailsList>;
    allPolicies?: OnyxCollection<Policy>;
    allReports?: OnyxCollection<Report>;
}) {
    const transactionID = targetTransaction.transactionID;
    if (!transactionID) {
        return;
    }

    // Candidate discovery:
    // - Admins: See expenses from the same submitter across the submitter's open reports and submitted reports pending
    //   final approval that the admin can access, so admins can merge a card and cash expense on different reports.
    // - Managers (non-admin approvers): Limited to same-report transactions on the processing report they triggered
    //   the merge from, as they review one report at a time.
    // - Submitters will see all their editable expenses, including their IOUs/unreported expenses.
    // IOU:
    // - There are no admins/approvers outside of the submitter in these cases, so there’s no consideration for different roles.
    // - The submitter, who is also the admin, will see all their editable expenses, including their IOUs/unreported expenses.
    const isAdmin = isPolicyAdmin(policy, currentUserLogin);
    const isManager = isReportManager(report);

    if (isPaidGroupPolicy(policy) && isManager && !isAdmin && !isCurrentUserSubmitter(report)) {
        const eligibleTransactions = reportTransactions.filter((transaction): transaction is Transaction => {
            if (!transaction || transaction.transactionID === transactionID) {
                return false;
            }

            return areTransactionsEligibleForMerge(targetTransaction, transaction);
        });

        Onyx.merge(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`, {
            eligibleTransactions,
            isEligibleTransactionsPreview: null,
        });
        return;
    }

    // Show the expenses already on the device right away. When online, the server's list replaces them once it arrives.
    getTransactionsForMergingLocally(
        transactionID,
        targetTransaction,
        transactions,
        rules,
        personalDetails,
        allPolicies,
        currentUserLogin,
        allReports,
        isOffline ? undefined : {targetReport: report, currentUserAccountID, cardList, nonPersonalAndWorkspaceCards},
    );
    if (!isOffline) {
        getTransactionsForMergingFromAPI(transactionID);
    }
}

function getOnyxTargetTransactionData({
    translate,
    targetTransaction,
    targetTransactionViolations,
    mergeTransaction,
    targetTransactionThreadReport,
    targetTransactionThreadParentReport,
    iouReportOwnerLogin,
    policy,
    policyTags,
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
}: {
    translate: LocaleContextProps['translate'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    targetTransaction: Transaction;
    targetTransactionViolations: OnyxEntry<TransactionViolations>;
    mergeTransaction: MergeTransaction;
    targetTransactionThreadReport: OnyxEntry<Report>;
    targetTransactionThreadParentReport: OnyxEntry<Report>;
    iouReportOwnerLogin: string | undefined;
    policy: OnyxEntry<Policy>;
    policyTags: OnyxEntry<PolicyTagLists>;
    policyCategories: OnyxEntry<PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    delegateAccountID: number | undefined;
    reportPolicyTags: OnyxEntry<PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<Rule>;
}) {
    let data: UpdateMoneyRequestData<UpdateMoneyRequestDataKeys>;
    const isUnreportedExpense = !mergeTransaction.reportID || mergeTransaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;

    // Compare mergeTransaction with targetTransaction and remove fields with same values
    const targetTransactionDetails = getTransactionDetails(targetTransaction);
    const filteredTransactionChanges = Object.fromEntries(
        Object.entries(mergeTransaction).filter(([key, mergeValue]) => {
            const field = DERIVED_MERGE_FIELDS.find((derivedField) => derivedField === key);
            if (!field) {
                return false;
            }

            const targetValue = getMergeFieldValue(targetTransactionDetails, targetTransaction, field);

            return !deepEqual(mergeValue, targetValue);
        }),
    );
    filteredTransactionChanges.comment = filteredTransactionChanges.description;
    const shouldBuildOptimisticModifiedExpenseReportAction = false;

    if (isUnreportedExpense) {
        data = getUpdateTrackExpenseParams({
            translate,
            transactionID: targetTransaction.transactionID,
            transaction: targetTransaction,
            transactionThread: targetTransactionThreadReport,
            transactionThreadParentReport: targetTransactionThreadParentReport,
            transactionChanges: filteredTransactionChanges,
            policy,
            delegateAccountID,
            currencyContext: {getCurrencyDecimals, getCurrencySymbol},
            rules,
            shouldBuildOptimisticModifiedExpenseReportAction,
        });
    } else {
        data = getUpdateMoneyRequestParams({
            translate,
            isVendorMatchingBetaEnabled,
            transactionID: targetTransaction.transactionID,
            transaction: targetTransaction,
            transactionThreadReport: targetTransactionThreadReport,
            iouReport: targetTransactionThreadParentReport,
            iouReportOwnerLogin,
            transactionChanges: filteredTransactionChanges,
            policy,
            policyTagList: policyTags,
            reportPolicyTags,
            policyCategories,
            violations: targetTransactionViolations ?? [],
            shouldBuildOptimisticModifiedExpenseReportAction,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            isTrackIntentUser,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
        });
    }

    const onyxData = data.onyxData;
    const targetTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}` as const;

    const optimisticReceipt = {
        // Clear the old count so it does not describe the newly chosen receipt.
        receipt: mergeTransaction.receipt ? {pageCount: null, ...mergeTransaction.receipt} : null,
    };
    onyxData.optimisticData?.push({onyxMethod: Onyx.METHOD.MERGE, key: targetTransactionKey, value: optimisticReceipt});
    // The builder's failure data only reverts what the builder wrote, so the writes added here need their own.
    onyxData.failureData?.push({onyxMethod: Onyx.METHOD.MERGE, key: targetTransactionKey, value: getTransactionRevertValues(targetTransaction, optimisticReceipt)});

    // getUpdateMoneyRequestParams currently derives optimistic distance data from transaction.routes.
    // In the merge flow, the selected merchant determines waypoints/customUnit => we can optimistic distance data from the selected merchant's waypoints/customUnit instead of transaction.routes
    if (isDistanceRequest(targetTransaction)) {
        const optimisticDistance = {
            comment: {
                waypoints: mergeTransaction.waypoints ?? null,
                customUnit: mergeTransaction.customUnit ?? null,
                ...(mergeTransaction.odometerStart !== undefined && {odometerStart: mergeTransaction.odometerStart}),
                ...(mergeTransaction.odometerEnd !== undefined && {odometerEnd: mergeTransaction.odometerEnd}),
                ...(mergeTransaction.odometerStartImage !== undefined && {odometerStartImage: mergeTransaction.odometerStartImage}),
                ...(mergeTransaction.odometerEndImage !== undefined && {odometerEndImage: mergeTransaction.odometerEndImage}),
            },
            routes: mergeTransaction.routes ?? null,
            iouRequestType: mergeTransaction.iouRequestType ?? targetTransaction.iouRequestType ?? null,
        };
        onyxData.optimisticData?.push({onyxMethod: Onyx.METHOD.MERGE, key: targetTransactionKey, value: optimisticDistance});
        onyxData.failureData?.push({onyxMethod: Onyx.METHOD.MERGE, key: targetTransactionKey, value: getTransactionRevertValues(targetTransaction, optimisticDistance)});
    }

    return onyxData;
}

type MergeTransactionRequestParams = {
    translate: LocaleContextProps['translate'];
    mergeTransactionID: string;
    mergeTransaction: MergeTransaction;
    targetTransaction: Transaction;
    allTransactionViolations: OnyxCollection<TransactionViolations>;
    sourceTransaction: Transaction;
    transactionsOfDeletableReportCollection: Record<string, Transaction>;
    targetTransactionThreadReport: OnyxEntry<Report>;
    targetTransactionThreadParentReport: OnyxEntry<Report>;
    iouReportOwnerLogin: string | undefined;
    policy: OnyxEntry<Policy>;
    policyTags: OnyxEntry<PolicyTagLists>;
    policyCategories: OnyxEntry<PolicyCategories>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    isASAPSubmitBetaEnabled: boolean;
    delegateAccountID: number | undefined;
    selfDMReport: OnyxEntry<Report>;
    selfDMReportActions: OnyxEntry<ReportActions>;
    reportPolicyTags: OnyxEntry<PolicyTagLists>;
    isTrackIntentUser: boolean | undefined;
    sourceTransactionThreadReportActions: OnyxEntry<ReportActions>;
    sourceIOUAction: OnyxEntry<ReportAction>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    sourceIOUActionThreadReport: OnyxEntry<Report>;
    sourceActionIOUReport: OnyxEntry<Report>;
    sourceActionChatReport: OnyxEntry<Report>;
    rules: OnyxCollection<Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    isSourceActionIOUReportArchived: boolean;
};
/**
 * Merges two transactions by updating the target transaction with selected fields and deleting the source transaction.
 *
 * Vocabulary for this flow:
 * - targetTransaction: The expense that survives; its transactionID is kept after the merge.
 * - sourceTransaction: The expense that is deleted as part of the merge.
 * - mergeTransaction: The user's merge choices (amount, currency, merchant, etc.), not a third expense.
 * - mergeTransaction.reportID: The destination report the user chose; the merged expense ends up here.
 */
function mergeTransactionRequest({
    translate,
    mergeTransactionID,
    mergeTransaction,
    targetTransaction,
    sourceTransaction,
    transactionsOfDeletableReportCollection,
    targetTransactionThreadReport,
    targetTransactionThreadParentReport,
    iouReportOwnerLogin,
    allTransactionViolations,
    policy,
    policyTags,
    policyCategories,
    currentUserAccountIDParam,
    currentUserEmailParam,
    isASAPSubmitBetaEnabled,
    delegateAccountID,
    selfDMReport,
    selfDMReportActions,
    reportPolicyTags,
    isTrackIntentUser,
    sourceTransactionThreadReportActions,
    sourceIOUAction,
    getCurrencyDecimals,
    getCurrencySymbol,
    sourceIOUActionThreadReport,
    sourceActionIOUReport,
    sourceActionChatReport,
    rules,
    isVendorMatchingBetaEnabled,
    isSourceActionIOUReportArchived,
}: MergeTransactionRequestParams) {
    // For both unreported expenses and expense reports, negate the display amount when storing
    // This preserves the user's chosen sign while following the storage convention
    const finalAmount = -mergeTransaction.amount;

    // Call the merge transaction action
    const params: MergeTransactionParams = {
        transactionID: mergeTransaction.targetTransactionID,
        transactionIDList: [mergeTransaction.sourceTransactionID],
        created: mergeTransaction.created,
        merchant: mergeTransaction.merchant,
        amount: finalAmount,
        currency: mergeTransaction.currency,
        category: mergeTransaction.category,
        comment: JSON.stringify({
            ...targetTransaction.comment,
            comment: mergeTransaction.description,
            customUnit: mergeTransaction.customUnit,
            waypoints: mergeTransaction.waypoints ?? null,
            attendees: mergeTransaction.attendees && normalizeAttendeesForAPI(mergeTransaction.attendees),
            originalTransactionID: mergeTransaction.originalTransactionID,
            ...(mergeTransaction.odometerStart !== undefined && {odometerStart: mergeTransaction.odometerStart}),
            ...(mergeTransaction.odometerEnd !== undefined && {odometerEnd: mergeTransaction.odometerEnd}),
            ...(mergeTransaction.odometerStartImage !== undefined && {odometerStartImage: mergeTransaction.odometerStartImage}),
            ...(mergeTransaction.odometerEndImage !== undefined && {odometerEndImage: mergeTransaction.odometerEndImage}),
        }),
        billable: mergeTransaction.billable,
        reimbursable: mergeTransaction.reimbursable,
        tag: mergeTransaction.tag,
        taxCode: resolveCurrentTaxCode(policy, mergeTransaction.taxCode),
        taxPolicyID: mergeTransaction.taxPolicyID,
        receiptID: mergeTransaction.receipt?.receiptID,
        reportID: mergeTransaction.reportID,
    };
    const onyxTargetTransactionData = getOnyxTargetTransactionData({
        translate,
        isVendorMatchingBetaEnabled,
        targetTransaction,
        targetTransactionViolations: allTransactionViolations?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS + targetTransaction.transactionID] ?? [],
        mergeTransaction,
        targetTransactionThreadReport,
        targetTransactionThreadParentReport,
        iouReportOwnerLogin,
        policy,
        policyTags,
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
    });

    // Optimistic delete the source transaction and also delete its report if it was a single expense report
    const isUnreportedSourceTransaction = sourceTransaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const selfDMReportID = selfDMReport?.reportID;

    const sourceTransactionOptimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    const sourceTransactionSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const sourceTransactionFailureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    if (!isUnreportedSourceTransaction || !selfDMReportID) {
        const optimisticSourceTransactionData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> = {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`,
            value: null,
        };
        // Requests queued earlier have finished by now, so the pending state in this copy is stale.
        const failureSourceTransactionData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> = {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`,
            value: {...sourceTransaction, pendingAction: null, pendingFields: null},
        };

        const transactionToDelete = mergeTransaction.reportID === targetTransaction.reportID ? sourceTransaction : targetTransaction;
        const transactionsOfDeletableReport = Object.values(transactionsOfDeletableReportCollection);
        const deletableReport = getReportOrDraftReport({reportID: transactionToDelete.reportID, reportDraft: {}});
        const reportPreviewActionIDOfDeletableReport = deletableReport?.parentReportActionID;
        const optimisticReportDeletionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> =
            transactionsOfDeletableReport.length === 1
                ? [
                      {
                          onyxMethod: Onyx.METHOD.SET,
                          key: `${ONYXKEYS.COLLECTION.REPORT}${transactionToDelete.reportID}`,
                          value: null,
                      },
                  ]
                : [];

        const failureReportDeletionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> =
            transactionsOfDeletableReport.length === 1
                ? [
                      {
                          onyxMethod: Onyx.METHOD.SET,
                          key: `${ONYXKEYS.COLLECTION.REPORT}${transactionToDelete.reportID}`,
                          value: deletableReport ?? null,
                      },
                  ]
                : [];

        if (reportPreviewActionIDOfDeletableReport && transactionsOfDeletableReport.length === 1) {
            optimisticReportDeletionData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${deletableReport?.parentReportID}`,
                value: {
                    [reportPreviewActionIDOfDeletableReport]: null,
                },
            });

            failureReportDeletionData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${deletableReport?.parentReportID}`,
                value: {
                    [reportPreviewActionIDOfDeletableReport]: getReportAction(deletableReport?.parentReportID, deletableReport?.parentReportActionID),
                },
            });
        }
        const iouActionOfSourceTransaction = getIOUActionForReportID(sourceTransaction.reportID, sourceTransaction.transactionID);
        const optimisticSourceReportActionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = iouActionOfSourceTransaction
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceTransaction.reportID}`,
                      value: {
                          [iouActionOfSourceTransaction.reportActionID]: {
                              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                          },
                      },
                  },
              ]
            : [];
        const successSourceReportActionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = iouActionOfSourceTransaction
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceTransaction.reportID}`,
                      value: {
                          [iouActionOfSourceTransaction.reportActionID]: {
                              pendingAction: null,
                          },
                      },
                  },
              ]
            : [];

        const failureSourceReportActionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = iouActionOfSourceTransaction
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceTransaction.reportID}`,
                      value: {
                          [iouActionOfSourceTransaction.reportActionID]: {
                              pendingAction: null,
                          },
                      },
                  },
              ]
            : [];

        // Only clear the transaction thread report if we select the target report for merging
        if (mergeTransaction.reportID === targetTransaction.reportID) {
            const sourceTransactionThreadReportID = sourceIOUAction?.childReportID;
            const shouldDeleteTransactionThread = !!sourceTransactionThreadReportID;
            const cleanUpSourceTransactionThreadReportOnyxData = getCleanUpTransactionThreadReportOnyxData({
                transactionThreadID: sourceTransactionThreadReportID,
                shouldDeleteTransactionThread,
                reportAction: sourceIOUAction,
                currentUserAccountID: currentUserAccountIDParam,
                iouReport: sourceActionIOUReport,
                chatReport: sourceActionChatReport,
                isArchivedIOUReport: isSourceActionIOUReportArchived,
                transactionThread: sourceIOUActionThreadReport,
                transactionThreadReportActionsParam: sourceTransactionThreadReportActions,
            });
            optimisticSourceReportActionData.push(...cleanUpSourceTransactionThreadReportOnyxData.optimisticData);
            successSourceReportActionData.push(...cleanUpSourceTransactionThreadReportOnyxData.successData);
            failureSourceReportActionData.push(...cleanUpSourceTransactionThreadReportOnyxData.failureData);
        }

        // Optimistic data
        sourceTransactionOptimisticData.push(optimisticSourceTransactionData, ...optimisticReportDeletionData, ...optimisticSourceReportActionData);
        // Failure data
        sourceTransactionFailureData.push(failureSourceTransactionData, ...failureReportDeletionData, ...failureSourceReportActionData);
        // Success data
        sourceTransactionSuccessData.push(...successSourceReportActionData);
    } else {
        const whisperAction = getTrackExpenseActionableWhisper(sourceTransaction.transactionID, selfDMReportID, selfDMReportActions);
        const sourceIouAction = getIOUActionForReportID(selfDMReportID, sourceTransaction.transactionID);
        const actionableWhisperReportActionID = whisperAction?.reportActionID;

        if (!sourceIouAction) {
            Log.warn("Can't find the iouAction for the transaction in the selfDM report.");
        } else {
            const {optimisticData, successData, failureData} = getDeleteTrackExpenseInformation({
                chatReport: selfDMReport,
                transactionID: sourceTransaction.transactionID,
                reportAction: sourceIouAction,
                isChatReportArchived: false,
                currentUserAccountID: currentUserAccountIDParam,
                transactionThreadReportActions: sourceTransactionThreadReportActions,
                actionableWhisperReportActionID,
                resolution: CONST.REPORT.ACTIONABLE_TRACK_EXPENSE_WHISPER_RESOLUTION.NOTHING,
                shouldRemoveIOUTransaction: false,
                transactionThread: sourceIOUActionThreadReport,
            });

            sourceTransactionOptimisticData.push(...optimisticData);
            sourceTransactionSuccessData.push(...successData);
            sourceTransactionFailureData.push(...failureData);
        }
    }
    // Optimistic delete the merge transaction
    const optimisticMergeTransactionData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.MERGE_TRANSACTION> = {
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`,
        value: null,
    };

    // Optimistic delete duplicated transaction violations
    const optimisticTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [targetTransaction.transactionID, sourceTransaction.transactionID].map(
        (id) => {
            const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}` as const;

            // The target's violations were already recalculated for the merged values. Rebuilding them from the
            // pre-merge violations would bring back ones that no longer apply, e.g. "Multiple attendees required".
            const recalculatedViolations = onyxTargetTransactionData.optimisticData?.findLast(
                (update): update is Extract<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>, {onyxMethod: typeof Onyx.METHOD.SET | typeof Onyx.METHOD.MERGE}> =>
                    update.key === violationsKey && (update.onyxMethod === Onyx.METHOD.SET || update.onyxMethod === Onyx.METHOD.MERGE),
            )?.value;
            const violations = recalculatedViolations ?? allTransactionViolations?.[violationsKey] ?? [];

            return {
                onyxMethod: Onyx.METHOD.MERGE,
                key: violationsKey,
                value: violations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION),
            };
        },
    );
    const failureTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [targetTransaction.transactionID, sourceTransaction.transactionID].map(
        (id) => {
            const violations = allTransactionViolations?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS + id] ?? [];

            return {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`,
                value: violations,
            };
        },
    );

    const optimisticData: Array<OnyxUpdate<UpdateMoneyRequestDataKeys | typeof ONYXKEYS.COLLECTION.MERGE_TRANSACTION>> = [
        ...(onyxTargetTransactionData.optimisticData ?? []),
        optimisticMergeTransactionData,
        ...optimisticTransactionViolations,
        ...sourceTransactionOptimisticData,
    ];

    const failureData: Array<OnyxUpdate<UpdateMoneyRequestDataKeys>> = [...(onyxTargetTransactionData.failureData ?? []), ...failureTransactionViolations, ...sourceTransactionFailureData];

    const successData: Array<OnyxUpdate<UpdateMoneyRequestDataKeys>> = [];
    successData.push(...sourceTransactionSuccessData);
    successData.push(...(onyxTargetTransactionData.successData ?? []));

    // User picked a destination report other than the target expense's current report (e.g. the source report).
    // Move the surviving expense (targetTransaction) onto mergeTransaction.reportID.
    if (mergeTransaction.reportID !== targetTransaction.reportID) {
        const newIOUAction = buildOptimisticIOUReportAction({
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount: mergeTransaction.amount,
            currency: mergeTransaction.currency,
            comment: mergeTransaction.description,
            participants: [],
            transactionID: mergeTransaction.targetTransactionID,
            iouReportID: mergeTransaction.reportID,
            delegateAccountIDParam: delegateAccountID,
            getCurrencyDecimals,
        });

        // IOU action for the surviving expense on its original report (not on mergeTransaction.reportID yet).
        const targetIOUActionOnOriginalReport = getIOUActionForReportID(targetTransaction.reportID, targetTransaction.transactionID);
        const targetTransactionThreadReportID = targetIOUActionOnOriginalReport?.childReportID;

        if (targetTransactionThreadReportID) {
            // Reattach the transaction thread to the new IOU action on the destination report.
            newIOUAction.childReportID = targetTransactionThreadReportID;
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${targetTransactionThreadReportID}`,
                value: {
                    parentReportID: mergeTransaction.reportID,
                    parentReportActionID: newIOUAction.reportActionID,
                },
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${targetTransactionThreadReportID}`,
                value: {
                    parentReportID: targetTransaction.reportID,
                    parentReportActionID: targetIOUActionOnOriginalReport.reportActionID,
                },
            });
        }

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mergeTransaction.reportID}`,
            value: {
                [newIOUAction.reportActionID]: newIOUAction,
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mergeTransaction.reportID}`,
            value: {
                [newIOUAction.reportActionID]: {pendingAction: null},
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mergeTransaction.reportID}`,
            value: {
                [newIOUAction.reportActionID]: null,
            },
        });

        // Remove the surviving expense's IOU action from its original report so it does not
        // appear in both reports during offline/optimistic state.
        if (targetIOUActionOnOriginalReport) {
            const targetIOUAction = targetIOUActionOnOriginalReport;
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetTransaction.reportID}`,
                value: {
                    [targetIOUAction.reportActionID]: null,
                },
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetTransaction.reportID}`,
                value: {
                    [targetIOUAction.reportActionID]: targetIOUAction,
                },
            });
        }

        params.createdIOUReportActionID = newIOUAction.reportActionID;
    }

    API.write(WRITE_COMMANDS.MERGE_TRANSACTION, params, {optimisticData, failureData, successData});
}

export {
    areTransactionsEligibleForMerge,
    selectTransactionToMerge,
    setupMergeTransactionData,
    setupMergeTransactionDataAndNavigate,
    setMergeTransactionKey,
    getTransactionsForMerging,
    mergeTransactionRequest,
};
