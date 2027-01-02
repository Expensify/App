import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorObject, getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {isLocalFile} from '@libs/fileDownload/FileUtils';
import type {MinimalTransaction} from '@libs/Formula';
import {updateIOUOwnerAndTotal} from '@libs/IOUUtils';
import {translateLocal} from '@libs/Localize';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import {rand64} from '@libs/NumberUtils';
import {buildPersonalDetailsUpdate} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getDistanceRateCustomUnit, getReimbursementChoice, hasDependentTags, isGroupPolicy} from '@libs/PolicyUtils';
import ReceiptStorage from '@libs/ReceiptStorage';
import {getOriginalMessage, getReportActionHtml, getReportActionText, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {getReportTransactions} from '@libs/ReportTransactions';
import type {OptimisticChatReport, OptimisticCreatedReportAction, OptimisticIOUReportAction, ReportStateAndStatus} from '@libs/ReportUtils';
import {
    buildOptimisticAddCommentReportAction,
    buildOptimisticChatReport,
    buildOptimisticExpenseReport,
    buildOptimisticIOUReport,
    buildOptimisticIOUReportAction,
    buildOptimisticMoneyRequestEntities,
    buildOptimisticReportPreview,
    computeOptimisticReportNameWithMetadata,
    generateReportID,
    getChatByParticipants,
    getFinalizedDeferredBatchReportState,
    getNewestOutstandingReportForUser,
    getOutstandingChildRequest,
    getReimbursableTotal,
    getUnheldReimbursableTotal,
    hasViolations as hasViolationsReportUtils,
    isDeprecatedGroupDM,
    isExpenseOrBillReport,
    isExpenseReport,
    isGroupChat,
    isInvoiceReport as isInvoiceReportReportUtils,
    isMoneyRequestReport,
    isOneTransactionReport,
    isPolicyExpenseChat as isPolicyExpenseChatReportUtil,
    isReportTotalPending,
    isSelfDM,
    shouldCreateNewMoneyRequestReport as shouldCreateNewMoneyRequestReportReportUtils,
    updateReportPreview,
} from '@libs/ReportUtils';
import {
    buildOptimisticTransaction,
    getAmount,
    getCurrency,
    hasAppliedCommuterExclusion,
    hasSubmissionBlockingViolationInReport,
    isDistanceRequest as isDistanceRequestTransactionUtils,
    isManualDistanceRequest as isManualDistanceRequestTransactionUtils,
    isOdometerDistanceRequest as isOdometerDistanceRequestTransactionUtils,
    isPerDiemRequest as isPerDiemRequestTransactionUtils,
    isScanRequest as isScanRequestTransactionUtils,
    isTimeRequest as isTimeRequestTransactionUtils,
} from '@libs/TransactionUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import {buildOptimisticPolicyRecentlyUsedTags} from '@userActions/Policy/Tag';

import type {IOUAction, IOUActionParams} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Attendee, Participant} from '@src/types/onyx/IOU';
import type {ErrorFields, Errors, PendingAction, PendingFields} from '@src/types/onyx/OnyxCommon';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Unit} from '@src/types/onyx/Policy';
import type {ReportNextStep} from '@src/types/onyx/Report';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {OnyxData} from '@src/types/onyx/Request';
import type {Receipt, TransactionChanges, TransactionCommentVendor, TransactionCustomUnit, WaypointCollection} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry, OnyxInputValue, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {fastMerge} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type {NewTransactionFlagScope} from './PendingNewTransactions';
import type {ReplaceReceiptRetryParams} from './Receipt';
import type {StartSplitBilActionParams} from './Split';
import type BasePolicyParams from './types/BasePolicyParams';
import type BaseTransactionParams from './types/BaseTransactionParams';
import type {CreateTrackExpenseParams, TrackExpenseRetryParams} from './types/CreateTrackExpenseParams';
import type RequestMoneyParticipantParams from './types/RequestMoneyParticipantParams';
import type {GPSPoint} from './types/TrackExpenseTransactionParams';

import {getAllPersonalDetails, getAllReportActionsFromIOU, getAllReportNameValuePairs, getAllReports} from './index';
import {buildNewTransactionFlagForReportTable, wasReportShowingRowsWhenActionBegan} from './PendingNewTransactions';
import {getSearchOnyxUpdate} from './SearchUpdate';

// These edits cannot affect any report formula token. Every caller passes `comment` as the description text. All other
// keys must still recalculate, including distance inputs and merchant changes that can make a partial transaction complete.
const NON_FORMULA_TRANSACTION_FIELDS = new Set<string>(['category', 'tag', 'comment', 'billable', 'attendees', 'taxAmount', 'taxCode', 'taxValue'] satisfies Array<keyof TransactionChanges>);

type OneOnOneIOUReport = OnyxTypes.Report | undefined | null;

type BuildOnyxDataForMoneyRequestKeys =
    | typeof ONYXKEYS.COLLECTION.REPORT
    | typeof ONYXKEYS.COLLECTION.TRANSACTION
    | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
    | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
    | typeof ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
    | typeof ONYXKEYS.RECENTLY_USED_CURRENCIES
    | typeof ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS
    | typeof ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_DESTINATIONS
    | typeof ONYXKEYS.PERSONAL_DETAILS_LIST
    | typeof ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING
    | typeof ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE
    | typeof ONYXKEYS.COLLECTION.SNAPSHOT
    | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS
    | typeof ONYXKEYS.REUSABLE_DISTANCE_ROUTES;

type MoneyRequestInformation = {
    payerAccountID: number;
    payerEmail: string;
    iouReport: OnyxTypes.Report;
    chatReport: OnyxTypes.Report;
    transaction: OnyxTypes.Transaction;
    iouAction: OptimisticIOUReportAction;
    createdChatReportActionID?: string;
    createdIOUReportActionID?: string;
    reportPreviewAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>;
    transactionThreadReportID?: string;
    createdReportActionIDForThread: string | undefined;
    onyxData: OnyxData<BuildOnyxDataForMoneyRequestKeys>;
    billable?: boolean;
    reimbursable?: boolean;
};

type RequestMoneyTransactionParams = Omit<BaseTransactionParams, 'comment'> & {
    attendees?: Attendee[];
    vendor?: TransactionCommentVendor;
    actionableWhisperReportActionID?: string;
    linkedTrackedExpenseReportAction?: OnyxTypes.ReportAction;
    linkedTrackedExpenseReportID?: string;
    receipt?: Receipt;
    /**
     * Overrides the state carried on `receipt` when the caller derives it at submit time. The Scan confirmation does,
     * because a receipt validated before the user finished typing carries a state that is a field behind.
     */
    receiptState?: ValueOf<typeof CONST.IOU.RECEIPT_STATE>;
    waypoints?: WaypointCollection;
    comment?: string;
    originalTransactionID?: string;
    isTestDrive?: boolean;
    source?: string;
    pendingAction?: PendingAction;
    pendingFields?: PendingFields<string>;
    distance?: number;
    isLinkedTrackedExpenseReportArchived?: boolean;
    customUnit?: TransactionCustomUnit;
    odometerStart?: number;
    odometerEnd?: number;
    odometerUnit?: Unit;

    /** Transaction type (e.g., 'time' for time tracking expenses) */
    type?: ValueOf<typeof CONST.TRANSACTION.TYPE>;

    /** Number of hours for time tracking expenses */
    count?: number;

    /** Hourly rate in cents. Use convertToBackendAmount() to convert from policy rate (which is stored as a float) */
    rate?: number;

    /** Unit for time tracking (e.g., 'h' for hours) */
    unit?: ValueOf<typeof CONST.TIME_TRACKING.UNIT>;

    /** Whether this is a selfDM split transaction */
    isSelfDMSplit?: boolean;

    /** The selfDM report ID for split transactions */
    selfDMReportID?: string;
};

type RequestMoneyInformation = {
    report: OnyxEntry<OnyxTypes.Report>;
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    /** Carried from an earlier batch iteration so later items update the same preview before Onyx flushes. */
    existingReportPreviewAction?: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
    participantParams: RequestMoneyParticipantParams;
    policyParams?: BasePolicyParams;
    gpsPoint?: GPSPoint;
    action?: IOUAction;
    transactionParams: RequestMoneyTransactionParams;
    newReportTotal?: number;
    newReimbursableTotal?: number;
    newNonReimbursableTotal?: number;
    newUnheldReimbursableTotal?: number;
    isRetry?: boolean;
    shouldPlaySound?: boolean;
    /** Retry-path cleanup only; the action itself never reads this. */
    draftTransactionIDs?: string[];
    optimisticChatReportID?: string;
    optimisticCreatedReportActionID?: string;
    optimisticIOUCreatedReportActionID?: string;
    optimisticIOUReportID?: string;
    optimisticReportPreviewActionID?: string;
    optimisticTransactionID?: string;
    currentReportActionID?: string;
    existingTransactionThreadReportID?: string;

    /** The report already counts this transaction, so its totals and transaction count are not recalculated. */
    isTransactionAlreadyOnReport?: boolean;
    shouldGenerateTransactionThreadReport: boolean;
    isASAPSubmitBetaEnabled: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    existingTransactionDraft: OnyxEntry<OnyxTypes.Transaction>;
    existingTransaction?: OnyxEntry<OnyxTypes.Transaction>;
    isSelfTourViewed: boolean;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    shouldDeferAutoSubmit?: boolean;
    newTransactionFlagScope?: NewTransactionFlagScope;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;
    isVendorMatchingBetaEnabled: boolean | undefined;

    // Optional only because createTransaction (MoneyRequest.ts), IOUAmountSubmission, SubmitDetailsPage, Duplicate.ts and the receipt retry
    // don't pass them yet. They are migrated in https://github.com/Expensify/App/issues/66522, after which these become required.
    /** Report actions of the chat report of `report` */
    parentChatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;

    /** Report actions of the participant's existing chat, which is their workspace chat or the 1:1 chat found by `getChatByParticipants` */
    participantChatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;

    /** The chat `participantChatReportActions` belong to. They are ignored when the expense goes to another chat */
    participantChatReportID?: string;

    /** The current user, shown as the sender of the new expense in search results. Remove optional when all callers pass it. Tracked in https://github.com/Expensify/App/issues/108340 */
    currentUserPersonalDetails?: CurrentUserPersonalDetails;
};

