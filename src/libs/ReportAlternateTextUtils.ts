import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    BankAccountList,
    Card,
    CardList,
    PersonalDetails,
    PersonalDetailsList,
    Policy,
    PolicyTagLists,
    Report,
    ReportAction,
    ReportActions,
    ReportMetadata,
    Rule,
    Transaction,
    VisibleReportActions,
    WorkspaceCardsList,
} from '@src/types/onyx';
import type {ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type {BillPayHistoryParticipantInfo} from './getBillPayHistoryText';
import type {ReportIDToNameMap} from './ReportIDToNameMapUtils';

import {getAddAgentRuleMessage, getDeleteAgentRuleMessage, getUpdateAgentRuleMessage} from './AgentRuleChangeLogUtils';
import getBillPayHistoryText from './getBillPayHistoryText';
import {isReportMessageAttachment} from './isReportMessageAttachment';
import {formatList} from './Localize';
import {getForReportAction, getMovedReportID} from './ModifiedExpenseMessage';
import createDynamicRoute from './Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {getIsOffline} from './NetworkState';
import Parser from './Parser';
import {getLoginByAccountID, getPersonalDetailsByID, getPersonalDetailsForAccountIDs, getPersonalDetailsListByIDs, temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {getCleanedTagName, hasDynamicExternalWorkflow, isPolicyAdmin} from './PolicyUtils';
import {
    getActionableCardTransactionApprovalMessage,
    isActionableCardTransactionApprovalAction,
    getActionableCardFraudAlertResolutionMessage,
    getActionableMentionWhisperMessage,
    getAgentPromptUpdatedMessage,
    getAddedApprovalRuleMessage,
    getAddedBudgetMessage,
    getAddedCardFeedMessage,
    getAddedConnectionMessage,
    getAddedOfficeLocationMessage,
    getAddedVendorMessage,
    getApprovalLimitUpdateMessage,
    getAssignedCompanyCardMessage,
    getAutoCategorizeNewExpensesMessage,
    getAutoPayApprovedReportsEnabledMessage,
    getAutoPayFeeDisclosureMessage,
    getAutoReimbursementMessage,
    getCardConnectionBrokenMessage,
    getCardIssuedMessage,
    getCategoryTaxRateMessage,
    getChangedApproverActionMessage,
    getCompanyAddressUpdateMessage,
    getCompanyCardConnectionBroken30DaysMessage,
    getCompanyCardConsentExpiringMessage,
    getCompanyCardConnectionBrokenMessage,
    getConciergeAutoSelectDistanceRateMessage,
    getCurrencyConversionFeeMessage,
    getCurrencyDefaultTaxUpdateMessage,
    getCustomTaxNameUpdateMessage,
    getDefaultApproverUpdateMessage,
    getDelegateSubmitMessage,
    getDeletedApprovalRuleMessage,
    getDeletedBudgetMessage,
    getDeletedOfficeLocationMessage,
    getDynamicExternalWorkflowRoutedMessage,
    getExportFailedMessage,
    getExportIntegrationLastMessageText,
    getForeignCurrencyDefaultTaxUpdateMessage,
    getForwardedReportActionMessage,
    getForwardsToUpdateMessage,
    getIOUReportIDFromReportActionPreview,
    getIntegrationSyncFailedMessage,
    getInvoiceCompanyNameUpdateMessage,
    getInvoiceCompanyWebsiteUpdateMessage,
    getJoinRequestMessage,
    getLastVisibleAction,
    getLastVisibleActionIncludingTransactionThread,
    getLastVisibleMessage,
    getMarkedReimbursedMessage,
    getMergedReportsMessage,
    getMccGroupCategoryMessage,
    getMessageTextOfOldDotReportAction,
    getOneTransactionThreadReportID,
    getOriginalMessage,
    getOverLimitForwardsToUpdateMessage,
    getPlaidBalanceFailureMessage,
    getPolicyChangeLogAddEmployeeMessage,
    getPolicyChangeLogDefaultBillableMessage,
    getPolicyChangeLogDefaultReimbursableMessage,
    getPolicyChangeLogDefaultTitleEnforcedMessage,
    getPolicyChangeLogDeleteMemberMessage,
    getPolicyChangeLogEmployeeLeftMessage,
    getPolicyChangeLogMaxExpenseAgeMessage,
    getPolicyChangeLogMaxExpenseAmountMessage,
    getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage,
    getPolicyChangeLogMaxExpenseAmountNoReceiptMessage,
    getPolicyChangeLogUpdateEmployee,
    getPolicyWorkArrangementMessage,
    getReimbursedMessage,
    getReimburserUpdateMessage,
    getRemovedCardFeedMessage,
    getRemovedConnectionMessage,
    getRenamedAction,
    getRenamedCardFeedMessage,
    getReportAction,
    getReportActionActorAccountID,
    getReportActionMessageText,
    getRequireCompanyCardsEnabledMessage,
    getRequiresCategoryMessage,
    getRequiresTagMessage,
    getRoomAvatarUpdatedMessage,
    getRoomChangeLogMessage,
    getSetAutoJoinMessage,
    getSettlementAccountLockedMessage,
    getSortedReportActions,
    getSubmitsToUpdateMessage,
    getTagListNameUpdatedMessage,
    getTagListUpdatedMessage,
    getTagListUpdatedRequiredMessage,
    getTravelBookingDecisionMessage,
    getTravelUpdateMessage,
    getUnassignedCompanyCardMessage,
    getUpdateACHAccountMessage,
    getUpdateRoomDescriptionMessage,
    getUpdatedApprovalRuleMessage,
    getUpdatedAuditRateMessage,
    getUpdatedAutoHarvestingMessage,
    getUpdatedBudgetMessage,
    getUpdatedCardFeedLiabilityMessage,
    getUpdatedCardFeedStatementPeriodMessage,
    getUpdatedCardFeedReimbursableMessage,
    getUpdatedDefaultTitleMessage,
    getUpdatedEmployeeOfficeLocationMessage,
    getUpdatedIndividualBudgetNotificationMessage,
    getUpdatedManualApprovalThresholdMessage,
    getUpdatedMemberWorkArrangementMessage,
    getUpdatedMemberTravelAccessMessage,
    getUpdatedOfficeLocationMessage,
    getUpdatedOwnershipMessage,
    getUpdatedProhibitedExpensesMessage,
    getUpdatedReimbursementChoiceMessage,
    getUpdatedSharedBudgetNotificationMessage,
    getUpdatedTimeEnabledMessage,
    getUpdatedTimeRateMessage,
    getWorkspaceAttendeeTrackingUpdateMessage,
    getWorkspaceCategoriesUpdatedMessage,
    getWorkspaceCategoryUpdateMessage,
    getWorkspaceCurrencyUpdateMessage,
    getWorkspaceCustomUnitRateAddedMessage,
    getWorkspaceCustomUnitRateDeletedMessage,
    getWorkspaceCustomUnitRateImportedMessage,
    getWorkspaceCustomUnitRateUpdatedMessage,
    getWorkspaceCustomUnitSubRateDeletedMessage,
    getWorkspaceCustomUnitSubRateUpdatedMessage,
    getWorkspaceCustomUnitUpdatedMessage,
    getWorkspaceDescriptionUpdatedMessage,
    getWorkspaceRulesDocumentUpdatedMessage,
    getWorkspaceFeatureEnabledMessage,
    getWorkspaceFrequencyUpdateMessage,
    getWorkspaceReimbursementUpdateMessage,
    getWorkspaceReportFieldAddMessage,
    getWorkspaceReportFieldDeleteMessage,
    getWorkspaceReportFieldUpdateMessage,
    getWorkspaceTagUpdateMessage,
    getWorkspaceTaxUpdateMessage,
    getWorkspaceUpdateFieldMessage,
    hasPendingDEWApprove,
    hasPendingDEWSubmit,
    isActionOfType,
    isActionableAddPaymentCard,
    isActionableJoinRequest,
    isActionableMentionWhisper,
    isAddCommentAction,
    isCardIssuedAction,
    isCategoryModificationAction,
    isClosedAction,
    isCreatedAction,
    isCreatedTaskReportAction,
    isDeletedParentAction,
    isDynamicExternalWorkflowApproveFailedAction,
    isDynamicExternalWorkflowSubmitFailedAction,
    isInviteOrRemovedAction,
    isLeavePolicyAction,
    isMarkAsClosedAction,
    isModifiedExpenseAction,
    isMoneyRequestAction,
    isMovedAction,
    isMovedTransactionAction,
    isOldDotReportAction,
    isPendingRemove,
    isPolicyCopyReportAction,
    isReimbursementDeQueuedOrCanceledAction,
    isReimbursementQueuedAction,
    isRenamedAction,
    isReportActionVisible,
    isReportActionVisibleAsLastAction,
    isReportPreviewAction,
    isSplitBillAction,
    isTagModificationAction,
    isTaskAction,
    isThreadParentMessage,
    isTrackExpenseAction,
    isUnapprovedAction,
    wasActionTakenByCurrentUser,
    withDEWRoutedActionsArray,
} from './ReportActionsUtils';
import {buildMentionedReportIDToNameMapFromReportNames, buildReportIDToNameMapFromReportNames} from './ReportIDToNameMapUtils';
import {getReportName} from './ReportNameUtils';
import {getReportTransactions} from './ReportTransactions';
import {isThread} from './ReportTypeAndStatus';
import {
    canUserPerformWriteAction,
    excludeParticipantsForDisplay,
    formatReportLastMessageText,
    getDeletedParentActionMessageForChatReport,
    getDeletedTransactionMessage,
    getDisplayNameForParticipant,
    getDisplayNamesWithTooltips,
    getMovedActionMessage,
    getMovedTransactionMessage,
    parseMovedTransactionReportIDs,
    getParticipantsAccountIDsForDisplay,
    getPolicyChangeLogCopyMessage,
    getPolicyChangeMessage,
    getPolicyName,
    getReimbursementDeQueuedOrCanceledActionMessage,
    getReimbursementQueuedActionMessage,
    getMentionedReportIDsInDescriptions,
    getReportDescription,
    getReportLastMessage,
    getReportMetadata,
    getReportOrDraftReport,
    getReportPreviewMessage,
    getReportSubtitlePrefix,
    getUnreportedTransactionMessage,
    getWorkspaceNameUpdatedMessage,
    isAdminRoom,
    isAnnounceRoom,
    isArchivedNonExpenseReport,
    isChatReport as reportUtilsIsChatReport,
    isChatRoom,
    isChatThread,
    isConciergeChatReport,
    isDM,
    isDeprecatedGroupDM,
    isDomainRoom,
    isExpenseOrBillReport,
    isGroupChat as isGroupChatUtil,
    isInvoiceRoom,
    isMoneyRequestReport as reportUtilsIsMoneyRequestReport,
    isPolicyExpenseChat,
    isPolicyExpenseChat as reportUtilsIsPolicyExpenseChat,
    isSelfDM,
    isSelfDM as reportUtilsIsSelfDM,
    isSystemChat as isSystemChatUtil,
    isTaskReport,
    shouldShowMarkAsDone,
} from './ReportUtils';
import {getAddExpensifyCardRuleMessage, getRemoveExpensifyCardRuleMessage, getUpdateExpensifyCardRuleMessage} from './SpendRuleChangeLogUtils';
import StringUtils from './StringUtils';
import {getTaskCreatedMessage, getTaskReportActionMessage} from './TaskUtils';
import {getAmount as getTransactionAmount, getCurrency as getTransactionCurrency, getDescription, isScanning} from './TransactionUtils';
import {getTravelBillingFeedID} from './TravelBillingUtils';

let allReports: OnyxCollection<Report>;
// connectWithoutView is justified: this is module-level, non-render preview computation shared by LHN and Search.
// The LHN still reads the caches below, and their migration to the derived value is tracked in issue #66381.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value) => {
        allReports = value;
    },
});