type MoneyRequestInformationParams = {
    parentChatReport: OnyxEntry<OnyxTypes.Report>;
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    /** Carried from an earlier batch iteration so later items update the same preview before Onyx flushes. */
    existingReportPreviewAction?: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
    transactionParams: RequestMoneyTransactionParams;
    participantParams: RequestMoneyParticipantParams;
    policyParams?: BasePolicyParams;
    moneyRequestReportID?: string;
    existingTransactionID?: string;
    optimisticTransactionID?: string;
    existingTransaction?: OnyxEntry<OnyxTypes.Transaction>;
    retryParams?: StartSplitBilActionParams | CreateTrackExpenseParams | RequestMoneyInformation | ReplaceReceiptRetryParams;
    newReportTotal?: number;
    newReimbursableTotal?: number;
    newNonReimbursableTotal?: number;
    newUnheldReimbursableTotal?: number;

    /** The change in the report total belongs to held expenses, so the unheld totals stay the same. */
    isReportTotalChangeOnHold?: boolean;
    testDriveCommentReportActionID?: string;
    optimisticChatReportID?: string;
    optimisticCreatedReportActionID?: string;
    optimisticIOUCreatedReportActionID?: string;
    optimisticIOUReportID?: string;
    optimisticReportPreviewActionID?: string;
    shouldGenerateTransactionThreadReport?: boolean;
    isSplitExpense?: boolean;
    /** Existing split edits do not add rows or advance report activity. */
    isEditingExistingSplit?: boolean;
    isReverseSplitOperation?: boolean;
    shouldFlagNewTransactionForReportTable: boolean;
    newTransactionFlagScope?: NewTransactionFlagScope;
    action?: IOUAction;
    currentReportActionID?: string;

    /** Reuses this thread so a retry lands on the records the first attempt created. */
    existingTransactionThreadReportID?: string;

    /** The report already counts this transaction, so its totals and transaction count are not recalculated. */
    isTransactionAlreadyOnReport?: boolean;
    isASAPSubmitBetaEnabled: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;
    /** Report actions of `parentChatReport` */
    parentChatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;
    /** Report actions of the participant's existing chat, which is their policy expense chat or the 1:1 chat found by `getChatByParticipants` */
    participantChatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;
    /** The chat `participantChatReportActions` belong to. They are ignored when the expense goes to another chat */
    participantChatReportID?: string;
    /** Keeps a newly created optimistic expense report open when auto-submit is deferred for a batch item. */
    shouldDeferAutoSubmit?: boolean;

    /** The current user, shown as the sender of the new expense in search results. Remove optional when all callers pass it. Tracked in https://github.com/Expensify/App/issues/108340 */
    currentUserPersonalDetails?: CurrentUserPersonalDetails;
};

type MoneyRequestOptimisticParams = {
    chat: {
        report: OnyxTypes.OnyxInputOrEntry<OnyxTypes.Report>;
        createdAction: OptimisticCreatedReportAction;
        reportPreviewAction: ReportAction;
    };
    iou: {
        report: OnyxTypes.Report;
        createdAction: OptimisticCreatedReportAction;
        action: OptimisticIOUReportAction;
    };
    transactionParams: {
        transaction: OnyxTypes.Transaction;
        transactionThreadReport?: OptimisticChatReport | null;
        transactionThreadCreatedReportAction: OptimisticCreatedReportAction | null;
    };
    policyRecentlyUsed: {
        categories?: string[];
        tags?: OnyxTypes.RecentlyUsedTags;
        currencies?: string[];
        destinations?: string[];
    };
    personalDetailListAction?: OnyxTypes.PersonalDetailsList;
    nextStep?: ReportNextStep | null;
    testDriveCommentReportActionID?: string;
};

type BuildOnyxDataForMoneyRequestParams = {
    isNewChatReport: boolean;
    shouldCreateNewMoneyRequestReport: boolean;
    isOneOnOneSplit?: boolean;
    isEditingExistingSplit?: boolean;
    isReverseSplitOperation?: boolean;
    existingTransactionThreadReportID?: string;
    policyParams?: BasePolicyParams;
    optimisticParams: MoneyRequestOptimisticParams;
    retryParams?: StartSplitBilActionParams | CreateTrackExpenseParams | RequestMoneyInformation | ReplaceReceiptRetryParams;
    participant?: Participant;
    shouldGenerateTransactionThreadReport?: boolean;
    isASAPSubmitBetaEnabled: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    transactionViolations?: OnyxCollection<OnyxTypes.TransactionViolations>;
    hasViolations: boolean;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    delegateAccountID: number | undefined;
    personalDetails?: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    /** Whether this is a selfDM split transaction */
    isSelfDMSplit?: boolean;
    /** The selfDM report ID for split transactions */
    selfDMReportID?: string;
    shouldFlagNewTransactionForReportTable: boolean;
    newTransactionFlagScope?: NewTransactionFlagScope;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;
    /** Restores the report state in failureData when the final batch item transitions it out of OPEN and fails. */
    previousIOUReportState?: ReportStateAndStatus;

    /** The current user, shown as the sender of the new expense in search results. Optional because completeSplitBill, createSplitsAndOnyxData and getPerDiemExpenseInformation do not pass it yet. */
    currentUserPersonalDetails?: CurrentUserPersonalDetails;
};

type BuildOnyxDataForTestDriveIOUParams = {
    transaction: OnyxTypes.Transaction;
    iouOptimisticParams: MoneyRequestOptimisticParams['iou'];
    chatOptimisticParams: MoneyRequestOptimisticParams['chat'];
    testDriveCommentReportActionID?: string;
    currentUserAccountIDParam: number;
    delegateAccountID: number | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
};

function buildMinimalTransactionForFormula(
    transactionID: string,
    reportID: string,
    created?: string,
    amount?: number,
    currency?: string,
    merchant?: string,
): Record<string, MinimalTransaction> {
    return {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- A split can lack a date or merchant, but report formulas still require a full transaction type.
        [transactionID]: {
            transactionID,
            reportID,
            created,
            amount,
            currency,
            merchant,
        } as MinimalTransaction,
    };
}

function getReportPreviewReportAction(
    chatReportID: string | undefined,
    iouReportID: string | undefined,
    chatReportActions?: OnyxEntry<OnyxTypes.ReportActions>,
): OnyxInputValue<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>> {
    const reportActions = chatReportActions ?? getAllReportActionsFromIOU()?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`] ?? {};

    // Find the report preview action from the chat report
    return (
        Object.values(reportActions).find(
            (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> =>
                reportAction && isReportPreviewAction(reportAction) && getOriginalMessage(reportAction)?.linkedReportID === iouReportID,
        ) ?? null
    );
}

function getReceiptError(
    receipt: OnyxEntry<Receipt>,
    filename?: string,
    isScanRequest = true,
    errorKey?: number,
    action?: IOUActionParams,
    retryParams?: StartSplitBilActionParams | CreateTrackExpenseParams | RequestMoneyInformation | ReplaceReceiptRetryParams | TrackExpenseRetryParams,
): Errors | ErrorFields {
    const formattedRetryParams = typeof retryParams === 'string' ? retryParams : JSON.stringify(retryParams);

    return isEmptyObject(receipt) || !isScanRequest
        ? getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage', errorKey)
        : getMicroSecondOnyxErrorObject(
              {
                  error: CONST.IOU.RECEIPT_ERROR,
                  source: receipt.source?.toString() ?? '',
                  filename: filename ?? '',
                  action: action ?? '',
                  retryParams: formattedRetryParams,
              },
              errorKey,
          );
}

function buildOnyxDataForTestDriveIOU(
    testDriveIOUParams: BuildOnyxDataForTestDriveIOUParams,
): OnyxData<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT> {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT>> = [];

    const optimisticIOUReportAction = buildOptimisticIOUReportAction({
        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
        amount: testDriveIOUParams.transaction.amount,
        currency: testDriveIOUParams.transaction.currency,
        comment: testDriveIOUParams.transaction.comment?.comment ?? '',
        participants: testDriveIOUParams.transaction.participants ?? [],
        paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
        iouReportID: testDriveIOUParams.iouOptimisticParams.report.reportID,
        transactionID: testDriveIOUParams.transaction.transactionID,
        reportActionID: testDriveIOUParams.iouOptimisticParams.action.reportActionID,
        delegateAccountIDParam: testDriveIOUParams.delegateAccountID,
        getCurrencyDecimals: testDriveIOUParams.getCurrencyDecimals,
    });
    const text = translateLocal('testDrive.employeeInviteMessage', getAllPersonalDetails()?.[testDriveIOUParams.currentUserAccountIDParam]?.firstName ?? '');
    const textComment = buildOptimisticAddCommentReportAction({
        text,
        actorAccountID: testDriveIOUParams.currentUserAccountIDParam,
        reportActionID: testDriveIOUParams.testDriveCommentReportActionID,
        delegateAccountIDParam: testDriveIOUParams.delegateAccountID,
    });
    textComment.reportAction.created = DateUtils.subtractMillisecondsFromDateTime(testDriveIOUParams.iouOptimisticParams.createdAction.created, 1);

    optimisticData.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${testDriveIOUParams.chatOptimisticParams.report?.reportID}`,
            value: {
                [textComment.reportAction.reportActionID]: textComment.reportAction,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${testDriveIOUParams.iouOptimisticParams.report.reportID}`,
            value: {
                lastActionType: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                hasOutstandingChildRequest: false,
                lastActorAccountID: testDriveIOUParams.currentUserAccountIDParam,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${testDriveIOUParams.iouOptimisticParams.report.reportID}`,
            value: {
                [testDriveIOUParams.iouOptimisticParams.action.reportActionID]: optimisticIOUReportAction,
            },
        },
    );

    return {
        optimisticData,
        successData,
        failureData,
    };
}

function getTransactionWithPreservedLocalReceiptSource(transaction: OnyxTypes.Transaction, isScanRequest: boolean): OnyxTypes.Transaction {
    if (isScanRequest && isLocalFile(transaction.receipt?.source)) {
        const localSource = String(transaction.receipt?.source);
        ReceiptStorage.retain(localSource);
        return {...transaction, receipt: {...transaction.receipt, localSource}};
    }
    return transaction;
}

/** Whether the report shows rows besides this add, which its `transactionCount` already counts. Only asked on an action's first add. */
function isReportShowingRowsBesidesThisAdd(report: OnyxInputValue<OnyxTypes.Report>, existingReportTransactions: OnyxTypes.Transaction[]): boolean {
    const countedBesidesThisAdd = Math.max((report?.transactionCount ?? 0) - 1, 0);
    // Only a complete cache can subtract pending deletes. A partial one would count too few and drop the flag.
    if (existingReportTransactions.length < countedBesidesThisAdd) {
        return true;
    }
    return existingReportTransactions.some((reportTransaction) => reportTransaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
}

function buildOnyxDataForMoneyRequest(moneyRequestParams: BuildOnyxDataForMoneyRequestParams): OnyxData<BuildOnyxDataForMoneyRequestKeys> & {transactionOnyxValue: OnyxTypes.Transaction} {
    const allReports = getAllReports();
    const {
        isNewChatReport,
        shouldCreateNewMoneyRequestReport,
        isOneOnOneSplit = false,
        existingTransactionThreadReportID,
        policyParams = {},
        optimisticParams,
        participant,
        shouldGenerateTransactionThreadReport = true,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        transactionViolations = {},
        hasViolations,
        quickAction,
        isSelfDMSplit,
        isReverseSplitOperation,
        isEditingExistingSplit = false,
        selfDMReportID,
        shouldFlagNewTransactionForReportTable,
        newTransactionFlagScope = new Map(),
        isTrackIntentUser,
        delegateAccountID,
        getCurrencyDecimals,
        rules,
        isVendorMatchingBetaEnabled,
        personalDetailsByLogins,
        previousIOUReportState,
        currentUserPersonalDetails,
    } = moneyRequestParams;
    const {policy, policyCategories, policyTagList} = policyParams;
    const {
        chat,
        iou,
        transactionParams: {transaction, transactionThreadReport, transactionThreadCreatedReportAction},
        policyRecentlyUsed,
        personalDetailListAction,
        nextStep,
        testDriveCommentReportActionID,
    } = optimisticParams;

    const isScanRequest = isScanRequestTransactionUtils(transaction);
    const isPerDiemRequest = isPerDiemRequestTransactionUtils(transaction);
    const isTimeRequest = isTimeRequestTransactionUtils(transaction);
    const outstandingChildRequest = getOutstandingChildRequest(iou.report);
    const clearedPendingFields = Object.fromEntries(Object.keys(transaction.pendingFields ?? {}).map((key) => [key, null]));
    const onyxData: OnyxData<BuildOnyxDataForMoneyRequestKeys> = {
        optimisticData: [],
        successData: [],
        failureData: [],
    };

    let newQuickAction: ValueOf<typeof CONST.QUICK_ACTIONS>;
    if (isScanRequest) {
        newQuickAction = CONST.QUICK_ACTIONS.REQUEST_SCAN;
    } else if (isPerDiemRequest) {
        newQuickAction = CONST.QUICK_ACTIONS.PER_DIEM;
    } else if (isTimeRequest) {
        newQuickAction = CONST.QUICK_ACTIONS.REQUEST_TIME;
    } else {
        newQuickAction = CONST.QUICK_ACTIONS.REQUEST_MANUAL;
    }

    if (isDistanceRequestTransactionUtils(transaction)) {
        newQuickAction = CONST.QUICK_ACTIONS.REQUEST_DISTANCE;
    }
    const existingTransactionThreadReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${existingTransactionThreadReportID}`] ?? null;
    // Both branches below SET this value. It is returned too, so callers can adjust the transaction they wrote.
    const transactionOnyxValue = getTransactionWithPreservedLocalReceiptSource(transaction, isScanRequest);

    // For selfDM split, we don't create chat/IOU reports - only add IOU action to selfDM report
    if (isSelfDMSplit && selfDMReportID) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: transactionOnyxValue,
        });

        // Add IOU action directly to selfDM report (no CREATED or REPORTPREVIEW)
        // IOU action includes childReportID linking to transaction thread for UI display
        // Important: UI only renders unreported/selfDM items when the IOU action is a TRACK action.
        // If it's CREATE and IOUReportID is 0, MoneyRequestAction returns null because the IOU report doesn't exist.
        const patchedSelfDMIouAction = {
            ...iou.action,
            reportID: selfDMReportID,
            originalMessage: {
                ...(getOriginalMessage(iou.action) ?? {}),
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
            },
        } as OnyxTypes.ReportAction;
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
            value: {
                [iou.action.reportActionID]: patchedSelfDMIouAction,
            },
        });

        // Update selfDM report so the new split expense is optimistically displayed in the chat list
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`,
            value: {
                lastMessageText: getReportActionText(iou.action),
                lastMessageHtml: getReportActionHtml(iou.action),
                lastReadTime: DateUtils.getDBTime(),
                lastVisibleActionCreated: iou.action.created,
            },
        });

        // Add transaction thread report for each split (like server does) - parent must be selfDM report
        if (shouldGenerateTransactionThreadReport && transactionThreadReport) {
            const patchedTransactionThreadReport = {
                ...transactionThreadReport,
                parentReportID: selfDMReportID,
                chatReportID: selfDMReportID,
                ...(isReverseSplitOperation && transactionThreadReport.policyID === CONST.POLICY.ID_FAKE ? {policyID: undefined} : {}),
            };
            onyxData.optimisticData?.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}`,
                    value: {
                        ...patchedTransactionThreadReport,
                        ...(isReverseSplitOperation ? {} : {pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}),
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReport.reportID}`,
                    value: {
                        isOptimisticReport: true,
                    },
                },
            );
            if (transactionThreadCreatedReportAction && !isEmptyObject(transactionThreadCreatedReportAction)) {
                onyxData.optimisticData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}`,
                    value: {
                        [transactionThreadCreatedReportAction.reportActionID]: transactionThreadCreatedReportAction,
                    },
                });
            }
        }
    } else {
        const optimisticChatReport = {...chat.report};
        const optimisticIOUReport = {...iou.report};
        if (isEditingExistingSplit) {
            // Expense edits must not overwrite newer activity or guess the report's transaction count.
            delete optimisticChatReport.lastReadTime;
            delete optimisticChatReport.lastVisibleActionCreated;
            delete optimisticIOUReport.transactionCount;
            delete optimisticIOUReport.lastReadTime;
            delete optimisticIOUReport.lastVisibleActionCreated;
        }
        if (chat.report) {
            onyxData.optimisticData?.push({
                // Use SET for new reports because it doesn't exist yet, is faster and we need the data to be available when we navigate to the chat page
                onyxMethod: isNewChatReport ? Onyx.METHOD.SET : Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chat.report.reportID}`,
                value: {
                    ...optimisticChatReport,
                    ...(!isEditingExistingSplit && {lastReadTime: DateUtils.getDBTime()}),
                    ...(shouldCreateNewMoneyRequestReport && !isEditingExistingSplit ? {lastVisibleActionCreated: chat.reportPreviewAction.created} : {}),
                    // do not update iouReportID if auto submit beta is enabled and it is a scan request, or when adding to an existing report
                    ...((isASAPSubmitBetaEnabled && isScanRequest) || !shouldCreateNewMoneyRequestReport ? {} : {iouReportID: iou.report.reportID}),
                    ...outstandingChildRequest,
                    ...(isNewChatReport ? {pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}} : {}),
                },
            });
        }

        onyxData.optimisticData?.push(
            {
                onyxMethod: shouldCreateNewMoneyRequestReport ? Onyx.METHOD.SET : Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
                value: {
                    ...optimisticIOUReport,
                    ...(!isEditingExistingSplit && {lastVisibleActionCreated: iou.action.created}),
                    pendingFields: shouldCreateNewMoneyRequestReport ? {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD} : {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: transactionOnyxValue,
            },
            isNewChatReport
                ? {
                      onyxMethod: Onyx.METHOD.SET,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chat.report?.reportID}`,
                      value: {
                          [chat.createdAction.reportActionID]: chat.createdAction,
                          [chat.reportPreviewAction.reportActionID]: chat.reportPreviewAction,
                      },
                  }
                : {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chat.report?.reportID}`,
                      value: {
                          [chat.reportPreviewAction.reportActionID]: chat.reportPreviewAction,
                      },
                  },
            shouldCreateNewMoneyRequestReport
                ? {
                      onyxMethod: Onyx.METHOD.SET,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iou.report.reportID}`,
                      value: {
                          [iou.createdAction.reportActionID]: iou.createdAction as OnyxTypes.ReportAction,
                          [iou.action.reportActionID]: iou.action as OnyxTypes.ReportAction,
                      },
                  }
                : {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iou.report.reportID}`,
                      value: {
                          [iou.action.reportActionID]: iou.action as OnyxTypes.ReportAction,
                      },
                  },
        );
    }

    if (shouldGenerateTransactionThreadReport && !isSelfDMSplit) {
        onyxData.optimisticData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
                value: {
                    ...transactionThreadReport,
                    pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                    errorFields: {createChat: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReport?.reportID}`,
                value: {
                    isOptimisticReport: true,
                },
            },
        );
    }

    // Skip chat/IOU report metadata for selfDM split
    if (isNewChatReport && !isSelfDMSplit) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${chat.report?.reportID}`,
            value: {
                isOptimisticReport: true,
            },
        });
    }

    if (shouldCreateNewMoneyRequestReport && !isSelfDMSplit) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${iou.report?.reportID}`,
            value: {
                isOptimisticReport: true,
            },
        });
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${iou.report?.reportID}`,
            value: {
                hasOnceLoadedReportActions: true,
            },
        });
    }

    const reportTransactionsFromCache = iou.report?.reportID ? getReportTransactions(iou.report.reportID) : [];
    const existingReportTransactions = reportTransactionsFromCache.filter((reportTransaction) => reportTransaction.transactionID !== transaction.transactionID);
    // Only an insertion into a report that already showed rows is flagged: its first rows are its contents. No successData clear, which would race the list mounting.
    if (shouldFlagNewTransactionForReportTable && iou.report?.reportID && transaction.transactionID && !isSelfDMSplit && isMoneyRequestReport(iou.report)) {
        const isTransactionAlreadyOnReport = reportTransactionsFromCache.some((reportTransaction) => reportTransaction.transactionID === transaction.transactionID);
        // A row already on the report adds nothing. Asking about it would leave it out of the count, so the report could look empty to the action's later adds.
        const wasShowingRowsWhenActionBegan =
            !isTransactionAlreadyOnReport &&
            wasReportShowingRowsWhenActionBegan(newTransactionFlagScope, iou.report.reportID, () => isReportShowingRowsBesidesThisAdd(iou.report, existingReportTransactions));
        if (wasShowingRowsWhenActionBegan) {
            const {optimisticUpdate, failureUpdate} = buildNewTransactionFlagForReportTable({expenseReportID: iou.report.reportID, transactionID: transaction.transactionID});
            onyxData.optimisticData?.push(optimisticUpdate);
            onyxData.failureData?.push(failureUpdate);
        }
    }

    if (shouldGenerateTransactionThreadReport && !isSelfDMSplit && !isEmptyObject(transactionThreadCreatedReportAction)) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [transactionThreadCreatedReportAction.reportActionID]: transactionThreadCreatedReportAction,
            },
        });
    }

    if (policyRecentlyUsed.categories?.length) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES}${iou.report.policyID}`,
            value: policyRecentlyUsed.categories,
        });
    }

    if (policyRecentlyUsed.currencies?.length) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RECENTLY_USED_CURRENCIES,
            value: policyRecentlyUsed.currencies,
        });
    }

    if (!isEmptyObject(policyRecentlyUsed.tags)) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${iou.report.policyID}`,
            value: policyRecentlyUsed.tags,
        });
    }

    if (policyRecentlyUsed.destinations?.length) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_DESTINATIONS}${iou.report.policyID}`,
            value: policyRecentlyUsed.destinations,
        });
    }

    if (transaction.receipt?.isTestDriveReceipt) {
        const {
            optimisticData: testDriveOptimisticData = [],
            successData: testDriveSuccessData = [],
            failureData: testDriveFailureData = [],
        } = buildOnyxDataForTestDriveIOU({
            transaction,
            iouOptimisticParams: iou,
            chatOptimisticParams: chat,
            testDriveCommentReportActionID,
            currentUserAccountIDParam,
            delegateAccountID,
            getCurrencyDecimals,
        });
        onyxData.optimisticData?.push(...testDriveOptimisticData);
        onyxData.successData?.push(...testDriveSuccessData);
        onyxData.failureData?.push(...testDriveFailureData);
    }

    const iouAction = iou.action;
    const iouReport = iou.report;

    const redundantParticipants: Record<number, null> = {};
    if (!isEmptyObject(personalDetailListAction)) {
        const successPersonalDetailListAction: Record<number, null> = {};

        // BE will send different participants. We clear the optimistic ones to avoid duplicated entries
        for (const accountIDKey of Object.keys(personalDetailListAction)) {
            const accountID = Number(accountIDKey);
            successPersonalDetailListAction[accountID] = null;
            redundantParticipants[accountID] = null;
        }

        onyxData.optimisticData?.push(buildPersonalDetailsUpdate(personalDetailListAction));
        onyxData.successData?.push(buildPersonalDetailsUpdate(successPersonalDetailListAction));
    }

    if (!isEmptyObject(nextStep)) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
            value: {
                nextStep,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
            value: {
                pendingFields: {
                    nextStep: null,
                },
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
            value: {
                nextStep: iou.report.nextStep ?? null,
                pendingFields: {
                    nextStep: null,
                },
            },
        });
    }

    // For selfDM split, we only need transaction and IOU action success data
    if (isSelfDMSplit && selfDMReportID) {
        onyxData.successData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    pendingAction: null,
                    pendingFields: clearedPendingFields,
                    // Keep `routes`: the BE never returns it, so it's the only source `ConfirmedRoute`/the preview can draw the map from (GH #90057).
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                value: {
                    [iou.action.reportActionID]: {
                        pendingAction: null,
                        errors: null,
                        isOptimisticAction: null,
                    },
                },
            },
        );
    } else {
        if (isNewChatReport) {
            onyxData.successData?.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${chat.report?.reportID}`,
                    value: {
                        participants: redundantParticipants,
                        pendingFields: null,
                        errorFields: null,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${chat.report?.reportID}`,
                    value: {
                        isOptimisticReport: false,
                    },
                },
            );
        }

        onyxData.successData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
                value: {
                    participants: redundantParticipants,
                    pendingFields: null,
                    errorFields: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${iou.report.reportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    pendingAction: null,
                    pendingFields: clearedPendingFields,
                    // Keep `routes`: the BE never returns it, so it's the only source `ConfirmedRoute`/the preview can draw the map from (GH #90057).
                },
            },

            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chat.report?.reportID}`,
                value: {
                    ...(isNewChatReport
                        ? {
                              [chat.createdAction.reportActionID]: {
                                  pendingAction: null,
                                  errors: null,
                                  isOptimisticAction: null,
                              },
                          }
                        : {}),
                    [chat.reportPreviewAction.reportActionID]: {
                        pendingAction: null,
                        isOptimisticAction: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iou.report.reportID}`,
                value: {
                    ...(shouldCreateNewMoneyRequestReport
                        ? {
                              [iou.createdAction.reportActionID]: {
                                  pendingAction: null,
                                  errors: null,
                                  isOptimisticAction: null,
                              },
                          }
                        : {}),
                    [iou.action.reportActionID]: {
                        pendingAction: null,
                        errors: null,
                        isOptimisticAction: null,
                    },
                },
            },
        );
    }

    if (shouldGenerateTransactionThreadReport) {
        onyxData.successData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
                value: {
                    participants: redundantParticipants,
                    pendingFields: null,
                    errorFields: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReport?.reportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
        );
    }

    if (shouldGenerateTransactionThreadReport && !isEmptyObject(transactionThreadCreatedReportAction)) {
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [transactionThreadCreatedReportAction.reportActionID]: {
                    pendingAction: null,
                    errors: null,
                    isOptimisticAction: null,
                },
            },
        });
    }

    const errorKey = DateUtils.getMicroseconds();

    // For selfDM split, we only need transaction and IOU action failure data
    if (isSelfDMSplit && selfDMReportID) {
        onyxData.failureData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, errorKey, CONST.IOU.ACTION_PARAMS.MONEY_REQUEST),
                    pendingFields: clearedPendingFields,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                value: {
                    [iou.action.reportActionID]: {
                        errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, errorKey, CONST.IOU.ACTION_PARAMS.MONEY_REQUEST),
                    },
                },
            },
        );
    } else {
        // Standard flow
        onyxData.failureData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chat.report?.reportID}`,
                value: {
                    iouReportID: chat.report?.iouReportID,
                    ...(!isEditingExistingSplit && {lastReadTime: chat.report?.lastReadTime, lastVisibleActionCreated: chat.report?.lastVisibleActionCreated}),
                    pendingFields: null,
                    hasOutstandingChildRequest: chat.report?.hasOutstandingChildRequest,
                    ...(isNewChatReport
                        ? {
                              errorFields: {
                                  createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage'),
                              },
                          }
                        : {}),
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
                value: {
                    ...previousIOUReportState,
                    pendingFields: null,
                    errorFields: shouldCreateNewMoneyRequestReport ? {createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage')} : {},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, errorKey, CONST.IOU.ACTION_PARAMS.MONEY_REQUEST),
                    pendingFields: clearedPendingFields,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iou.report.reportID}`,
                value: shouldCreateNewMoneyRequestReport
                    ? {
                          [iou.createdAction.reportActionID]: {
                              errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, errorKey, CONST.IOU.ACTION_PARAMS.MONEY_REQUEST),
                          },
                          [iou.action.reportActionID]: {
                              // `errorKey + 1` so this doesn't overwrite the transaction's `ReceiptError` when the receipt view merges them.
                              errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage', errorKey + 1),
                          },
                      }
                    : {
                          [iou.action.reportActionID]: {
                              errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, errorKey, CONST.IOU.ACTION_PARAMS.MONEY_REQUEST),
                          },
                      },
            },
        );
    }

    if (shouldGenerateTransactionThreadReport) {
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
            value: {
                pendingFields: null,
                errorFields: existingTransactionThreadReport
                    ? null
                    : {
                          createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage'),
                      },
            },
        });
    }

    if (!isOneOnOneSplit) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            value: {
                action: newQuickAction,
                chatReportID: chat.report?.reportID,
                isFirstQuickAction: isEmptyObject(quickAction),
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            value: quickAction ?? null,
        });
    }

    if (shouldGenerateTransactionThreadReport && !isEmptyObject(transactionThreadCreatedReportAction)) {
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [transactionThreadCreatedReportAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage'),
                },
            },
        });
    }

    const snapshotReport = {...iouReport};
    if (isEditingExistingSplit) {
        delete snapshotReport.transactionCount;
        delete snapshotReport.lastReadTime;
        delete snapshotReport.lastVisibleActionCreated;
    }
    const searchUpdate = getSearchOnyxUpdate({
        transaction,
        participant,
        iouReport: isEditingExistingSplit ? snapshotReport : iouReport,
        iouAction,
        policy,
        transactionThreadReportID: transactionThreadReport?.reportID,
        isFromOneTransactionReport: isOneTransactionReport(iou.report),
        currentUserPersonalDetails,
    });

    if (searchUpdate) {
        if (searchUpdate.optimisticData) {
            onyxData.optimisticData?.push(...searchUpdate.optimisticData);
        }
        if (searchUpdate.successData) {
            onyxData.successData?.push(...searchUpdate.successData);
        }
    }

    // We don't need to compute violations unless we're on a group policy
    if (!policy || !isGroupPolicy(policy) || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        return {...onyxData, transactionOnyxValue};
    }
    const violationsOnyxData = ViolationsUtils.getViolationsOnyxData({
        updatedTransaction: transaction,
        transactionViolations: [],
        policy,
        policyTagList: policyTagList ?? {},
        policyCategories: policyCategories ?? {},
        hasDependentTags: hasDependentTags(policy, policyTagList ?? {}),
        isInvoiceTransaction: false,
        ownerLogin: undefined,
        isVendorMatchingBetaEnabled,
    });

    if (violationsOnyxData) {
        const reportTransactions = [...existingReportTransactions, transaction];
        const shouldFixViolations = hasSubmissionBlockingViolationInReport(
            reportTransactions,
            transactionViolations,
            transaction.transactionID,
            Array.isArray(violationsOnyxData.value) ? violationsOnyxData.value : null,
        );
        const optimisticNextStep = buildOptimisticNextStep({
            report: iou.report,
            predictedNextStatus: iou.report.statusNum ?? CONST.REPORT.STATE_NUM.OPEN,
            shouldFixViolations,
            policy,
            currentUserAccountIDParam,
            currentUserEmailParam,
            hasViolations,
            isASAPSubmitBetaEnabled,
            isTrackIntentUser,
            rules,
            personalDetailsByLogins,
        });
        onyxData.optimisticData?.push(violationsOnyxData);
        onyxData.optimisticData?.push({
            key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                nextStep: optimisticNextStep,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
            value: {
                pendingFields: {
                    nextStep: null,
                },
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
            value: [],
        });
        onyxData.failureData?.push({
            key: `${ONYXKEYS.COLLECTION.REPORT}${iou.report.reportID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                nextStep: iou.report.nextStep ?? null,
                pendingFields: {
                    nextStep: null,
                },
            },
        });
    }

    return {...onyxData, transactionOnyxValue};
}