/** @deprecated Use the sorted actions from useSortedReportActionsData instead. Will be removed once all flows are migrated. */
const deprecatedAllSortedReportActions: Record<string, ReportAction[]> = {};
/** @deprecated Use the transaction thread IDs from useSortedReportActionsData instead. Will be removed once all flows are migrated. */
const deprecatedCachedOneTransactionThreadReportIDs: Record<string, string | undefined> = {};

/** The values a report's preview cache entries are built from */
type PreviewCacheInputs = {
    /** The report's actions, which the sorted actions come from */
    reportActions: OnyxEntry<ReportActions>;

    /** The report, which decides whether it has a one-transaction thread */
    report: OnyxEntry<Report>;

    /** The report's chat report, which the one-transaction thread check reads for payments */
    chatReport: OnyxEntry<Report>;

    /** Whether the app was offline, which the one-transaction thread check also reads */
    isOffline: boolean;
};

/**
 * The values each report's cache entries were last built from. Onyx keeps the object of every value a write didn't
 * touch, so comparing references finds the few reports a write changed instead of sorting every report again.
 */
const previewCacheInputsByReportID = new Map<string, PreviewCacheInputs>();

// connectWithoutView is justified: this is module-level, non-render preview computation shared by LHN and Search.
// The LHN still reads these caches, and their migration to the derived value is tracked in issue #66381.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    callback: (actions) => {
        if (!actions) {
            return;
        }

        const isOffline = getIsOffline();
        let reportCount = 0;
        for (const [key, reportActions] of Object.entries(actions)) {
            reportCount++;
            const reportID = key.slice(ONYXKEYS.COLLECTION.REPORT_ACTIONS.length);
            // A write to a report alone doesn't call this callback, so the next actions write picks up the change.
            const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
            const chatReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`];
            const previousInputs = previewCacheInputsByReportID.get(reportID);
            const haveActionsChanged = !previousInputs || previousInputs.reportActions !== reportActions;
            const haveInputsChanged = haveActionsChanged || previousInputs.report !== report || previousInputs.chatReport !== chatReport || previousInputs.isOffline !== isOffline;
            if (!haveInputsChanged) {
                continue;
            }

            previewCacheInputsByReportID.set(reportID, {reportActions, report, chatReport, isOffline});
            if (haveActionsChanged) {
                // eslint-disable-next-line @typescript-eslint/no-deprecated
                deprecatedAllSortedReportActions[reportID] = getSortedReportActions(withDEWRoutedActionsArray(Object.values(reportActions ?? {})), true);
            }

            // Cache the one-transaction thread ID for O(1) lookup in renderItem.
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            deprecatedCachedOneTransactionThreadReportIDs[reportID] = getOneTransactionThreadReportID(report, chatReport, reportActions, isOffline);
        }

        // The loop gave every report in the collection an entry, so equal sizes mean no entry belongs to a removed report.
        if (previewCacheInputsByReportID.size === reportCount) {
            return;
        }

        // Previews must not keep showing the actions of a report that left Onyx.
        for (const reportID of previewCacheInputsByReportID.keys()) {
            if (`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` in actions) {
                continue;
            }
            previewCacheInputsByReportID.delete(reportID);
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            delete deprecatedAllSortedReportActions[reportID];
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            delete deprecatedCachedOneTransactionThreadReportIDs[reportID];
        }
    },
});

function getLastActorDisplayName(
    lastActorDetails: Partial<PersonalDetails> | null,
    currentUserAccountID: number,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
) {
    if (!lastActorDetails) {
        return '';
    }

    if (lastActorDetails.accountID === CONST.ACCOUNT_ID.CONCIERGE) {
        return CONST.CONCIERGE_DISPLAY_NAME;
    }

    return lastActorDetails.accountID !== currentUserAccountID
        ? lastActorDetails.firstName || temporaryGetDisplayNameOrDefault({passedPersonalDetails: lastActorDetails, translate, formatPhoneNumber})
        : translate('common.you');
}

function shouldShowLastActorDisplayName(
    report: OnyxEntry<Report>,
    lastActorDetails: Partial<PersonalDetails> | null,
    lastAction: OnyxEntry<ReportAction>,
    currentUserAccountIDParam: number,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
) {
    // Use lastAction directly instead of getLastVisibleReportAction to avoid using stale cache data
    const lastReportAction = lastAction;

    // Use report.lastActionType as fallback when report actions aren't loaded yet (e.g., on cold start)
    const lastActionName = lastReportAction?.actionName ?? report?.lastActionType;

    if (
        !lastActionName ||
        !lastActorDetails ||
        reportUtilsIsSelfDM(report) ||
        (isDM(report) && lastActorDetails.accountID !== currentUserAccountIDParam) ||
        lastActionName === CONST.REPORT.ACTIONS.TYPE.IOU
    ) {
        return false;
    }

    const lastActorDisplayName = getLastActorDisplayName(lastActorDetails, currentUserAccountIDParam, translate, formatPhoneNumber);

    if (!lastActorDisplayName) {
        return false;
    }

    return true;
}

function getLatestVisibleMoneyRequestAction(
    reportID: string,
    currentUserAccountID: number,
    canUserPerformWrite: boolean | undefined,
    sortedReportActions: ReportAction[] = [],
    visibleReportActionsData?: VisibleReportActions,
): OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> {
    return sortedReportActions.find(
        (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
            isMoneyRequestAction(reportAction) &&
            reportAction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
            isReportActionVisible(reportAction, reportID, canUserPerformWrite, visibleReportActionsData, currentUserAccountID),
    );
}

function getExpenseReportPreviewText(
    report: OnyxEntry<Report>,
    moneyRequestAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>,
    translate: LocalizedTranslate,
    transactions: Transaction[],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    const originalMessage = moneyRequestAction ? getOriginalMessage(moneyRequestAction) : undefined;
    const linkedTransaction = transactions.find((transaction) => transaction.transactionID === originalMessage?.IOUTransactionID);
    const amount = linkedTransaction ? getTransactionAmount(linkedTransaction, true) : originalMessage?.amount;
    const currency = linkedTransaction ? getTransactionCurrency(linkedTransaction) : (originalMessage?.currency ?? report?.currency);

    if (typeof amount !== 'number' || !currency) {
        return '';
    }

    const formattedAmount = convertToDisplayString(amount, currency);
    // The transaction is the source of truth. Split actions store the raw `{"comment":""}` payload as their comment
    const description = linkedTransaction ? getDescription(linkedTransaction) : originalMessage?.comment;
    const comment = Parser.htmlToText(description ?? '', {accountIDToName}).trim();

    return formatReportLastMessageText(translate('iou.expenseAmount', formattedAmount, comment || undefined));
}

type LastActionContext = {
    lastAction: OnyxEntry<ReportAction>;
    lastActionReport: OnyxEntry<Report>;
    movedFromReport: OnyxEntry<Report>;
    movedToReport: OnyxEntry<Report>;
};

function resolveLastActionContext(
    report: Report,
    isReportArchived: boolean | undefined,
    visibleReportActionsData: VisibleReportActions | undefined,
    currentUserAccountID: number,
    oneTransactionThreadReportID: string | undefined,
): LastActionContext {
    const canUserPerformWrite = canUserPerformWriteAction(report, isReportArchived);
    const lastAction = getLastVisibleActionIncludingTransactionThread(
        report.reportID,
        canUserPerformWrite,
        undefined,
        visibleReportActionsData,
        oneTransactionThreadReportID,
        currentUserAccountID,
    );
    let lastActionReport: OnyxEntry<Report>;
    if (isInviteOrRemovedAction(lastAction)) {
        const lastActionOriginalMessage = getOriginalMessage(lastAction);
        lastActionReport = lastActionOriginalMessage?.reportID ? getReportOrDraftReport({reportID: String(lastActionOriginalMessage.reportID)}) : undefined;
    }
    return {
        lastAction,
        lastActionReport,
        movedFromReport: getReportOrDraftReport({reportID: getMovedReportID(lastAction, CONST.REPORT.MOVE_TYPE.FROM)}),
        movedToReport: getReportOrDraftReport({reportID: getMovedReportID(lastAction, CONST.REPORT.MOVE_TYPE.TO)}),
    };
}

/**
 * Returns the actor's personal details, with the name saved on the action when the details have no name. A user from
 * another company, like the payer on an invoice, can have personal details with no name or login.
 */
function getActorDetailsWithActionName(
    personalDetails: OnyxEntry<PersonalDetailsList>,
    reportAction: OnyxEntry<ReportAction>,
    actorAccountID: number | undefined,
): Partial<PersonalDetails> | null {
    const actorDetails = actorAccountID ? (personalDetails?.[actorAccountID] ?? null) : null;
    const actionActorName = reportAction?.person?.at(0)?.text;
    if (!actionActorName || actorDetails?.displayName || actorDetails?.firstName || actorDetails?.login) {
        return actorDetails;
    }
    return {
        ...actorDetails,
        displayName: actionActorName,
        accountID: actorDetails?.accountID ?? actorAccountID,
    };
}

/**
 * Returns the IDs of the transactions the chat preview line needs for split and track actions.
 * Their transaction isn't part of the chat, so the caller has to pass it into getReportAlternateText.
 * The ID comes from the last visible action, the one the preview renders. The newest action can be a different one,
 * for example a deleted comment or one that is pending delete.
 */
function getSplitAndTrackTransactionIDs(
    reportOptions: Array<{item: Report; private_isArchived?: boolean}>,
    sortedActions: Record<string, ReportAction[]> | undefined,
    visibleReportActionsData: VisibleReportActions = {},
): string[] {
    const transactionIDs: string[] = [];
    for (const {item: report, private_isArchived: isReportArchived} of reportOptions) {
        const actions = sortedActions?.[report.reportID];
        if (!actions?.length) {
            continue;
        }
        const canUserPerformWrite = canUserPerformWriteAction(report, isReportArchived);
        const lastVisibleAction = actions.find((action) => isReportActionVisibleAsLastAction(action, canUserPerformWrite, visibleReportActionsData, report.reportID));
        if (!isSplitBillAction(lastVisibleAction) && !isTrackExpenseAction(lastVisibleAction)) {
            continue;
        }
        const transactionID = getOriginalMessage(lastVisibleAction)?.IOUTransactionID;
        if (transactionID) {
            transactionIDs.push(transactionID);
        }
    }
    return transactionIDs;
}

function getLastActorDisplayNameFromLastVisibleActions(
    report: OnyxEntry<Report>,
    lastActorDetails: Partial<PersonalDetails> | null,
    currentUserAccountIDParam: number,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    privateIsArchived: boolean | undefined,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    visibleReportActionsData?: VisibleReportActions,
    lastAction?: OnyxEntry<ReportAction>,
    oneTransactionThreadReportID?: string,
): string {
    const reportID = report?.reportID;
    const canUserPerformWrite = canUserPerformWriteAction(report, privateIsArchived);
    const lastReportAction =
        lastAction ??
        getLastVisibleActionIncludingTransactionThread(reportID, canUserPerformWrite, undefined, visibleReportActionsData, oneTransactionThreadReportID, currentUserAccountIDParam);

    if (lastReportAction) {
        const lastActorAccountID = getReportActionActorAccountID(lastReportAction, undefined, undefined) || report?.lastActorAccountID;
        const actorDetails = getActorDetailsWithActionName(personalDetails, lastReportAction, lastActorAccountID);

        if (actorDetails) {
            return getLastActorDisplayName(actorDetails, currentUserAccountIDParam, translate, formatPhoneNumber);
        }
    }

    return getLastActorDisplayName(lastActorDetails, currentUserAccountIDParam, translate, formatPhoneNumber);
}

/**
 * Get the last message text from the report directly or from other sources for special cases.
 */
function getLastMessageTextForReport({
    billParticipant,
    translate,
    convertToDisplayString,
    dateFnsLocale,
    report,
    personalDetails,
    lastActorDetails,
    movedFromReport,
    movedToReport,
    policy,
    isReportArchived = false,
    reportMetadata,
    visibleReportActionsDataParam,
    lastAction,
    reportAttributesDerived,
    policyTags,
    currentUserLogin,
    isTrackIntentUser = false,
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    sortedActions = deprecatedAllSortedReportActions,
    currentUserAccountID,
    oneTransactionThreadReportID,
    lastOriginalAction,
    rules,
    bankAccountList,
    formatPhoneNumber,
    lastActionTransaction,
    accountIDToName,
    isWaitingOnBankAccount = false,
    isIOUReportWaitingOnBankAccount = false,
}: {
    billParticipant?: BillPayHistoryParticipantInfo;
    translate: LocalizedTranslate;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    dateFnsLocale: DateFnsLocale | undefined;
    report: OnyxEntry<Report>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    lastActorDetails: Partial<PersonalDetails> | null;
    movedFromReport?: OnyxEntry<Report>;
    movedToReport?: OnyxEntry<Report>;
    policy?: OnyxEntry<Policy>;
    isReportArchived?: boolean;
    policyForMovingExpensesID?: string;
    reportMetadata?: OnyxEntry<ReportMetadata>;
    visibleReportActionsDataParam?: VisibleReportActions;
    lastAction: OnyxEntry<ReportAction>;
    reportAttributesDerived?: ReportNamesDerivedValue;
    policyTags?: OnyxEntry<PolicyTagLists>;
    currentUserLogin?: string;
    conciergeReportID: string | undefined;
    isTrackIntentUser?: boolean;
    // TODO: Remove optional (?) once all callers pass sortedActions. Refactor issue: https://github.com/Expensify/App/issues/66381
    sortedActions?: Record<string, ReportAction[]>;
    currentUserAccountID: number;
    oneTransactionThreadReportID?: string;
    /** The unfiltered last action of the report (some action types are filtered out of lastAction, but some checks need the actual last action) */
    lastOriginalAction: OnyxEntry<ReportAction>;
    rules: OnyxCollection<Rule>;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];

    /** The current user's bank accounts, used to name the account a report was paid with in the preview. */
    bankAccountList?: OnyxEntry<BankAccountList>;

    /** The transaction of `lastAction`. Pass it from a subscription so a memoized caller doesn't read an outdated module-level copy. */
    lastActionTransaction?: OnyxEntry<Transaction>;
    accountIDToName?: Record<string, string>;

    /** Whether `report` was paid and the payment waits for the payee to add a bank account, read from its name value pairs. Defaults to false. */
    isWaitingOnBankAccount?: boolean;

    /** Whether the payment of the report that `lastAction` previews waits for the payee to add a bank account, read from that report's name value pairs. Defaults to false. */
    isIOUReportWaitingOnBankAccount?: boolean;
}): string {
    const reportID = report?.reportID;
    const canUserPerformWrite = canUserPerformWriteAction(report, isReportArchived);
    let lastReportAction = lastAction;

    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const transactionThreadReportID = oneTransactionThreadReportID ?? (reportID ? deprecatedCachedOneTransactionThreadReportIDs[reportID] : undefined);

    const lastActionReportIDToName = buildMentionedReportIDToNameMapFromReportNames(reportAttributesDerived, [lastAction]);

    // Compute lastVisibleMessage before IOU filter — it needs IOU CREATE/TRACK for text extraction.
    const lastVisibleMessage = getLastVisibleMessage(report?.reportID, undefined, {}, lastReportAction, visibleReportActionsDataParam, currentUserAccountID, lastActionReportIDToName);

    // For one-transaction reports, filter IOU CREATE/TRACK and fall back to the parent's action (e.g. REPORT_PREVIEW).
    if (transactionThreadReportID && lastReportAction && isMoneyRequestAction(lastReportAction)) {
        const actionType = getOriginalMessage(lastReportAction)?.type ?? '';
        const isSelfDMReport = reportUtilsIsSelfDM(report);
        if (actionType === CONST.IOU.REPORT_ACTION_TYPE.CREATE || (!isSelfDMReport && actionType === CONST.IOU.REPORT_ACTION_TYPE.TRACK)) {
            const parentLastAction = getLastVisibleAction(reportID, canUserPerformWrite, {}, undefined, visibleReportActionsDataParam, currentUserAccountID);
            if (parentLastAction && isMoneyRequestAction(parentLastAction)) {
                const parentActionType = getOriginalMessage(parentLastAction)?.type ?? '';
                if (parentActionType === CONST.IOU.REPORT_ACTION_TYPE.CREATE || (!isSelfDMReport && parentActionType === CONST.IOU.REPORT_ACTION_TYPE.TRACK)) {
                    lastReportAction = undefined;
                } else {
                    lastReportAction = parentLastAction;
                }
            } else {
                lastReportAction = parentLastAction;
            }
        }
    }

    // The filter above can swap in the parent's action, so look up the rooms that action mentions too
    const reportIDToName =
        lastReportAction === lastAction ? lastActionReportIDToName : buildMentionedReportIDToNameMapFromReportNames(reportAttributesDerived, [lastAction, lastReportAction]);

    let lastMessageTextFromReport = '';

    if (isArchivedNonExpenseReport(report, isReportArchived)) {
        const archiveReason = (isClosedAction(lastOriginalAction) && getOriginalMessage(lastOriginalAction)?.reason) || CONST.REPORT.ARCHIVE_REASON.DEFAULT;
        switch (archiveReason) {
            case CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED:
            case CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY:
            case CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED:
            case CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED: {
                lastMessageTextFromReport = translate(`reportArchiveReasons.${archiveReason}`, {
                    displayName: temporaryGetDisplayNameOrDefault({passedPersonalDetails: lastActorDetails, translate, formatPhoneNumber}),
                    policyName: getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')}),
                });
                break;
            }
            case CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED: {
                lastMessageTextFromReport = translate(`reportArchiveReasons.${archiveReason}`);
                break;
            }
            default: {
                lastMessageTextFromReport = translate(`reportArchiveReasons.default`);
            }
        }
    } else if (billParticipant) {
        lastMessageTextFromReport = getBillPayHistoryText(billParticipant, personalDetails, translate, formatPhoneNumber);
    } else if (isMoneyRequestAction(lastReportAction)) {
        const properSchemaForMoneyRequestMessage = getReportPreviewMessage(
            translate,
            convertToDisplayString,
            {
                personalDetails,
                reportOrID: report,
                iouReportAction: lastReportAction,
                shouldConsiderScanningReceiptOrPendingRoute: true,
                policy,
                isForListPreview: true,
                bankAccountList,
                linkedTransaction: lastActionTransaction,
                isWaitingOnBankAccount,
            },
            formatPhoneNumber,
        );
        lastMessageTextFromReport = formatReportLastMessageText(Parser.htmlToText(properSchemaForMoneyRequestMessage, {accountIDToName}));
    } else if (isReportPreviewAction(lastReportAction)) {
        const iouReport = getReportOrDraftReport({reportID: getIOUReportIDFromReportActionPreview(lastReportAction)});
        const iouReportID = iouReport?.reportID;
        const reportCache = iouReportID ? visibleReportActionsDataParam?.[iouReportID] : undefined;
        const visibleReportActionsForIOUReport = reportCache && Object.keys(reportCache).length > 0 ? visibleReportActionsDataParam : undefined;
        const iouReportActions = iouReportID ? sortedActions?.[iouReportID] : undefined;
        const canPerformWrite = canUserPerformWriteAction(report, isReportArchived);
        const lastIOUMoneyReportAction =
            iouReportID && iouReportActions
                ? getLatestVisibleMoneyRequestAction(iouReportID, currentUserAccountID, canPerformWrite, iouReportActions, visibleReportActionsForIOUReport)
                : undefined;

        const derivedReportName = iouReportID ? reportAttributesDerived?.[iouReportID]?.reportName : undefined;
        // The invoice card can show the stored title before the derived name is ready.
        const invoiceReportName = isInvoiceRoom(report) ? getReportName(iouReport ?? undefined, derivedReportName) : '';
        if (invoiceReportName || (reportUtilsIsPolicyExpenseChat(report) && !isEmptyObject(iouReport))) {
            lastMessageTextFromReport = formatReportLastMessageText(invoiceReportName || derivedReportName || '');
        } else {
            const reportPreviewMessage = getReportPreviewMessage(
                translate,
                convertToDisplayString,
                {
                    personalDetails,
                    reportOrID: !isEmptyObject(iouReport) ? iouReport : null,
                    iouReportAction: lastIOUMoneyReportAction ?? lastReportAction,
                    shouldConsiderScanningReceiptOrPendingRoute: true,
                    isPreviewMessageForParentChatReport: reportUtilsIsChatReport(report),
                    // `policy` is the containing report's policy. A group-policy expense report renders its preview in the
                    // policy expense chat, which is handled by the branch above, so every report that reaches here shares
                    // its policy with `report` (DM/group personal reports have none; invoice rooms share the room's policy).
                    policy,
                    isForListPreview: true,
                    originalReportAction: lastReportAction,
                    bankAccountList,
                    isWaitingOnBankAccount: isIOUReportWaitingOnBankAccount,
                },
                formatPhoneNumber,
            );
            lastMessageTextFromReport = formatReportLastMessageText(Parser.htmlToText(reportPreviewMessage, {accountIDToName}));
        }
    } else if (isReimbursementQueuedAction(lastReportAction)) {
        lastMessageTextFromReport = getReimbursementQueuedActionMessage({reportAction: lastReportAction, translate, formatPhoneNumber, report});
    } else if (isReimbursementDeQueuedOrCanceledAction(lastReportAction)) {
        lastMessageTextFromReport = getReimbursementDeQueuedOrCanceledActionMessage(translate, formatPhoneNumber, lastReportAction, report?.ownerAccountID, convertToDisplayString);
    } else if (isDeletedParentAction(lastReportAction) && reportUtilsIsChatReport(report)) {
        lastMessageTextFromReport = getDeletedParentActionMessageForChatReport(lastReportAction);
    } else if (isPendingRemove(lastReportAction) && report?.reportID && isThreadParentMessage(lastReportAction, report.reportID)) {
        lastMessageTextFromReport = translate('parentReportAction.hiddenMessage');
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED)) {
        lastMessageTextFromReport = getMarkedReimbursedMessage(translate, lastReportAction);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED)) {
        lastMessageTextFromReport = getAgentPromptUpdatedMessage(translate, lastReportAction);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSED)) {
        lastMessageTextFromReport = getReimbursedMessage(
            translate,
            dateFnsLocale,
            lastReportAction,
            report?.ownerAccountID,
            getLoginByAccountID(report?.ownerAccountID, personalDetails),
            getLoginByAccountID(lastReportAction.actorAccountID, personalDetails),
            convertToDisplayString,
            currentUserAccountID,
        );
    } else if (isReportMessageAttachment({text: report?.lastMessageText ?? '', html: report?.lastMessageHtml, type: ''})) {
        lastMessageTextFromReport = `[${translate('common.attachment')}]`;
    } else if (isModifiedExpenseAction(lastReportAction)) {
        const properSchemaForModifiedExpenseMessageWithHTML = getForReportAction({
            translate,
            convertToDisplayString,
            reportAction: lastReportAction,
            policy,
            movedFromReport,
            movedToReport,
            policyTags,
            currentUserAccountID,
            currentUserLogin: currentUserLogin ?? '',
            formatPhoneNumber,
            movedFromReportName: undefined,
        });
        // Strip HTML tags for plain text display in options list
        const properSchemaForModifiedExpenseMessage = Parser.htmlToText(properSchemaForModifiedExpenseMessageWithHTML, {accountIDToName});
        lastMessageTextFromReport = formatReportLastMessageText(properSchemaForModifiedExpenseMessage, true);
    } else if (isMovedTransactionAction(lastReportAction)) {
        const {fromReportID, toReportID, displayReportID} = parseMovedTransactionReportIDs(lastReportAction);
        lastMessageTextFromReport = Parser.htmlToText(
            getMovedTransactionMessage({
                translate,
                fromReportID,
                toReportID,
                derivedReportName: displayReportID ? reportAttributesDerived?.[displayReportID]?.reportName : undefined,
            }),
            {accountIDToName},
        );
    } else if (isTaskAction(lastReportAction)) {
        lastMessageTextFromReport = formatReportLastMessageText(getTaskReportActionMessage(translate, lastReportAction).text);
    } else if (isCreatedTaskReportAction(lastReportAction)) {
        lastMessageTextFromReport = getTaskCreatedMessage(translate, lastReportAction, getReportOrDraftReport({reportID: lastReportAction?.childReportID}), false, accountIDToName);
    } else if (
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) ||
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED) ||
        isMarkAsClosedAction(lastReportAction)
    ) {
        const wasSubmittedViaHarvesting = !isMarkAsClosedAction(lastReportAction) ? (getOriginalMessage(lastReportAction)?.harvesting ?? false) : false;
        const isDEWPolicy = hasDynamicExternalWorkflow(policy);
        const isPendingAdd = lastReportAction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

        if (wasSubmittedViaHarvesting) {
            lastMessageTextFromReport = Parser.htmlToText(translate('iou.automaticallySubmitted'), {accountIDToName});
        } else if (hasPendingDEWSubmit(reportMetadata, isDEWPolicy) && isPendingAdd) {
            lastMessageTextFromReport = translate('iou.queuedToSubmitViaDEW');
        } else {
            lastMessageTextFromReport = shouldShowMarkAsDone({
                report,
                isTrackIntentUser,
                policy,
                rules,
            })
                ? translate('iou.markedAsDone', getOriginalMessage(lastReportAction)?.message)
                : translate('iou.submitted', getOriginalMessage(lastReportAction)?.message);
        }
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.APPROVED)) {
        const {automaticAction} = getOriginalMessage(lastReportAction) ?? {};
        const isDEWPolicy = hasDynamicExternalWorkflow(policy);
        const isPendingAdd = lastReportAction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

        if (automaticAction) {
            lastMessageTextFromReport = Parser.htmlToText(translate('iou.automaticallyApproved'), {accountIDToName});
        } else if (hasPendingDEWApprove(reportMetadata, isDEWPolicy) && isPendingAdd) {
            lastMessageTextFromReport = translate('iou.queuedToApproveViaDEW');
        } else {
            lastMessageTextFromReport = translate('iou.approvedMessage');
        }
    } else if (isDynamicExternalWorkflowSubmitFailedAction(lastReportAction) || isDynamicExternalWorkflowApproveFailedAction(lastReportAction)) {
        lastMessageTextFromReport = getOriginalMessage(lastReportAction)?.message ?? translate('iou.error.genericCreateFailureMessage');
    } else if (isUnapprovedAction(lastReportAction)) {
        lastMessageTextFromReport = translate('iou.unapproved');
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.FORWARDED)) {
        const {automaticAction} = getOriginalMessage(lastReportAction) ?? {};
        if (automaticAction) {
            lastMessageTextFromReport = Parser.htmlToText(translate('iou.automaticallyForwarded'), {accountIDToName});
        } else {
            lastMessageTextFromReport = getForwardedReportActionMessage(lastReportAction, translate);
        }
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.REJECTED) {
        lastMessageTextFromReport = translate('iou.rejectedThisReport');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ARCHIVE_POLICY) {
        lastMessageTextFromReport = translate('workspaceActions.archivedWorkspace');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNARCHIVE_POLICY) {
        lastMessageTextFromReport = translate('workspaceActions.unarchivedWorkspace');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_UPGRADE) {
        lastMessageTextFromReport = translate('workspaceActions.upgradedWorkspace');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE) {
        lastMessageTextFromReport = Parser.htmlToText(translate('workspaceActions.forcedCorporateUpgrade'), {accountIDToName});
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.TEAM_DOWNGRADE) {
        lastMessageTextFromReport = translate('workspaceActions.downgradedWorkspace');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_RULE) {
        lastMessageTextFromReport = translate('workspaceActions.addedRule');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULE) {
        lastMessageTextFromReport = translate('workspaceActions.updatedRule');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_RULE) {
        lastMessageTextFromReport = translate('workspaceActions.removedRule');
    } else if (isActionableAddPaymentCard(lastReportAction)) {
        lastMessageTextFromReport = getReportActionMessageText(lastReportAction);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION)) {
        const integrationName = getOriginalMessage(lastReportAction)?.label;
        lastMessageTextFromReport = getExportIntegrationLastMessageText(translate, lastReportAction, integrationName, report);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED)) {
        // RECEIPT_SCAN_FAILED is submitted by Concierge, so use the IOU action to determine edit permission
        const iouAction = getReportAction(report?.parentReportID, report?.parentReportActionID);
        const missingFields = getOriginalMessage(lastReportAction)?.missingFields;
        lastMessageTextFromReport = translate('violations.smartscanFailed', {canEdit: wasActionTakenByCurrentUser(iouAction), missingFields});
    } else if (lastReportAction?.actionName && isOldDotReportAction(lastReportAction)) {
        lastMessageTextFromReport = getMessageTextOfOldDotReportAction(translate, lastReportAction, false);
    } else if (isActionableJoinRequest(lastReportAction)) {
        lastMessageTextFromReport = getJoinRequestMessage(
            translate,
            policy?.name ?? '',
            lastReportAction,
            getPersonalDetailsByID(getOriginalMessage(lastReportAction)?.accountID, personalDetails),
        );
    } else if (
        lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.LEAVE_ROOM ||
        lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_ROOM
    ) {
        lastMessageTextFromReport = translate('report.actions.type.leftTheChat');
    } else if (lastReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.RESOLVED_DUPLICATES) {
        lastMessageTextFromReport = translate('violations.resolvedDuplicates');
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION)) {
        lastMessageTextFromReport = Parser.htmlToText(getUpdateRoomDescriptionMessage(translate, lastReportAction), {reportIDToName, accountIDToName});
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_AVATAR)) {
        lastMessageTextFromReport = getRoomAvatarUpdatedMessage(translate, lastReportAction);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.RETRACTED)) {
        lastMessageTextFromReport = translate('iou.retracted');
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.REOPENED)) {
        lastMessageTextFromReport = translate('iou.reopened');
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.CHANGE_POLICY)) {
        lastMessageTextFromReport = getPolicyChangeMessage(translate, lastReportAction);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE)) {
        lastMessageTextFromReport = getTravelUpdateMessage(translate, lastReportAction);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION)) {
        lastMessageTextFromReport = getTravelBookingDecisionMessage(translate, lastReportAction);
    } else if (isInviteOrRemovedAction(lastReportAction)) {
        lastMessageTextFromReport = getRoomChangeLogMessage(translate, lastReportAction);
    } else if (isRenamedAction(lastReportAction)) {
        lastMessageTextFromReport = getRenamedAction(translate, lastReportAction, isExpenseOrBillReport(report));
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION)) {
        lastMessageTextFromReport = getDeletedTransactionMessage(translate, lastReportAction, convertToDisplayString);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION)) {
        lastMessageTextFromReport = translate('iou.undeletedExpense');
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS)) {
        lastMessageTextFromReport = getMergedReportsMessage(translate, lastReportAction);
    } else if (
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL) ||
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.REROUTE) ||
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER)
    ) {
        lastMessageTextFromReport = Parser.htmlToText(getChangedApproverActionMessage(translate, lastReportAction), {accountIDToName});
    } else if (isMovedAction(lastReportAction)) {
        lastMessageTextFromReport = Parser.htmlToText(getMovedActionMessage(translate, lastReportAction, report), {accountIDToName});
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION)) {
        const {fromReportID} = parseMovedTransactionReportIDs(lastReportAction);
        lastMessageTextFromReport = Parser.htmlToText(
            getUnreportedTransactionMessage({
                translate,
                fromReportID,
                derivedReportName: fromReportID ? reportAttributesDerived?.[fromReportID]?.reportName : undefined,
            }),
            {accountIDToName},
        );
    } else if (isActionableMentionWhisper(lastReportAction)) {
        const targetAccountIDs = getOriginalMessage(lastReportAction)?.inviteeAccountIDs;
        lastMessageTextFromReport = Parser.htmlToText(getActionableMentionWhisperMessage(translate, lastReportAction, getPersonalDetailsListByIDs(targetAccountIDs, personalDetails)), {
            accountIDToName,
        });
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED)) {
        lastMessageTextFromReport = getDynamicExternalWorkflowRoutedMessage(lastReportAction, translate);
    } else if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE)) {
        lastMessageTextFromReport = getConciergeAutoSelectDistanceRateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT)) {
        lastMessageTextFromReport = getPolicyChangeLogMaxExpenseAmountMessage(translate, lastReportAction, convertToDisplayString);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE)) {
        lastMessageTextFromReport = getPolicyChangeLogMaxExpenseAgeMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT)) {
        lastMessageTextFromReport = getUpdateACHAccountMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME)) {
        lastMessageTextFromReport = getInvoiceCompanyNameUpdateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE)) {
        lastMessageTextFromReport = getInvoiceCompanyWebsiteUpdateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED)) {
        lastMessageTextFromReport = getAutoPayApprovedReportsEnabledMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED)) {
        lastMessageTextFromReport = getRequireCompanyCardsEnabledMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_CATEGORIZE_NEW_EXPENSES)) {
        lastMessageTextFromReport = getAutoCategorizeNewExpensesMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY)) {
        lastMessageTextFromReport = getRequiresCategoryMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG)) {
        lastMessageTextFromReport = getRequiresTagMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE)) {
        lastMessageTextFromReport = getCurrencyConversionFeeMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING)) {
        lastMessageTextFromReport = getUpdatedAutoHarvestingMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_POLICY_WORK_ARRANGEMENT)) {
        lastMessageTextFromReport = getPolicyWorkArrangementMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_WORK_ARRANGEMENT)) {
        lastMessageTextFromReport = getUpdatedMemberWorkArrangementMessage(translate, formatPhoneNumber, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_TRAVEL_ACCESS)) {
        lastMessageTextFromReport = getUpdatedMemberTravelAccessMessage(translate, formatPhoneNumber, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_OFFICE_LOCATION)) {
        lastMessageTextFromReport = getAddedOfficeLocationMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_VENDOR)) {
        lastMessageTextFromReport = getAddedVendorMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OFFICE_LOCATION)) {
        lastMessageTextFromReport = getUpdatedOfficeLocationMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_OFFICE_LOCATION)) {
        lastMessageTextFromReport = getDeletedOfficeLocationMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_OFFICE_LOCATION)) {
        lastMessageTextFromReport = getUpdatedEmployeeOfficeLocationMessage(translate, formatPhoneNumber, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT)) {
        lastMessageTextFromReport = getAutoReimbursementMessage(translate, lastReportAction, convertToDisplayString);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE)) {
        lastMessageTextFromReport = getCategoryTaxRateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY)) {
        lastMessageTextFromReport = getMccGroupCategoryMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE)) {
        lastMessageTextFromReport = getWorkspaceCustomUnitRateUpdatedMessage(translate, dateFnsLocale, lastReportAction);
    }
    if (lastReportAction?.actionName && isCategoryModificationAction(lastReportAction.actionName)) {
        lastMessageTextFromReport = getWorkspaceCategoryUpdateMessage(translate, lastReportAction, policy);
    }
    if (
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAX) ||
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAX) ||
        isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAX)
    ) {
        lastMessageTextFromReport = getWorkspaceTaxUpdateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME)) {
        lastMessageTextFromReport = getCustomTaxNameUpdateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX)) {
        lastMessageTextFromReport = getCurrencyDefaultTaxUpdateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX)) {
        lastMessageTextFromReport = getForeignCurrencyDefaultTaxUpdateMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED)) {
        lastMessageTextFromReport = getAddedCardFeedMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED)) {
        lastMessageTextFromReport = getRemovedCardFeedMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED)) {
        lastMessageTextFromReport = getRenamedCardFeedMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD)) {
        lastMessageTextFromReport = getAssignedCompanyCardMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD)) {
        lastMessageTextFromReport = getUnassignedCompanyCardMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY)) {
        lastMessageTextFromReport = getUpdatedCardFeedLiabilityMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD)) {
        lastMessageTextFromReport = getUpdatedCardFeedStatementPeriodMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE)) {
        lastMessageTextFromReport = getUpdatedCardFeedReimbursableMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED)) {
        lastMessageTextFromReport = getWorkspaceFeatureEnabledMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_AGENT_RULE)) {
        lastMessageTextFromReport = getAddAgentRuleMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AGENT_RULE)) {
        lastMessageTextFromReport = getUpdateAgentRuleMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_AGENT_RULE)) {
        lastMessageTextFromReport = getDeleteAgentRuleMessage(translate, lastReportAction);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO)) {
        // Non-React call path: pass the standalone util until this file's own convertToDisplayString threading PR.
        lastMessageTextFromReport = getOverLimitForwardsToUpdateMessage(translate, formatPhoneNumber, lastReportAction, convertToDisplayString);
    }
    if (isActionOfType(lastReportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT)) {
        // Non-React call path: pass the standalone util until this file's own convertToDisplayString threading PR.
        lastMessageTextFromReport = getApprovalLimitUpdateMessage(translate, formatPhoneNumber, lastReportAction, convertToDisplayString);
    }
    if (isPolicyCopyReportAction(lastReportAction)) {
        lastMessageTextFromReport = Parser.htmlToText(getPolicyChangeLogCopyMessage(translate, lastReportAction), {accountIDToName});
    }

    // we do not want to show report closed in LHN for non archived report so use getReportLastMessage as fallback instead of lastMessageText from report
    if (reportID && !isReportArchived && report.lastActionType === CONST.REPORT.ACTIONS.TYPE.CLOSED) {
        return lastMessageTextFromReport || (getReportLastMessage(reportID, isReportArchived, undefined, currentUserAccountID, reportIDToName).lastMessageText ?? '');
    }

    // If the last report action is a pending moderation action, get the last message text from the last visible report action
    if (reportID && !lastMessageTextFromReport && isPendingRemove(lastOriginalAction)) {
        lastMessageTextFromReport = getReportActionMessageText(lastReportAction, reportIDToName);
    }

    // If the report is a one-transaction report, get the last message text from combined report actions so the LHN can display modifications to the transaction thread or the report itself
    if (reportID && !lastMessageTextFromReport && lastReportAction && transactionThreadReportID) {
        lastMessageTextFromReport = getReportActionMessageText(lastReportAction, reportIDToName);
    }

    // If the last action is AddComment and no last message text was determined yet, use getLastVisibleMessage to get the preview text
    if (reportID && !lastMessageTextFromReport && isAddCommentAction(lastReportAction)) {
        lastMessageTextFromReport = lastVisibleMessage?.lastMessageText;
    }

    if (reportID && !lastMessageTextFromReport && reportUtilsIsMoneyRequestReport(report)) {
        const transactions = getReportTransactions(reportID);
        const scanningTransactions = transactions.filter((transaction) => isScanning(transaction));

        if (scanningTransactions.length > 0) {
            lastMessageTextFromReport = translate('iou.receiptScanning', {count: scanningTransactions.length});
        } else if (report?.transactionCount && report?.transactionCount > 0 && report?.currency) {
            const latestVisibleMoneyRequestAction = getLatestVisibleMoneyRequestAction(
                reportID,
                currentUserAccountID,
                canUserPerformWrite,
                sortedActions?.[reportID],
                visibleReportActionsDataParam,
            );
            if (isExpenseOrBillReport(report) && latestVisibleMoneyRequestAction) {
                lastMessageTextFromReport = getExpenseReportPreviewText(report, latestVisibleMoneyRequestAction, translate, transactions, convertToDisplayString, accountIDToName);
            } else if (!isExpenseOrBillReport(report)) {
                lastMessageTextFromReport = lastVisibleMessage?.lastMessageText;
            } else if (!isCreatedAction(lastReportAction)) {
                lastMessageTextFromReport =
                    formatReportLastMessageText(
                        Parser.htmlToText(
                            getReportPreviewMessage(
                                translate,
                                convertToDisplayString,
                                {
                                    personalDetails,
                                    reportOrID: report,
                                    iouReportAction: lastReportAction,
                                    shouldConsiderScanningReceiptOrPendingRoute: true,
                                    policy,
                                    isForListPreview: true,
                                    bankAccountList,
                                    isWaitingOnBankAccount,
                                },
                                formatPhoneNumber,
                            ),
                            {accountIDToName},
                        ),
                    ) || lastVisibleMessage?.lastMessageText;
            }
        } else if (report?.transactionCount === 0) {
            lastMessageTextFromReport = translate('report.noActivityYet');
        }
    }

    // If the last action differs from last original action, it means there's a hidden action (like a whisper), then use getLastVisibleMessage to get the preview text
    if (!lastMessageTextFromReport && !lastReportAction && !!lastOriginalAction) {
        return lastVisibleMessage?.lastMessageText ?? '';
    }

    // When CREATED is the only visible action left (e.g. after cross-device expense
    // deletion), return empty string so the LHN shows the welcome message instead of
    // stale report.lastMessageText.
    if (!lastMessageTextFromReport && isCreatedAction(lastReportAction)) {
        return '';
    }

    // Fallback: use the action's own message text if not handled above.
    if (!lastMessageTextFromReport && lastReportAction) {
        lastMessageTextFromReport = lastVisibleMessage?.lastMessageText ?? '';
    }

    return lastMessageTextFromReport || (report?.lastMessageText ?? '');
}

type WelcomeMessage = {phrase1?: string; messageText?: string; messageHtml?: string};

type WelcomeMessageParams = {
    report: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    invoiceReceiverPolicy: OnyxEntry<Policy>;
    participantPersonalDetailList: PersonalDetails[];
    translate: LocalizedTranslate;
    localeCompare: LocaleContextProps['localeCompare'];
    conciergeReportID: string | undefined;
    derivedReportName?: string;
    isReportArchived?: boolean;
    reportDetailsLink?: string;
    shouldShowUsePlusButtonText?: boolean;
    additionalText?: string;
    isTrackIntentUser?: boolean;
    currentUserAccountID?: number;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];

    /** Names for the rooms the room or workspace description mentions by reportID, so the text doesn't show them as #Hidden. The HTML doesn't need it. */
    reportIDToName?: ReportIDToNameMap;
    /** Resolves the names of users mentioned in a workspace description. Not passed to room welcome messages. */
    accountIDToName?: Record<string, string>;
};

function getWelcomeMessage(params: WelcomeMessageParams): WelcomeMessage {
    const {
        report,
        policy,
        invoiceReceiverPolicy,
        participantPersonalDetailList,
        translate,
        localeCompare,
        conciergeReportID,
        derivedReportName,
        isReportArchived = false,
        reportDetailsLink = '',
        shouldShowUsePlusButtonText = false,
        additionalText = '',
        isTrackIntentUser = false,
        currentUserAccountID,
        formatPhoneNumber,
        reportIDToName,
        accountIDToName,
    } = params;

    const welcomeMessage: WelcomeMessage = {};
    if (isChatThread(report) || isTaskReport(report)) {
        return welcomeMessage;
    }

    if (isChatRoom(report)) {
        return getRoomWelcomeMessage({translate, report, invoiceReceiverPolicy, derivedReportName, isReportArchived, reportDetailsLink, formatPhoneNumber, reportIDToName});
    }

    if (isPolicyExpenseChat(report)) {
        if (policy?.description) {
            welcomeMessage.messageHtml = policy.description;
            welcomeMessage.messageText = Parser.htmlToText(welcomeMessage.messageHtml, {reportIDToName, accountIDToName});
        } else if (isTrackIntentUser && report?.ownerAccountID === currentUserAccountID) {
            welcomeMessage.messageHtml = translate('reportActionsView.beginningOfChatHistoryPolicyExpenseChatTrack');
            welcomeMessage.messageText = Parser.htmlToText(welcomeMessage.messageHtml);
        } else {
            welcomeMessage.messageHtml = translate(
                'reportActionsView.beginningOfChatHistoryPolicyExpenseChat',
                getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')}),
                getDisplayNameForParticipant({accountID: report?.ownerAccountID, formatPhoneNumber, hiddenTranslation: translate('common.hidden')}),
            );
            welcomeMessage.messageText = Parser.htmlToText(welcomeMessage.messageHtml);
        }
        return welcomeMessage;
    }

    if (isSelfDM(report)) {
        welcomeMessage.messageText = translate('reportActionsView.beginningOfChatHistorySelfDM');
        return welcomeMessage;
    }

    if (isSystemChatUtil(report)) {
        welcomeMessage.messageText = translate('reportActionsView.beginningOfChatHistorySystemDM');
        return welcomeMessage;
    }
    const isMultipleParticipant = participantPersonalDetailList.length > 1;
    const displayNamesWithTooltips = getDisplayNamesWithTooltips(participantPersonalDetailList, isMultipleParticipant, localeCompare, formatPhoneNumber, translate);

    if (!displayNamesWithTooltips.length) {
        return welcomeMessage;
    }

    const userTags = displayNamesWithTooltips.map(({displayName, accountID}) => `<user-details accountid="${accountID}">${displayName ?? ''}</user-details>`);
    const usersHtml = formatList(userTags);

    let messageHtml = translate('reportActionsView.beginningOfChatHistory', usersHtml);

    // Append additional text for plus button or Concierge
    if (shouldShowUsePlusButtonText) {
        messageHtml += translate('reportActionsView.usePlusButton', additionalText);
    }
    if (isConciergeChatReport(report, conciergeReportID)) {
        messageHtml = translate('reportActionsView.askConcierge');
    }

    welcomeMessage.messageHtml = messageHtml;
    welcomeMessage.messageText = Parser.htmlToText(welcomeMessage.messageHtml);
    return welcomeMessage;
}

/**
 * Get welcome message based on room type
 */
type GetRoomWelcomeMessageParams = {
    translate: LocalizedTranslate;
    report: OnyxEntry<Report>;
    invoiceReceiverPolicy: OnyxEntry<Policy>;
    derivedReportName: string | undefined;
    isReportArchived?: boolean;
    reportDetailsLink?: string;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    reportIDToName?: ReportIDToNameMap;
};

function getRoomWelcomeMessage({
    translate,
    report,
    invoiceReceiverPolicy,
    derivedReportName,
    isReportArchived = false,
    reportDetailsLink = '',
    formatPhoneNumber,
    reportIDToName,
}: GetRoomWelcomeMessageParams): WelcomeMessage {
    const welcomeMessage: WelcomeMessage = {};
    const workspaceName = getPolicyName({report, unavailableTranslation: translate('workspace.common.unavailable')});
    const reportName = getReportName(report ?? undefined, derivedReportName);

    if (report?.description) {
        welcomeMessage.messageHtml = getReportDescription(report);
        welcomeMessage.messageText = Parser.htmlToText(welcomeMessage.messageHtml, {reportIDToName});
        return welcomeMessage;
    }

    if (isReportArchived) {
        welcomeMessage.messageHtml = translate('reportActionsView.beginningOfArchivedRoom', reportName, reportDetailsLink);
    } else if (isDomainRoom(report)) {
        welcomeMessage.messageHtml = translate('reportActionsView.beginningOfChatHistoryDomainRoom', report?.reportName ?? '');
    } else if (isAdminRoom(report)) {
        welcomeMessage.messageHtml = translate('reportActionsView.beginningOfChatHistoryAdminRoom', workspaceName);
    } else if (isAnnounceRoom(report)) {
        welcomeMessage.messageHtml = translate('reportActionsView.beginningOfChatHistoryAnnounceRoom', workspaceName);
    } else if (isInvoiceRoom(report)) {
        const payer =
            report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL
                ? getDisplayNameForParticipant({accountID: report?.invoiceReceiver?.accountID, formatPhoneNumber, hiddenTranslation: translate('common.hidden')})
                : invoiceReceiverPolicy?.name;
        const receiver = getPolicyName({report, unavailableTranslation: translate('workspace.common.unavailable')});
        welcomeMessage.messageHtml = translate('reportActionsView.beginningOfChatHistoryInvoiceRoom', payer ?? '', receiver);
    } else {
        // Message for user created rooms or other room types.
        welcomeMessage.messageHtml = translate('reportActionsView.beginningOfChatHistoryUserRoom', reportName, reportDetailsLink);
    }
    welcomeMessage.messageText = Parser.htmlToText(welcomeMessage.messageHtml);

    return welcomeMessage;
}

type GetReportAlternateTextParams = {
    billProcessorAccountID?: number;
    billParticipant?: BillPayHistoryParticipantInfo;
    report: Report;
    lastAction: ReportAction | undefined;
    lastActionReport: OnyxEntry<Report>;
    movedFromReport?: OnyxEntry<Report>;
    movedToReport?: OnyxEntry<Report>;
    card?: Card | undefined;
    lastMessageTextFromReport?: string;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    policy: OnyxEntry<Policy>;
    invoiceReceiverPolicy: OnyxEntry<Policy>;
    reportMetadata?: OnyxEntry<ReportMetadata>;
    participantPersonalDetailListExcludeCurrentUser?: PersonalDetails[];
    policyTags?: OnyxEntry<PolicyTagLists>;
    isReportArchived: boolean | undefined;
    privateIsArchived: boolean;
    conciergeReportID: string | undefined;
    reportAttributesDerived?: ReportNamesDerivedValue;
    visibleReportActionsData?: VisibleReportActions;
    sortedActions?: Record<string, ReportAction[]>;
    oneTransactionThreadReportID?: string;
    lastOriginalAction: OnyxEntry<ReportAction>;
    currentUserAccountID: number;
    currentUserLogin: string;
    isTrackIntentUser?: boolean;
    translate: LocalizedTranslate;
    localeCompare: LocaleContextProps['localeCompare'];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    dateFnsLocale: DateFnsLocale | undefined;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
    rules: OnyxCollection<Rule>;

    /** The current user's bank accounts, used to name the account a report was paid with in the preview. */
    bankAccountList?: OnyxEntry<BankAccountList>;

    /** The transaction of `lastAction`, see `getLastMessageTextForReport`. */
    lastActionTransaction?: OnyxEntry<Transaction>;

    /** Resolves the names of users mentioned in a workspace description, see `getWelcomeMessage`. */
    accountIDToName?: Record<string, string>;

    /** Whether `report` was paid and the payment waits for the payee to add a bank account, read from its name value pairs */
    isWaitingOnBankAccount: boolean;

    /** Whether the payment of the report that `lastAction` previews waits for the payee to add a bank account, read from that report's name value pairs */
    isIOUReportWaitingOnBankAccount?: boolean;
};

/**
 * Computes the alternate text (chat preview line) for a report row. Extracted verbatim from
 * SidebarUtils.getOptionData so LHN and Search share a single implementation.
 */
function getReportAlternateText({
    billProcessorAccountID,
    billParticipant,
    report,
    lastAction,
    lastActionReport,
    movedFromReport,
    movedToReport,
    card,
    lastMessageTextFromReport: lastMessageTextFromReportProp,
    personalDetails,
    policy,
    invoiceReceiverPolicy,
    reportMetadata: reportMetadataParam,
    participantPersonalDetailListExcludeCurrentUser: participantPersonalDetailListExcludeCurrentUserParam,
    policyTags,
    isReportArchived,
    privateIsArchived,
    conciergeReportID,
    reportAttributesDerived,
    visibleReportActionsData,
    sortedActions,
    oneTransactionThreadReportID,
    lastOriginalAction,
    currentUserAccountID,
    currentUserLogin,
    isTrackIntentUser,
    translate,
    localeCompare,
    formatPhoneNumber,
    dateFnsLocale,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    rules,
    bankAccountList,
    lastActionTransaction,
    accountIDToName,
    isWaitingOnBankAccount,
    isIOUReportWaitingOnBankAccount,
}: GetReportAlternateTextParams): string | undefined {
    let alternateText: string | undefined;
    const isChatRoomReport = isChatRoom(report);
    const isPolicyExpenseChatReport = isPolicyExpenseChat(report);
    const isThreadReport = isChatThread(report);
    const isTaskReportFlag = isTaskReport(report);
    const isAllowedToComment = canUserPerformWriteAction(report, isReportArchived);
    const isExpense = isExpenseOrBillReport(report);
    const reportMetadata = reportMetadataParam ?? getReportMetadata(report.reportID);
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const resolvedOneTransactionThreadReportID = oneTransactionThreadReportID ?? deprecatedCachedOneTransactionThreadReportIDs[report.reportID];
    // Built only by the branches that convert the last action's HTML or show the welcome message, because most rows take neither
    const getLastActionReportIDToName = () => buildMentionedReportIDToNameMapFromReportNames(reportAttributesDerived, [lastAction]);
    const getDescriptionsReportIDToName = () => buildReportIDToNameMapFromReportNames(reportAttributesDerived, getMentionedReportIDsInDescriptions(report, policy));
    const getParticipantPersonalDetailListExcludeCurrentUser = () => {
        if (participantPersonalDetailListExcludeCurrentUserParam) {
            return participantPersonalDetailListExcludeCurrentUserParam;
        }
        const participantAccountIDs = getParticipantsAccountIDsForDisplay(report, undefined);
        const participantAccountIDsExcludeCurrentUser = excludeParticipantsForDisplay(participantAccountIDs, report.participants ?? {}, reportMetadata, {shouldExcludeCurrentUser: true});
        return Object.values(getPersonalDetailsForAccountIDs(participantAccountIDsExcludeCurrentUser, personalDetails));
    };

    // Only the Inbox passes the bill participant, because only it reads the creation action that names the processor.
    // An archived bill's preview explains why it closed, naming the stored actor rather than the processor.
    const isBillPayHistory = !!billParticipant && !isArchivedNonExpenseReport(report, isReportArchived);
    // An unknown processor leaves the bill message without an author rather than crediting the wrong person.
    const lastActorAccountID = isBillPayHistory ? billProcessorAccountID : getReportActionActorAccountID(lastAction, undefined, undefined) || report.lastActorAccountID;
    // The stored person belongs to the receiver or vendor, so it cannot supply the processor's name.
    let lastActorDetails: ReturnType<typeof getActorDetailsWithActionName> = null;
    if (!isBillPayHistory) {
        lastActorDetails = getActorDetailsWithActionName(personalDetails, lastAction, lastActorAccountID);
    } else if (lastActorAccountID) {
        lastActorDetails = personalDetails?.[lastActorAccountID] ?? {accountID: lastActorAccountID};
    }

    const lastActorDisplayName = getLastActorDisplayName(lastActorDetails, currentUserAccountID, translate, formatPhoneNumber);
    // An empty precomputed text means "not computed yet", so `||` (not `??`) keeps the recompute fallback meaningful.
    const lastMessageTextFromReport =
        lastMessageTextFromReportProp ||
        getLastMessageTextForReport({
            billParticipant,
            translate,
            convertToDisplayString,
            dateFnsLocale,
            report,
            personalDetails,
            lastActorDetails,
            conciergeReportID,
            movedFromReport,
            movedToReport,
            policy,
            isReportArchived,
            reportMetadata,
            reportAttributesDerived,
            policyTags,
            currentUserLogin,
            lastAction,
            isTrackIntentUser,
            currentUserAccountID,
            sortedActions,
            oneTransactionThreadReportID: resolvedOneTransactionThreadReportID,
            lastOriginalAction,
            rules,
            bankAccountList,
            formatPhoneNumber,
            lastActionTransaction,
            accountIDToName,
            isWaitingOnBankAccount,
            isIOUReportWaitingOnBankAccount,
        });

    const getLastActorDisplayNamePrefix = () =>
        (!isBillPayHistory &&
            lastMessageTextFromReport.length > 0 &&
            getLastActorDisplayNameFromLastVisibleActions(
                report,
                lastActorDetails,
                currentUserAccountID,
                personalDetails,
                privateIsArchived,
                translate,
                formatPhoneNumber,
                visibleReportActionsData,
                lastAction,
                resolvedOneTransactionThreadReportID,
            )) ||
        lastActorDisplayName;

    // We need to remove sms domain in case the last message text has a phone number mention with sms domain.
    let lastMessageText = Str.removeSMSDomain(lastMessageTextFromReport);

    // Specifically for concierge chats and expense reports, which don't meet any of the conditions in the if statement below
    if (isActionableCardTransactionApprovalAction(lastAction)) {
        const approvalMessage = getActionableCardTransactionApprovalMessage(translate, lastAction, convertToDisplayString, convertToDisplayStringWithoutCurrency);
        lastMessageText = approvalMessage ? Str.htmlDecode(approvalMessage) : lastMessageText;
    } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT) && !!getDelegateSubmitMessage(translate, lastAction, currentUserLogin)) {
        lastMessageText = Parser.htmlToText(getDelegateSubmitMessage(translate, lastAction, currentUserLogin), {accountIDToName});
    }

    const isGroupChat = isGroupChatUtil(report) || isDeprecatedGroupDM(report, isReportArchived);

    const isThreadMessage = isThread(report) && lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT && lastAction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    if ((isChatRoomReport || isPolicyExpenseChatReport || isThreadReport || isTaskReportFlag || isThreadMessage || isGroupChat) && !isReportArchived) {
        const lastActionName = lastAction?.actionName ?? report.lastActionType;
        const prefix = getReportSubtitlePrefix(report);

        if (isRenamedAction(lastAction)) {
            alternateText = getRenamedAction(translate, lastAction, isExpense, lastActorDisplayName);
        } else if (isTaskAction(lastAction)) {
            alternateText = formatReportLastMessageText(getTaskReportActionMessage(translate, lastAction).text);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_ROOM) {
            const actionMessage = getReportActionMessageText(lastAction);
            alternateText = actionMessage ? `${lastActorDisplayName}: ${actionMessage}` : '';
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.LEAVE_ROOM) {
            alternateText = translate('report.actions.type.leftTheChatWithName', lastActorDisplayName);
        } else if (isInviteOrRemovedAction(lastAction)) {
            let actorDetails;
            if (lastAction.actorAccountID) {
                actorDetails = personalDetails?.[lastAction?.actorAccountID];
            }
            let actorDisplayName = lastAction?.person?.[0]?.text;
            if (!actorDetails && actorDisplayName && lastAction.actorAccountID) {
                actorDetails = {
                    displayName: actorDisplayName,
                    accountID: lastAction.actorAccountID,
                };
            }
            actorDisplayName = actorDetails ? getLastActorDisplayName(actorDetails, currentUserAccountID, translate, formatPhoneNumber) : undefined;
            const lastActionOriginalMessage = lastAction?.actionName ? getOriginalMessage(lastAction) : null;
            const targetAccountIDs = lastActionOriginalMessage?.targetAccountIDs ?? [];
            const targetAccountIDsLength = targetAccountIDs.length !== 0 ? targetAccountIDs.length : (report.lastMessageHtml?.match(/<mention-user[^>]*><\/mention-user>/g)?.length ?? 0);
            const verb =
                lastActionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM || lastActionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM
                    ? translate('workspace.invite.invited')
                    : translate('workspace.invite.removed');
            const users = translate(targetAccountIDsLength > 1 ? 'common.members' : 'common.member')?.toLocaleLowerCase();
            alternateText = formatReportLastMessageText(`${actorDisplayName ?? lastActorDisplayName}: ${verb} ${targetAccountIDsLength} ${users}`);
            const lastActionReportID = lastActionReport?.reportID;
            const roomName =
                getReportName(lastActionReport ?? undefined, lastActionReportID ? reportAttributesDerived?.[lastActionReportID]?.reportName : undefined) ||
                lastActionOriginalMessage?.roomName;
            if (roomName) {
                const preposition =
                    lastAction.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM || lastAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM
                        ? ` ${translate('workspace.invite.to')}`
                        : ` ${translate('workspace.invite.from')}`;
                alternateText += `${preposition} ${roomName}`;
            }
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME)) {
            alternateText = getWorkspaceNameUpdatedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT) && getOriginalMessage(lastAction)?.resolution) {
            alternateText = getActionableCardFraudAlertResolutionMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION)) {
            const lastActionReportIDToName = getLastActionReportIDToName();
            alternateText = StringUtils.lineBreaksToSpaces(
                Parser.htmlToText(getWorkspaceDescriptionUpdatedMessage(translate, lastAction, lastActionReportIDToName), {reportIDToName: lastActionReportIDToName, accountIDToName}),
            );
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULES_DOCUMENT)) {
            alternateText = Parser.htmlToText(getWorkspaceRulesDocumentUpdatedMessage(translate, lastAction, true), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY)) {
            alternateText = getWorkspaceCurrencyUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REPORTING_FREQUENCY)) {
            alternateText = getWorkspaceFrequencyUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ARCHIVE_POLICY)) {
            alternateText = translate('workspaceActions.archivedWorkspace');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNARCHIVE_POLICY)) {
            alternateText = translate('workspaceActions.unarchivedWorkspace');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_UPGRADE)) {
            alternateText = translate('workspaceActions.upgradedWorkspace');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE)) {
            alternateText = Parser.htmlToText(translate('workspaceActions.forcedCorporateUpgrade'), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.TEAM_DOWNGRADE)) {
            alternateText = translate('workspaceActions.downgradedWorkspace');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED)) {
            alternateText = Parser.htmlToText(getIntegrationSyncFailedMessage(translate, lastAction), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.EXPORT_FAILED)) {
            alternateText = getExportFailedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN)) {
            alternateText = Parser.htmlToText(getCompanyCardConnectionBrokenMessage(translate, lastAction), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN_30_DAYS)) {
            alternateText = Parser.htmlToText(getCompanyCardConnectionBroken30DaysMessage(translate, lastAction), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING)) {
            alternateText = Parser.htmlToText(getCompanyCardConsentExpiringMessage(translate, lastAction), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN)) {
            alternateText = Parser.htmlToText(getCardConnectionBrokenMessage(undefined, getOriginalMessage(lastAction)?.cardName, translate, false), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN_30_DAYS)) {
            alternateText = Parser.htmlToText(getCardConnectionBrokenMessage(undefined, getOriginalMessage(lastAction)?.cardName, translate, true), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE)) {
            alternateText = Parser.htmlToText(getPlaidBalanceFailureMessage(translate, lastAction), {accountIDToName});
        } else if (lastAction?.actionName && isCategoryModificationAction(lastAction.actionName)) {
            alternateText = getWorkspaceCategoryUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORIES)) {
            alternateText = getWorkspaceCategoriesUpdatedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_TAGS)) {
            alternateText = translate('workspaceActions.importTags');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_ALL_TAGS)) {
            alternateText = translate('workspaceActions.deletedAllTags');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_RULE)) {
            alternateText = translate('workspaceActions.addedRule');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULE)) {
            alternateText = translate('workspaceActions.updatedRule');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_RULE)) {
            alternateText = translate('workspaceActions.removedRule');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST)) {
            alternateText = getTagListUpdatedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_REQUIRED)) {
            alternateText = getTagListUpdatedRequiredMessage(translate, lastAction);
        } else if (
            isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAX) ||
            isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAX) ||
            isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAX)
        ) {
            alternateText = getWorkspaceTaxUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME)) {
            alternateText = getCustomTaxNameUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX)) {
            alternateText = getCurrencyDefaultTaxUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX)) {
            alternateText = getForeignCurrencyDefaultTaxUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_NAME)) {
            alternateText = getCleanedTagName(getTagListNameUpdatedMessage(translate, lastAction) ?? '');
        } else if (isTagModificationAction(lastAction?.actionName ?? '')) {
            alternateText = getCleanedTagName(getWorkspaceTagUpdateMessage(translate, lastAction) ?? '');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT)) {
            alternateText = getWorkspaceCustomUnitUpdatedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_CUSTOM_UNIT_RATES)) {
            alternateText = getWorkspaceCustomUnitRateImportedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE)) {
            alternateText = getWorkspaceCustomUnitRateAddedMessage(translate, dateFnsLocale, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE)) {
            alternateText = getWorkspaceCustomUnitRateUpdatedMessage(translate, dateFnsLocale, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_RATE)) {
            alternateText = getWorkspaceCustomUnitRateDeletedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_SUB_RATE)) {
            alternateText = getWorkspaceCustomUnitSubRateUpdatedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_SUB_RATE)) {
            alternateText = getWorkspaceCustomUnitSubRateDeletedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_REPORT_FIELD)) {
            alternateText = getWorkspaceReportFieldAddMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REPORT_FIELD)) {
            alternateText = getWorkspaceReportFieldUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_REPORT_FIELD)) {
            alternateText = getWorkspaceReportFieldDeleteMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD) {
            alternateText = getWorkspaceUpdateFieldMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED) {
            alternateText = getWorkspaceFeatureEnabledMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_IS_ATTENDEE_TRACKING_ENABLED) {
            alternateText = getWorkspaceAttendeeTrackingUpdateMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED) {
            alternateText = getRequireCompanyCardsEnabledMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_CATEGORIZE_NEW_EXPENSES) {
            alternateText = getAutoCategorizeNewExpensesMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY) {
            alternateText = getRequiresCategoryMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG) {
            alternateText = getRequiresTagMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE) {
            alternateText = getCurrencyConversionFeeMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED) {
            alternateText = getAutoPayApprovedReportsEnabledMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT) {
            alternateText = getAutoReimbursementMessage(translate, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE) {
            alternateText = getCategoryTaxRateMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY) {
            alternateText = getMccGroupCategoryMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_APPROVER) {
            alternateText = getDefaultApproverUpdateMessage(translate, formatPhoneNumber, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_SUBMITS_TO) {
            alternateText = getSubmitsToUpdateMessage(translate, formatPhoneNumber, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FORWARDS_TO) {
            alternateText = getForwardsToUpdateMessage(translate, formatPhoneNumber, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO) {
            alternateText = getOverLimitForwardsToUpdateMessage(translate, formatPhoneNumber, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT) {
            alternateText = getApprovalLimitUpdateMessage(translate, formatPhoneNumber, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME) {
            alternateText = getInvoiceCompanyNameUpdateMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE) {
            alternateText = getInvoiceCompanyWebsiteUpdateMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSER) {
            alternateText = getReimburserUpdateMessage(translate, formatPhoneNumber, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_ENABLED) {
            alternateText = getWorkspaceReimbursementUpdateMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT) {
            alternateText = getUpdateACHAccountMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS) {
            alternateText = getCompanyAddressUpdateMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT) {
            alternateText = getPolicyChangeLogMaxExpenseAmountNoReceiptMessage(translate, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT) {
            alternateText = getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage(translate, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT) {
            alternateText = getPolicyChangeLogMaxExpenseAmountMessage(translate, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE) {
            alternateText = getPolicyChangeLogMaxExpenseAgeMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_BILLABLE) {
            alternateText = getPolicyChangeLogDefaultBillableMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_REIMBURSABLE) {
            alternateText = getPolicyChangeLogDefaultReimbursableMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE_ENFORCED) {
            alternateText = getPolicyChangeLogDefaultTitleEnforcedMessage(translate, lastAction);
        } else if (isLeavePolicyAction(lastAction)) {
            alternateText = getPolicyChangeLogEmployeeLeftMessage(translate, formatPhoneNumber, lastAction, getPersonalDetailsByID(lastAction.actorAccountID, personalDetails), true);
        } else if (isCardIssuedAction(lastAction)) {
            alternateText = getCardIssuedMessage({reportAction: lastAction, expensifyCard: card, translate, currentUserAccountID, buildDynamicRoute: createDynamicRoute});
        } else if (lastAction && isOldDotReportAction(lastAction)) {
            alternateText = getMessageTextOfOldDotReportAction(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION) {
            alternateText = StringUtils.lineBreaksToSpaces(
                Parser.htmlToText(getUpdateRoomDescriptionMessage(translate, lastAction), {reportIDToName: getLastActionReportIDToName(), accountIDToName}),
            );
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_AVATAR) {
            alternateText = getRoomAvatarUpdatedMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EMPLOYEE) {
            alternateText = getPolicyChangeLogAddEmployeeMessage(translate, formatPhoneNumber, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE) {
            alternateText = getPolicyChangeLogUpdateEmployee(translate, formatPhoneNumber, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE) {
            alternateText = getPolicyChangeLogDeleteMemberMessage(translate, formatPhoneNumber, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION)) {
            const {fromReportID} = parseMovedTransactionReportIDs(lastAction);
            alternateText = Parser.htmlToText(
                getUnreportedTransactionMessage({
                    translate,
                    fromReportID,
                    derivedReportName: fromReportID ? reportAttributesDerived?.[fromReportID]?.reportName : undefined,
                }),
                {accountIDToName},
            );
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_RATE) {
            alternateText = getReportActionMessageText(lastAction) ?? '';
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_INTEGRATION) {
            alternateText = getAddedConnectionMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_INTEGRATION) {
            alternateText = getRemovedConnectionMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED)) {
            alternateText = getAddedCardFeedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED)) {
            alternateText = getRemovedCardFeedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED)) {
            alternateText = getRenamedCardFeedMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD)) {
            alternateText = getAssignedCompanyCardMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD)) {
            alternateText = getUnassignedCompanyCardMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY)) {
            alternateText = getUpdatedCardFeedLiabilityMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD)) {
            alternateText = getUpdatedCardFeedStatementPeriodMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE)) {
            alternateText = getUpdatedCardFeedReimbursableMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUDIT_RATE) {
            alternateText = getUpdatedAuditRateMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE) {
            alternateText = getAddedApprovalRuleMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_APPROVER_RULE) {
            alternateText = getDeletedApprovalRuleMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVER_RULE) {
            alternateText = getUpdatedApprovalRuleMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EXPENSIFY_CARD_RULE) {
            alternateText = getAddExpensifyCardRuleMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EXPENSIFY_CARD_RULE) {
            alternateText = getUpdateExpensifyCardRuleMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_EXPENSIFY_CARD_RULE) {
            alternateText = getRemoveExpensifyCardRuleMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_AGENT_RULE) {
            alternateText = StringUtils.lineBreaksToSpaces(getAddAgentRuleMessage(translate, lastAction));
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AGENT_RULE) {
            alternateText = StringUtils.lineBreaksToSpaces(getUpdateAgentRuleMessage(translate, lastAction));
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_AGENT_RULE) {
            alternateText = StringUtils.lineBreaksToSpaces(getDeleteAgentRuleMessage(translate, lastAction));
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MANUAL_APPROVAL_THRESHOLD) {
            alternateText = getUpdatedManualApprovalThresholdMessage(translate, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_BUDGET) {
            alternateText = getAddedBudgetMessage(translate, lastAction, policy);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_BUDGET) {
            alternateText = getUpdatedBudgetMessage(translate, lastAction, policy);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_BUDGET) {
            alternateText = getDeletedBudgetMessage(translate, lastAction, policy);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_ENABLED) {
            alternateText = getUpdatedTimeEnabledMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_RATE) {
            alternateText = getUpdatedTimeRateMessage(translate, lastAction, convertToDisplayString);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_PROHIBITED_EXPENSES) {
            alternateText = getUpdatedProhibitedExpensesMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_CHOICE) {
            alternateText = getUpdatedReimbursementChoiceMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_AUTO_JOIN) {
            alternateText = getSetAutoJoinMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE) {
            alternateText = getUpdatedDefaultTitleMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING) {
            alternateText = getUpdatedAutoHarvestingMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INDIVIDUAL_BUDGET_NOTIFICATION) {
            alternateText = getUpdatedIndividualBudgetNotificationMessage(translate, lastAction);
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SHARED_BUDGET_NOTIFICATION) {
            alternateText = getUpdatedSharedBudgetNotificationMessage(translate, lastAction);
        } else if (isPolicyCopyReportAction(lastAction)) {
            alternateText = Parser.htmlToText(getPolicyChangeLogCopyMessage(translate, lastAction), {accountIDToName});
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.RETRACTED) {
            alternateText = translate('iou.retracted');
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.REOPENED) {
            alternateText = translate('iou.reopened');
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION) {
            alternateText = translate('iou.undeletedExpense');
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS)) {
            alternateText = getMergedReportsMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE)) {
            alternateText = getTravelUpdateMessage(translate, lastAction);
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION)) {
            alternateText = getTravelBookingDecisionMessage(translate, lastAction);
        } else if (
            isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL) ||
            isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.REROUTE) ||
            isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER)
        ) {
            alternateText = Parser.htmlToText(getChangedApproverActionMessage(translate, lastAction), {accountIDToName});
        } else if (lastAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OWNERSHIP) {
            alternateText = Parser.htmlToText(getUpdatedOwnershipMessage(translate, lastAction, policy), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION)) {
            const {fromReportID, toReportID, displayReportID} = parseMovedTransactionReportIDs(lastAction);
            alternateText = Parser.htmlToText(
                getMovedTransactionMessage({
                    translate,
                    fromReportID,
                    toReportID,
                    derivedReportName: displayReportID ? reportAttributesDerived?.[displayReportID]?.reportName : undefined,
                }),
                {accountIDToName},
            );
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED)) {
            alternateText = Parser.htmlToText(getSettlementAccountLockedMessage(translate, lastAction), {accountIDToName});
        } else if (isActionOfType(lastAction, CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE)) {
            alternateText = Parser.htmlToText(getAutoPayFeeDisclosureMessage(translate, lastAction, getPersonalDetailsByID(getOriginalMessage(lastAction)?.accountID, personalDetails)), {
                accountIDToName,
            });
        } else if (lastAction?.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW && lastActorDisplayName && lastMessageTextFromReport) {
            alternateText = formatReportLastMessageText(`${getLastActorDisplayNamePrefix()}: ${lastMessageText}`);
        } else {
            alternateText =
                lastMessageTextFromReport.length > 0
                    ? formatReportLastMessageText(Parser.htmlToText(lastMessageText, {accountIDToName}))
                    : getLastVisibleMessage(report.reportID, isAllowedToComment, {}, lastAction, visibleReportActionsData, currentUserAccountID, getLastActionReportIDToName())
                          ?.lastMessageText;

            if (!alternateText) {
                alternateText = formatReportLastMessageText(
                    getWelcomeMessage({
                        report,
                        policy,
                        invoiceReceiverPolicy,
                        participantPersonalDetailList: getParticipantPersonalDetailListExcludeCurrentUser(),
                        translate,
                        localeCompare,
                        conciergeReportID,
                        derivedReportName: reportAttributesDerived?.[report.reportID]?.reportName,
                        isReportArchived,
                        isTrackIntentUser,
                        currentUserAccountID,
                        formatPhoneNumber,
                        reportIDToName: getDescriptionsReportIDToName(),
                        accountIDToName,
                    }).messageText ?? translate('report.noActivityYet'),
                );
            }
        }
        alternateText = prefix + alternateText;
    } else {
        if (!lastMessageText) {
            lastMessageText = formatReportLastMessageText(
                getWelcomeMessage({
                    report,
                    policy,
                    invoiceReceiverPolicy,
                    participantPersonalDetailList: getParticipantPersonalDetailListExcludeCurrentUser(),
                    translate,
                    localeCompare,
                    conciergeReportID,
                    derivedReportName: reportAttributesDerived?.[report.reportID]?.reportName,
                    isReportArchived,
                    formatPhoneNumber,
                    reportIDToName: getDescriptionsReportIDToName(),
                    accountIDToName,
                }).messageText || translate('report.noActivityYet'),
            );
        }
        if (shouldShowLastActorDisplayName(report, lastActorDetails, lastAction, currentUserAccountID, translate, formatPhoneNumber) && !isReportArchived) {
            alternateText = `${getLastActorDisplayNamePrefix()}: ${formatReportLastMessageText(lastMessageText)}`;
        } else {
            alternateText = formatReportLastMessageText(lastMessageText);
        }
    }

    return alternateText;
}

function getExpensifyCardFromReportAction({
    reportAction,
    policy,
    cardList,
    workspaceCardList,
}: {
    reportAction: OnyxEntry<ReportAction>;
    policy: OnyxEntry<Policy>;
    cardList: OnyxEntry<CardList>;
    workspaceCardList: OnyxCollection<WorkspaceCardsList>;
}): Card | undefined {
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;

    const cardIssuedActionOriginalMessage = isCardIssuedAction(reportAction) ? getOriginalMessage(reportAction) : undefined;
    const cardID = cardIssuedActionOriginalMessage?.cardID ?? CONST.DEFAULT_NUMBER_ID;
    if (!isPolicyAdmin(policy)) {
        return cardList?.[cardID];
    }

    // Issued Expensify Cards live on one of two Onyx keys: regular cards on the 2-segment key,
    // Travel Billing cards on the `_TRAVEL_US` variant. Check both.
    return (
        workspaceCardList?.[`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`]?.[cardID] ??
        workspaceCardList?.[`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${getTravelBillingFeedID(workspaceAccountID)}`]?.[cardID] ??
        cardList?.[cardID]
    );
}

export {
    getExpensifyCardFromReportAction,
    getLastActorDisplayName,
    getLastActorDisplayNameFromLastVisibleActions,
    getSplitAndTrackTransactionIDs,
    getLastMessageTextForReport,
    getReportAlternateText,
    getWelcomeMessage,
    resolveLastActionContext,
    shouldShowLastActorDisplayName,
};