function recalculateOptimisticReportName(
    iouReport: OnyxTypes.Report,
    policy: OnyxEntry<OnyxTypes.Policy>,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    optimisticTransactions: Record<string, OnyxTypes.Transaction> = {},
): string | undefined {
    if (!policy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]) {
        return undefined;
    }
    const titleFormula = policy.fieldList[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.defaultValue ?? '';
    if (!titleFormula) {
        return undefined;
    }

    const transactionsRecord: Record<string, OnyxTypes.Transaction> = {};
    for (const transaction of getReportTransactions(iouReport.reportID)) {
        if (transaction?.transactionID) {
            transactionsRecord[transaction.transactionID] = transaction;
        }
    }
    for (const [id, transaction] of Object.entries(optimisticTransactions)) {
        transactionsRecord[id] = transaction;
    }

    const result = computeOptimisticReportNameWithMetadata(iouReport, policy, iouReport.policyID, transactionsRecord, getCurrencyDecimals);
    if (!result || result.hasUnresolvedTokens) {
        return undefined;
    }
    return result.value;
}

function maybeUpdateReportNameForFormulaTitle(
    iouReport: OnyxTypes.Report,
    policy: OnyxEntry<OnyxTypes.Policy>,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    optimisticTransactions: Record<string, OnyxTypes.Transaction> = {},
    iouReportNameValuePairs?: OnyxEntry<OnyxTypes.ReportNameValuePairs>,
): OnyxTypes.Report {
    const reportNameValuePairs = iouReportNameValuePairs ?? getAllReportNameValuePairs()?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport.reportID}`];
    const titleField = reportNameValuePairs?.expensify_text_title;

    // Manual renames null out expensify_text_title in RNVP; if RNVP isn't loaded, skip rather than overwrite.
    if (titleField?.type !== CONST.REPORT_FIELD_TYPES.FORMULA) {
        return iouReport;
    }

    const updatedReportName = recalculateOptimisticReportName(iouReport, policy, getCurrencyDecimals, optimisticTransactions);
    if (!updatedReportName) {
        return iouReport;
    }

    return {...iouReport, reportName: updatedReportName};
}

function getMoneyRequestInformation(moneyRequestInformation: MoneyRequestInformationParams): MoneyRequestInformation & {
    transactionOnyxValue: OnyxTypes.Transaction;

    /** The IOU report as it was before this request changed it, or undefined when the request creates a new one */
    previousIOUReport: OnyxEntry<OnyxTypes.Report>;
} {
    const allReports = getAllReports();
    const allPersonalDetails = getAllPersonalDetails();
    const {
        parentChatReport,
        existingIOUReport,
        existingReportPreviewAction,
        transactionParams,
        participantParams,
        policyParams = {},
        existingTransaction,
        existingTransactionID,
        optimisticTransactionID: providedOptimisticTransactionID,
        moneyRequestReportID = '',
        retryParams,
        newReportTotal,
        newReimbursableTotal,
        newNonReimbursableTotal,
        newUnheldReimbursableTotal,
        isReportTotalChangeOnHold = false,
        testDriveCommentReportActionID,
        optimisticChatReportID,
        optimisticCreatedReportActionID,
        optimisticIOUCreatedReportActionID,
        optimisticIOUReportID,
        optimisticReportPreviewActionID,
        shouldGenerateTransactionThreadReport = true,
        isSplitExpense,
        isEditingExistingSplit = false,
        isReverseSplitOperation,
        shouldFlagNewTransactionForReportTable,
        newTransactionFlagScope,
        action,
        currentReportActionID,
        existingTransactionThreadReportID,
        isTransactionAlreadyOnReport = false,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        transactionViolations,
        quickAction,
        policyRecentlyUsedCurrencies,
        personalDetails,
        delegateAccountID,
        isTrackIntentUser,
        formatPhoneNumber,
        getCurrencyDecimals,
        rules,
        isVendorMatchingBetaEnabled,
        personalDetailsByLogins,
        parentChatReportActions,
        participantChatReportActions,
        participantChatReportID,
        shouldDeferAutoSubmit,
        currentUserPersonalDetails,
    } = moneyRequestInformation;
    const {payeeAccountID = currentUserAccountIDParam, payeeEmail = currentUserEmailParam, participant} = participantParams;
    const {policy, policyCategories, policyTagList, policyRecentlyUsedCategories, policyRecentlyUsedTags} = policyParams;

    const {
        attendees,
        vendor,
        amount,
        distance,
        modifiedAmount,
        modifiedMerchant,
        comment = '',
        currency,
        source = '',
        created,
        merchant,
        receipt,
        receiptState,
        category,
        tag,
        taxCode,
        taxAmount,
        taxValue,
        billable,
        reimbursable = true,
        linkedTrackedExpenseReportAction,
        pendingAction,
        pendingFields = {},
        type,
        count,
        rate,
        unit,
        customUnit,
        customUnitRateID,
        waypoints,
        odometerStart,
        odometerEnd,
        odometerUnit,
        isSelfDMSplit,
        selfDMReportID,
    } = transactionParams;

    const payerEmail = addSMSDomainIfPhoneNumber(participant.login ?? '');
    const payerAccountID = Number(participant.accountID);
    const isPolicyExpenseChat = participant.isPolicyExpenseChat;

    // STEP 1: Get existing chat report OR build a new optimistic one
    let isNewChatReport = false;
    let chatReport = !isEmptyObject(parentChatReport) && parentChatReport?.reportID ? parentChatReport : null;

    // If the participant is not a policy expense chat, we need to ensure the chatReport matches the participant.
    // This can happen when submit frequency is disabled and the user selects a different participant on the confirm page.
    // We verify that the chatReport participants match the expected participants. If it's a workspace chat or
    // the participants don't match, we'll find/create the correct 1:1 DM chat report.
    // We also check if the chatReport itself is a Policy Expense Chat to avoid incorrectly validating Policy Expense Chats.
    // We also skip validation for self-DM reports since they use accountID 0 for the participant (representing the report itself).
    // We also skip validation for group chats and deprecated group DMs since they can have more than 2 participants.
    if (chatReport && !isPolicyExpenseChat && !isPolicyExpenseChatReportUtil(chatReport) && !isSelfDM(chatReport) && !isGroupChat(chatReport) && !isDeprecatedGroupDM(chatReport)) {
        const parentChatReportParticipants = Object.keys(chatReport.participants ?? {}).map(Number);
        const expectedParticipants = [payerAccountID, payeeAccountID].sort();
        const sortedParentChatReportParticipants = parentChatReportParticipants.sort();

        const participantsMatch =
            expectedParticipants.length === sortedParentChatReportParticipants.length && expectedParticipants.every((id, index) => id === sortedParentChatReportParticipants.at(index));

        if (!participantsMatch) {
            chatReport = null;
        }
    }

    // If this is a policyExpenseChat, the chatReport must exist and we can get it from Onyx.
    // report is null if the flow is initiated from the global create menu. However, participant always stores the reportID if it exists, which is the case for policyExpenseChats
    if (!chatReport && isPolicyExpenseChat) {
        chatReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${participant.reportID}`] ?? null;
    }

    if (!chatReport) {
        chatReport = getChatByParticipants([payerAccountID, payeeAccountID]) ?? null;
    }

    // If we still don't have a report, it likely doesn't exist and we need to build an optimistic one
    if (!chatReport) {
        isNewChatReport = true;
        chatReport = buildOptimisticChatReport({
            participantList: [payerAccountID, payeeAccountID],
            optimisticReportID: optimisticChatReportID,
            currentUserAccountID: currentUserAccountIDParam,
        });
    }

    // STEP 2: Get the Expense/IOU report. If the existingIOUReport or moneyRequestReportID has been provided, we want to add the transaction to this specific report.
    // If no such reportID has been provided, let's use the chatReport.iouReportID property. In case that is not present, build a new optimistic Expense/IOU report.
    let iouReport: OnyxInputValue<OnyxTypes.Report> = null;
    if (existingIOUReport) {
        iouReport = existingIOUReport;
    } else if (moneyRequestReportID) {
        iouReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReportID}`] ?? null;
    } else if (!allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReport.iouReportID}`]?.errorFields?.createChat) {
        iouReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReport.iouReportID}`] ?? null;

        if (!iouReport && isPolicyExpenseChat) {
            iouReport = getNewestOutstandingReportForUser(chatReport.policyID, payeeAccountID, payeeEmail, rules, personalDetails, getAllReportNameValuePairs(), allReports);
        }
    }

    const isScanRequest = isScanRequestTransactionUtils(existingTransaction);

    const shouldCreateNewMoneyRequestReport = isSplitExpense
        ? false
        : shouldCreateNewMoneyRequestReportReportUtils(iouReport, chatReport, isScanRequest, isASAPSubmitBetaEnabled, rules, action, !!moneyRequestReportID);
    // Read from Onyx rather than using iouReport, which can be the previous batch item's in-memory report that Onyx doesn't have yet
    const previousIOUReport = shouldCreateNewMoneyRequestReport ? undefined : allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`];

    // Generate IDs upfront so we can pass them to buildOptimisticExpenseReport for formula computation
    const optimisticTransactionID = existingTransactionID ?? providedOptimisticTransactionID ?? rand64();
    const optimisticReportID = optimisticIOUReportID ?? generateReportID();

    let didUpdateOptimisticTotal = false;
    let previousIOUReportState: ReportStateAndStatus | undefined;

    const shouldUseCommuterModifiedValues = hasAppliedCommuterExclusion(existingTransaction);
    const reportAmount = shouldUseCommuterModifiedValues && modifiedAmount !== undefined ? modifiedAmount : amount;
    const reportMerchant = shouldUseCommuterModifiedValues ? (modifiedMerchant ?? merchant) : merchant;

    if (!iouReport || shouldCreateNewMoneyRequestReport) {
        const nonReimbursableTotal = reimbursable ? 0 : reportAmount;
        const reportTransactions = buildMinimalTransactionForFormula(optimisticTransactionID, optimisticReportID, created, reportAmount, currency, reportMerchant);

        iouReport = isPolicyExpenseChat
            ? buildOptimisticExpenseReport({
                  chatReportID: chatReport.reportID,
                  policyID: chatReport.policyID,
                  payeeAccountID,
                  total: reportAmount,
                  currency,
                  nonReimbursableTotal,
                  optimisticIOUReportID: optimisticReportID,
                  reportTransactions,
                  isASAPSubmitBetaEnabled,
                  getCurrencyDecimals,
                  rules,
                  personalDetailsByLogins: personalDetailsByLogins ?? {},
                  shouldDeferAutoSubmit,
              })
            : buildOptimisticIOUReport(payeeAccountID, payerAccountID, reportAmount, chatReport.reportID, currency, getCurrencyDecimals, undefined, undefined, optimisticReportID);
    } else if (isTransactionAlreadyOnReport) {
        // The report already counts this transaction, so skip the totals. Still clone it, because code below mutates `iouReport`.
        iouReport = {...iouReport};
    } else if (isPolicyExpenseChat) {
        // Capture previous fresh reimbursable totals before mutating, so the diff applies whether or
        // not the iouReport already had reimbursableTotal/unheldReimbursableTotal populated locally.
        const previousReimbursableTotal = getReimbursableTotal(iouReport);
        const previousUnheldReimbursableTotal = getUnheldReimbursableTotal(iouReport);
        iouReport = {...iouReport};
        const isCurrencyMatching = iouReport?.currency === currency;
        // A `new*Total` override is already expressed in the report's currency, so unlike the raw per-transaction
        // arithmetic below, it does not need the transaction's own currency to match the report's. That guard is
        // precisely why an expense in another currency otherwise never reaches the total.
        // Compared with `!== undefined` so a legitimate total of 0 is applied instead of being read as "no override".
        const hasReportTotalOverride = newReportTotal !== undefined;
        // The override is the full report total, which also counts held expenses, so the unheld totals only move by the change in total
        const reportTotalChange = hasReportTotalOverride ? newReportTotal - (iouReport.total ?? 0) : -reportAmount;
        // Because of the Expense reports are stored as negative values, we subtract the total from the amount
        if (isCurrencyMatching || hasReportTotalOverride) {
            if (!Number.isNaN(iouReport.total) && iouReport.total !== undefined) {
                // Use newReportTotal in scenarios where the total is based on more than just the current transaction, and we need to override it manually
                if (hasReportTotalOverride) {
                    iouReport.total = newReportTotal;
                } else {
                    iouReport.total -= reportAmount;
                }

                if (!reimbursable) {
                    if (newNonReimbursableTotal !== undefined) {
                        iouReport.nonReimbursableTotal = newNonReimbursableTotal;
                    } else if (isCurrencyMatching) {
                        iouReport.nonReimbursableTotal = (iouReport.nonReimbursableTotal ?? 0) - reportAmount;
                    }
                } else if (isCurrencyMatching) {
                    // Reimbursable transaction: reflect the change in the freshly tracked reimbursableTotal too.
                    iouReport.reimbursableTotal = previousReimbursableTotal + reportTotalChange;
                }

                // The reimbursable totals are what the report preview and details actually read, so they are
                // overridable in their own right. `total` alone leaves them pinned at whatever they were seeded with.
                if (newReimbursableTotal !== undefined) {
                    iouReport.reimbursableTotal = newReimbursableTotal;
                }
                if (newUnheldReimbursableTotal !== undefined) {
                    iouReport.unheldReimbursableTotal = newUnheldReimbursableTotal;
                }
                didUpdateOptimisticTotal = true;
            }
            if (typeof iouReport.unheldTotal === 'number' && !isReportTotalChangeOnHold) {
                iouReport.unheldTotal += reportTotalChange;
                if (reimbursable && newUnheldReimbursableTotal === undefined && isCurrencyMatching) {
                    iouReport.unheldReimbursableTotal = previousUnheldReimbursableTotal + reportTotalChange;
                }
            }
        }
        const finalizedBatchReportState = getFinalizedDeferredBatchReportState({
            iouReport,
            hasExistingIOUReport: !!existingIOUReport,
            shouldDeferAutoSubmit,
            policy,
            isASAPSubmitBetaEnabled,
        });
        if (finalizedBatchReportState) {
            iouReport.stateNum = finalizedBatchReportState.nextState.stateNum;
            iouReport.statusNum = finalizedBatchReportState.nextState.statusNum;
            previousIOUReportState = finalizedBatchReportState.previousState;
        }
    } else {
        iouReport = updateIOUOwnerAndTotal(iouReport, payeeAccountID, reportAmount, currency);
    }

    // For selfDM split, use UNREPORTED_REPORT_ID for the transaction
    const transactionReportID = isSelfDMSplit ? CONST.REPORT.UNREPORTED_REPORT_ID : iouReport.reportID;
    // For selfDM split, negate the amount (same as expense reports)
    const shouldNegateAmount = !!isSelfDMSplit || isExpenseReport(iouReport);

    // STEP 3: Build an optimistic transaction with the receipt
    const isDistanceRequest = existingTransaction && isDistanceRequestTransactionUtils(existingTransaction);
    const isManualDistanceRequest = existingTransaction && isManualDistanceRequestTransactionUtils(existingTransaction);
    const isOdometerDistanceRequest = existingTransaction && isOdometerDistanceRequestTransactionUtils(existingTransaction);
    let optimisticTransaction = buildOptimisticTransaction({
        existingTransactionID: optimisticTransactionID,
        existingTransaction,
        originalTransactionID: transactionParams.originalTransactionID,
        policy,
        transactionParams: {
            amount: shouldNegateAmount ? -amount : amount,
            distance,
            ...(modifiedAmount !== undefined && {modifiedAmount: shouldNegateAmount ? -modifiedAmount : modifiedAmount}),
            ...(modifiedMerchant !== undefined && {modifiedMerchant}),
            currency,
            reportID: transactionReportID,
            comment,
            attendees,
            vendor,
            created,
            merchant,
            receipt,
            receiptState,
            category,
            tag,
            taxCode,
            source,
            taxAmount: shouldNegateAmount ? -(taxAmount ?? 0) : taxAmount,
            taxValue,
            billable,
            pendingAction,
            // Odometer distance is computed locally, so there is no route for the server to fetch.
            pendingFields:
                isDistanceRequest && !isManualDistanceRequest && !isOdometerDistanceRequest ? {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, ...pendingFields} : pendingFields,
            reimbursable: isPolicyExpenseChat ? reimbursable : true,
            type,
            count,
            rate,
            unit,
            customUnit,
            customUnitRateID,
            waypoints,
            odometerStart,
            odometerEnd,
            odometerUnit,
        },
        isDemoTransactionParam: transactionParams.receipt?.isTestDriveReceipt,
    });

    if (!isTransactionAlreadyOnReport) {
        // A retry must not bump this, because `isOneTransactionReport` checks `transactionCount === 1`.
        iouReport.transactionCount = (iouReport.transactionCount ?? 0) + 1;
    }

    const optimisticPolicyRecentlyUsedCategories = mergePolicyRecentlyUsedCategories(category, policyRecentlyUsedCategories);
    const optimisticPolicyRecentlyUsedTags = buildOptimisticPolicyRecentlyUsedTags({
        policyTags: policyTagList ?? {},
        policyRecentlyUsedTags,
        transactionTags: tag,
    });
    const optimisticPolicyRecentlyUsedCurrencies = mergePolicyRecentlyUsedCurrencies(currency, policyRecentlyUsedCurrencies);

    // If there is an existing transaction (which is the case for distance requests), then the data from the existing transaction
    // needs to be manually merged into the optimistic transaction. This is because buildOnyxDataForMoneyRequest() uses `Onyx.set()` for the transaction
    // data. This is a big can of worms to change it to `Onyx.merge()` as explored in https://expensify.slack.com/archives/C05DWUDHVK7/p1692139468252109.
    // I want to clean this up at some point, but it's possible this will live in the code for a while so I've created https://github.com/Expensify/App/issues/25417
    // to remind me to do this.
    if (isDistanceRequest && existingTransaction) {
        // For split expenses, exclude merchant from merge to preserve merchant from splitExpense
        if (isSplitExpense) {
            // Preserve merchant from transactionParams (splitExpense.merchant) before merge
            const preservedMerchant = merchant || optimisticTransaction.merchant;
            const {merchant: omittedMerchant, ...existingTransactionWithoutMerchant} = existingTransaction;
            // Explicitly set merchant from splitExpense to ensure it's not overwritten
            optimisticTransaction = Object.assign(fastMerge(existingTransactionWithoutMerchant, optimisticTransaction, false), {merchant: preservedMerchant});
        } else {
            optimisticTransaction = fastMerge(existingTransaction, optimisticTransaction, false);
        }
    }

    if (action === CONST.IOU.ACTION.SUBMIT && isDistanceRequest) {
        const workspaceDistanceCustomUnit = getDistanceRateCustomUnit(policy);
        const workspaceDistanceUnit = workspaceDistanceCustomUnit?.attributes?.unit;
        optimisticTransaction.comment ??= {};
        optimisticTransaction.comment.customUnit ??= {};

        optimisticTransaction.comment.customUnit.name = optimisticTransaction.comment.customUnit.name ?? existingTransaction?.comment?.customUnit?.name ?? CONST.CUSTOM_UNITS.NAME_DISTANCE;

        if (workspaceDistanceCustomUnit?.customUnitID) {
            optimisticTransaction.comment.customUnit.customUnitID = workspaceDistanceCustomUnit.customUnitID;
        }
        if (customUnitRateID) {
            optimisticTransaction.comment.customUnit.customUnitRateID = customUnitRateID;
        }
        if (workspaceDistanceUnit) {
            optimisticTransaction.comment.customUnit.distanceUnit = workspaceDistanceUnit;
        }
        if (distance !== undefined) {
            optimisticTransaction.comment.customUnit.quantity = distance;
        }
        if (workspaceDistanceCustomUnit) {
            optimisticTransaction.comment.customUnit.defaultP2PRate = null;
        }
    }

    if (isSplitExpense && existingTransaction) {
        // A split can move to another report, so it shows its own amount instead of the original's workspace amount until the next search
        const {convertedAmount: originalConvertedAmount, policyConvertedAmount, ...existingTransactionWithoutConvertedAmounts} = existingTransaction;
        optimisticTransaction = fastMerge(existingTransactionWithoutConvertedAmounts, optimisticTransaction, false);
        if (customUnit && optimisticTransaction.comment) {
            optimisticTransaction.comment.customUnit = customUnit;
        }

        // Calculate proportional convertedAmount for the split based on the original conversion rate

        const originalAmount = Number(existingTransaction.modifiedAmount) || existingTransaction.amount;

        const splitAmount = Number(optimisticTransaction.modifiedAmount) || optimisticTransaction.amount;
        if (originalConvertedAmount && originalAmount && splitAmount) {
            optimisticTransaction.convertedAmount = Math.round((originalConvertedAmount * splitAmount) / originalAmount);
        }
    }

    // Runs after STEP 3 so the optimistic transaction is in the formula context; the gate skips
    // total-stale cases where the formula would bake in a wrong `{report:total}`.
    if (!shouldCreateNewMoneyRequestReport && isPolicyExpenseChat && didUpdateOptimisticTotal) {
        iouReport = maybeUpdateReportNameForFormulaTitle(iouReport, policy, getCurrencyDecimals, {[optimisticTransaction.transactionID]: optimisticTransaction});
    }

    // STEP 4: Build optimistic reportActions. We need:
    // 1. CREATED action for the chatReport
    // 2. CREATED action for the iouReport
    // 3. IOU action for the iouReport
    // 4. The transaction thread, which requires the iouAction, and CREATED action for the transaction thread
    // 5. REPORT_PREVIEW action for the chatReport
    // Note: The CREATED action for the IOU report must be optimistically generated before the IOU action so there's no chance that it appears after the IOU action in the chat
    // For selfDM split: use TRACK type, split amount, and isPersonalTrackingExpense to match BE response
    // (linkedTrackedExpenseReportAction is undefined for new splits - we search by new transaction ID which doesn't exist yet)
    const iouActionType = isSelfDMSplit ? CONST.IOU.REPORT_ACTION_TYPE.TRACK : CONST.IOU.REPORT_ACTION_TYPE.CREATE;
    let iouActionAmount = shouldUseCommuterModifiedValues ? Math.abs(reportAmount) : amount;
    if (isSplitExpense && modifiedAmount !== undefined) {
        iouActionAmount = Math.abs(modifiedAmount);
    }
    const [optimisticCreatedActionForChat, optimisticCreatedActionForIOUReport, iouAction, optimisticTransactionThread, optimisticCreatedActionForTransactionThread] =
        buildOptimisticMoneyRequestEntities({
            getCurrencyDecimals,
            iouReport,
            type: iouActionType,
            amount: iouActionAmount,
            currency,
            comment,
            payeeEmail,
            participants: [participant],
            transactionID: optimisticTransaction.transactionID,
            paymentType: transactionParams.receipt?.isTestDriveReceipt ? CONST.IOU.PAYMENT_TYPE.ELSEWHERE : undefined,
            existingTransactionThreadReportID: existingTransactionThreadReportID ?? linkedTrackedExpenseReportAction?.childReportID,
            optimisticCreatedReportActionID,
            optimisticIOUCreatedReportActionID,
            linkedTrackedExpenseReportAction,
            isPersonalTrackingExpense: isSelfDMSplit,
            ...(shouldGenerateTransactionThreadReport !== undefined ? {shouldGenerateTransactionThreadReport} : {}),
            reportActionID: currentReportActionID,
            currentUserAccountID: currentUserAccountIDParam,
            delegateAccountIDParam: delegateAccountID,
        });

    // An existing chat report is either the parent chat report or the participant's chat. A new optimistic chat report has no actions yet.
    // Callers find the participant's 1:1 chat with their own lookup, which can pick another DM with the same participants than
    // getChatByParticipants does. Actions of the wrong chat would hide its report preview, so they are only used when the IDs match,
    // otherwise getReportPreviewReportAction falls back to its own lookup.
    let chatReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    if (!isNewChatReport) {
        if (chatReport.reportID === parentChatReport?.reportID) {
            chatReportActions = parentChatReportActions;
        } else if (chatReport.reportID === participantChatReportID) {
            chatReportActions = participantChatReportActions;
        }
    }

    let reportPreviewAction = shouldCreateNewMoneyRequestReport
        ? null
        : (getReportPreviewReportAction(chatReport.reportID, iouReport.reportID, chatReportActions) ?? existingReportPreviewAction ?? null);

    if (reportPreviewAction) {
        reportPreviewAction = updateReportPreview(iouReport, reportPreviewAction, getCurrencyDecimals, false, comment, optimisticTransaction);
    } else {
        // Reuse the report preview action ID when a later batch item runs before Onyx caches the first preview.
        const previewActionID = shouldCreateNewMoneyRequestReport ? optimisticReportPreviewActionID : (optimisticReportPreviewActionID ?? existingIOUReport?.parentReportActionID);
        reportPreviewAction = buildOptimisticReportPreview(chatReport, iouReport, getCurrencyDecimals, delegateAccountID, comment, optimisticTransaction, undefined, previewActionID);
        if (!isEditingExistingSplit) {
            chatReport.lastVisibleActionCreated = reportPreviewAction.created;
        }

        // Generated ReportPreview action is a parent report action of the iou report.
        // We are setting the iou report's parentReportActionID to display subtitle correctly in IOU page when offline.
        iouReport.parentReportActionID = reportPreviewAction.reportActionID;
    }

    const shouldCreateOptimisticPersonalDetails = isNewChatReport && !(personalDetails?.[payerAccountID] ?? allPersonalDetails[payerAccountID]);
    // For imported device contacts the name is carried on text/firstName/lastName rather than
    // displayName, so fall back through those before defaulting to the login/phone number. Otherwise
    // the contact's name is lost and the optimistic record falls back to the phone number.
    const optimisticPersonalDetailFirstName = participant.firstName ?? '';
    const optimisticPersonalDetailLastName = participant.lastName ?? '';
    const optimisticPersonalDetailDisplayName =
        [participant.displayName, participant.text, `${optimisticPersonalDetailFirstName} ${optimisticPersonalDetailLastName}`.trim()].find((name) => !!name) ?? payerEmail;
    // Add optimistic personal details for participant
    const optimisticPersonalDetailListAction = shouldCreateOptimisticPersonalDetails
        ? {
              [payerAccountID]: {
                  accountID: payerAccountID,
                  displayName: formatPhoneNumber(optimisticPersonalDetailDisplayName),
                  firstName: optimisticPersonalDetailFirstName,
                  lastName: optimisticPersonalDetailLastName,
                  login: participant.login,
                  isOptimisticPersonalDetail: true,
              },
          }
        : {};

    const predictedNextStatus =
        iouReport.statusNum ?? (getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO ? CONST.REPORT.STATUS_NUM.CLOSED : CONST.REPORT.STATUS_NUM.OPEN);
    const hasViolations = hasViolationsReportUtils(iouReport.reportID, transactionViolations, currentUserAccountIDParam, currentUserEmailParam);
    const optimisticNextStep = buildOptimisticNextStep({
        report: iouReport,
        predictedNextStatus,
        policy,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        isASAPSubmitBetaEnabled,
        isTrackIntentUser,
        rules,
        personalDetailsByLogins,
    });

    // STEP 5: Build Onyx Data
    const {optimisticData, successData, failureData, transactionOnyxValue} = buildOnyxDataForMoneyRequest({
        participant,
        isNewChatReport,
        shouldCreateNewMoneyRequestReport,
        shouldGenerateTransactionThreadReport,
        isOneOnOneSplit: isSplitExpense,
        isEditingExistingSplit,
        isReverseSplitOperation,
        rules,
        personalDetailsByLogins,
        policyParams: {
            policy,
            policyCategories,
            policyTagList,
        },
        optimisticParams: {
            chat: {
                report: chatReport,
                createdAction: optimisticCreatedActionForChat,
                reportPreviewAction,
            },
            iou: {
                report: iouReport,
                createdAction: optimisticCreatedActionForIOUReport,
                action: iouAction,
            },
            transactionParams: {
                transaction: optimisticTransaction,
                transactionThreadReport: optimisticTransactionThread,
                transactionThreadCreatedReportAction: optimisticCreatedActionForTransactionThread,
            },
            policyRecentlyUsed: {
                categories: optimisticPolicyRecentlyUsedCategories,
                tags: optimisticPolicyRecentlyUsedTags,
                currencies: optimisticPolicyRecentlyUsedCurrencies,
            },
            personalDetailListAction: optimisticPersonalDetailListAction,
            nextStep: optimisticNextStep,
            testDriveCommentReportActionID,
        },
        retryParams,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        transactionViolations,
        hasViolations,
        quickAction,
        personalDetails,
        delegateAccountID,
        isSelfDMSplit,
        selfDMReportID,
        shouldFlagNewTransactionForReportTable,
        newTransactionFlagScope,
        isTrackIntentUser,
        getCurrencyDecimals,
        isVendorMatchingBetaEnabled,
        previousIOUReportState,
        currentUserPersonalDetails,
    });

    return {
        payerAccountID,
        payerEmail,
        iouReport,
        chatReport,
        transaction: optimisticTransaction,
        iouAction,
        createdChatReportActionID: isNewChatReport ? optimisticCreatedActionForChat.reportActionID : undefined,
        createdIOUReportActionID: shouldCreateNewMoneyRequestReport ? optimisticCreatedActionForIOUReport.reportActionID : undefined,
        reportPreviewAction,
        transactionThreadReportID: optimisticTransactionThread?.reportID,
        createdReportActionIDForThread: optimisticCreatedActionForTransactionThread?.reportActionID,
        onyxData: {
            optimisticData,
            successData,
            failureData,
        },
        transactionOnyxValue,
        previousIOUReport,
    };
}

function calculateDiffAmount(
    iouReport: OnyxTypes.OnyxInputOrEntry<OnyxTypes.Report>,
    updatedTransaction: OnyxTypes.OnyxInputOrEntry<OnyxTypes.Transaction>,
    transaction: OnyxEntry<OnyxTypes.Transaction>,
): number | null {
    if (!iouReport) {
        return 0;
    }
    const isExpenseReportLocal = isExpenseOrBillReport(iouReport) || isInvoiceReportReportUtils(iouReport);
    const updatedCurrency = getCurrency(updatedTransaction);
    const currentCurrency = getCurrency(transaction);

    const currentAmount = getAmount(transaction, isExpenseReportLocal);
    const updatedAmount = getAmount(updatedTransaction, isExpenseReportLocal);

    if (updatedCurrency === currentCurrency && currentAmount === updatedAmount) {
        return 0;
    }

    if (updatedCurrency === iouReport.currency && currentCurrency === iouReport.currency) {
        return updatedAmount - currentAmount;
    }

    return null;
}

function getUpdatedMoneyRequestReportData(
    iouReport: OnyxTypes.OnyxInputOrEntry<OnyxTypes.Report>,
    updatedTransaction: OnyxTypes.OnyxInputOrEntry<OnyxTypes.Transaction>,
    transaction: OnyxEntry<OnyxTypes.Transaction>,
    isTransactionOnHold: boolean,
    policy: OnyxEntry<OnyxTypes.Policy>,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    actorAccountID?: number,
    transactionChanges?: TransactionChanges,
    // Overlaid on Onyx in the formula context — search snapshots, prior bulk-edit iterations, etc.
    additionalTransactionsForFormula: Record<string, OnyxTypes.Transaction> = {},
    iouReportNameValuePairs?: OnyxEntry<OnyxTypes.ReportNameValuePairs>,
) {
    const calculatedDiffAmount = calculateDiffAmount(iouReport, updatedTransaction, transaction);
    // Once a prior iteration made the total pending, later ones must not recompute against a stale base.
    const wasAlreadyIndeterminate = isReportTotalPending(iouReport);
    const isTotalIndeterminate = wasAlreadyIndeterminate || calculatedDiffAmount === null;
    const diff = calculatedDiffAmount ?? 0;

    let updatedMoneyRequestReport: OnyxTypes.OnyxInputOrEntry<OnyxTypes.Report>;
    if (!iouReport) {
        updatedMoneyRequestReport = null;
    } else if ((isExpenseOrBillReport(iouReport) || isInvoiceReportReportUtils(iouReport)) && !Number.isNaN(iouReport.total) && iouReport.total !== undefined) {
        // Capture previous fresh reimbursable totals before mutating, so the diff applies whether or
        // not the iouReport already had reimbursableTotal/unheldReimbursableTotal populated locally.
        const previousReimbursableTotal = getReimbursableTotal(iouReport);
        const previousUnheldReimbursableTotal = getUnheldReimbursableTotal(iouReport);
        updatedMoneyRequestReport = {
            ...iouReport,
            total: iouReport.total - diff,
        };
        if (!transaction?.reimbursable && typeof updatedMoneyRequestReport.nonReimbursableTotal === 'number') {
            updatedMoneyRequestReport.nonReimbursableTotal -= diff;
        }
        if (updatedTransaction && transaction?.reimbursable !== updatedTransaction?.reimbursable && typeof updatedMoneyRequestReport.nonReimbursableTotal === 'number') {
            updatedMoneyRequestReport.nonReimbursableTotal += updatedTransaction.reimbursable ? -updatedTransaction.amount : updatedTransaction.amount;
        }
        // Seed the freshly tracked reimbursable totals from the helpers above so the diff applies
        // even when the local copy of the report hasn't yet received the new fields.
        let nextReimbursableTotal = previousReimbursableTotal;
        if (transaction?.reimbursable) {
            nextReimbursableTotal -= diff;
        }
        if (updatedTransaction && transaction?.reimbursable !== updatedTransaction?.reimbursable) {
            nextReimbursableTotal += updatedTransaction.reimbursable ? updatedTransaction.amount : -updatedTransaction.amount;
        }
        updatedMoneyRequestReport.reimbursableTotal = nextReimbursableTotal;
        if (!isTransactionOnHold) {
            if (typeof updatedMoneyRequestReport.unheldTotal === 'number') {
                updatedMoneyRequestReport.unheldTotal -= diff;
            }
            if (!transaction?.reimbursable && typeof updatedMoneyRequestReport.unheldNonReimbursableTotal === 'number') {
                updatedMoneyRequestReport.unheldNonReimbursableTotal -= diff;
            }
            if (updatedTransaction && transaction?.reimbursable !== updatedTransaction?.reimbursable && typeof updatedMoneyRequestReport.unheldNonReimbursableTotal === 'number') {
                updatedMoneyRequestReport.unheldNonReimbursableTotal += updatedTransaction.reimbursable ? -updatedTransaction.amount : updatedTransaction.amount;
            }
            let nextUnheldReimbursableTotal = previousUnheldReimbursableTotal;
            if (transaction?.reimbursable) {
                nextUnheldReimbursableTotal -= diff;
            }
            if (updatedTransaction && transaction?.reimbursable !== updatedTransaction?.reimbursable) {
                nextUnheldReimbursableTotal += updatedTransaction.reimbursable ? updatedTransaction.amount : -updatedTransaction.amount;
            }
            updatedMoneyRequestReport.unheldReimbursableTotal = nextUnheldReimbursableTotal;
        }

        // Preserve the server's formatting when no formula input changed, and avoid baking an indeterminate total into the title.
        const hasFormulaInputChanges = transactionChanges && Object.keys(transactionChanges).some((key) => !NON_FORMULA_TRANSACTION_FIELDS.has(key));
        if (hasFormulaInputChanges && !isTotalIndeterminate) {
            const optimisticTransactions = {...additionalTransactionsForFormula};
            if (updatedTransaction?.transactionID) {
                optimisticTransactions[updatedTransaction.transactionID] = updatedTransaction;
            }
            updatedMoneyRequestReport = maybeUpdateReportNameForFormulaTitle(updatedMoneyRequestReport, policy, getCurrencyDecimals, optimisticTransactions, iouReportNameValuePairs);
        }
    } else {
        updatedMoneyRequestReport = updateIOUOwnerAndTotal(iouReport, actorAccountID ?? CONST.DEFAULT_NUMBER_ID, diff, getCurrency(transaction), false, true, isTransactionOnHold);
    }

    return {updatedMoneyRequestReport, isTotalIndeterminate};
}

function mergePolicyRecentlyUsedCategories(category: string | undefined, policyRecentlyUsedCategories: OnyxEntry<OnyxTypes.RecentlyUsedCategories>) {
    let mergedCategories: string[];
    if (category) {
        const categoriesArray = Array.isArray(policyRecentlyUsedCategories) ? policyRecentlyUsedCategories : [];
        const categoriesWithNew = [category, ...categoriesArray];
        mergedCategories = Array.from(new Set(categoriesWithNew));
    } else {
        mergedCategories = policyRecentlyUsedCategories ?? [];
    }
    return mergedCategories;
}

function mergePolicyRecentlyUsedCurrencies(currency: string | undefined, policyRecentlyUsedCurrencies: OnyxEntry<string[]>) {
    let mergedCurrencies: string[];
    const currenciesArray = Array.isArray(policyRecentlyUsedCurrencies) ? policyRecentlyUsedCurrencies : [];
    if (currency) {
        const currenciesWithNew = [currency, ...currenciesArray];
        mergedCurrencies = Array.from(new Set(currenciesWithNew));
    } else {
        mergedCurrencies = currenciesArray;
    }
    return mergedCurrencies.slice(0, CONST.IOU.MAX_RECENT_REPORTS_TO_SHOW);
}

export {
    buildMinimalTransactionForFormula,
    buildOnyxDataForMoneyRequest,
    calculateDiffAmount,
    getMoneyRequestInformation,
    getReceiptError,
    getReportPreviewReportAction,
    getTransactionWithPreservedLocalReceiptSource,
    getUpdatedMoneyRequestReportData,
    maybeUpdateReportNameForFormulaTitle,
    mergePolicyRecentlyUsedCategories,
    mergePolicyRecentlyUsedCurrencies,
};
export type {BuildOnyxDataForMoneyRequestKeys, MoneyRequestInformation, MoneyRequestInformationParams, OneOnOneIOUReport, RequestMoneyInformation};
