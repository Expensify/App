import RenderHTML from '@components/RenderHTML';
import CreatedReportForUnapprovedTransactionsAction from '@components/ReportActionItem/CreatedReportForUnapprovedTransactionsAction';
import CreateHarvestReportAction from '@components/ReportActionItem/CreateHarvestReportAction';
import ExportIntegration from '@components/ReportActionItem/ExportIntegration';
import IssueCardMessage from '@components/ReportActionItem/IssueCardMessage';
import MoneyRequestReportPreview from '@components/ReportActionItem/MoneyRequestReportPreview';
import MovedTransactionAction from '@components/ReportActionItem/MovedTransactionAction';
import SupportTicketPreview from '@components/ReportActionItem/SupportTicketPreview';
import SupportTicketSurvey from '@components/ReportActionItem/SupportTicketSurvey';
import TaskAction from '@components/ReportActionItem/TaskAction';
import TaskPreview from '@components/ReportActionItem/TaskPreview';
import TripRoomPreview from '@components/ReportActionItem/TripRoomPreview';
import UnreportedTransactionAction from '@components/ReportActionItem/UnreportedTransactionAction';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {isBillPayHistoryAction} from '@libs/BillPayReportActionUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {
    getChangedApproverActionMessage,
    getCompanyCardConnectionBroken30DaysMessage,
    getCompanyCardConsentExpiringMessage,
    getCommuterExclusionMessage,
    getCompanyCardConnectionBrokenMessage,
    getConciergeAutoSelectDistanceRateMessage,
    getDelegateSubmitMessage,
    getForwardedReportActionMessage,
    getIOUReportIDFromReportActionPreview,
    getOriginalMessage,
    getPlaidBalanceFailureMessage,
    getRenamedAction,
    getReportActionHtml,
    getSettlementAccountLockedMessage,
    getTravelNudgeMessage,
    getTravelUpdateMessage,
    isActionableCardFraudAlert,
    isActionableJoinRequest,
    isActionableMentionInviteToSubmitExpenseConfirmWhisper,
    isActionableMentionWhisper,
    isActionableReportMentionWhisper,
    isActionOfType,
    isApprovalFlowAction,
    isCardBrokenConnectionAction,
    isCardIssuedAction,
    isCreatedTaskReportAction,
    isDeletedReportPreviewWithError,
    isCreatedSupportTicketReportAction,
    isIOURequestReportAction,
    isMemberChangeAction,
    isMoneyRequestAction,
    isReimbursementDeQueuedOrCanceledAction,
    isReimbursementQueuedAction,
    isRenamedAction,
    isSimpleMessageAction,
    isTaskAction,
    isTripPreview,
} from '@libs/ReportActionsUtils';
import {getMovedActionMessage, isExpenseOrBillReport, isInvoiceReport} from '@libs/ReportUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {policyRoleSelector} from '@src/selectors/Policy';
import {getStableReportSelector} from '@src/selectors/Report';
import {isLinkedToBillSelector} from '@src/selectors/ReportNameValuePairs';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React from 'react';

import ApprovalFlowContent from './ApprovalFlowContent';
import AutoPayFeeDisclosureContent from './AutoPayFeeDisclosureContent';
import BillPayHistoryContent from './BillPayHistoryContent';
import CardBrokenConnectionContent from './CardBrokenConnectionContent';
import ChatMessageContent from './ChatMessageContent';
import ChatTransactionPreview from './ChatTransactionPreview';
import ConciergeAutoMatchVendorContent from './ConciergeAutoMatchVendorContent';
import ConfirmWhisperContent from './ConfirmWhisperContent';
import ExportFailedContent from './ExportFailedContent';
import FraudAlertContent from './FraudAlertContent';
import HomeAddressRequiredContent from './HomeAddressRequiredContent';
import IntegrationMessage from './IntegrationMessage';
import IntegrationSyncFailedMessage from './IntegrationSyncFailedMessage';
import JoinRequestContent from './JoinRequestContent';
import MemberChangeContent from './MemberChangeContent';
import MentionWhisperContent from './MentionWhisperContent';
import ModifiedExpenseContent from './ModifiedExpenseContent';
import PaymentContent from './PaymentContent';
import PolicyChangeLogContent, {isHandledPolicyChangeLogAction} from './PolicyChangeLogContent';
import ReceiptScanFailedContent from './ReceiptScanFailedContent';
import ReimbursedContent from './ReimbursedContent';
import ReimbursementDeQueuedContent from './ReimbursementDeQueuedContent';
import ReimbursementQueuedContent from './ReimbursementQueuedContent';
import RemovedFromApprovalChainContent from './RemovedFromApprovalChainContent';
import ReportActionMessageContent from './ReportActionMessageContent';
import ReportMentionWhisperContent from './ReportMentionWhisperContent';
import SimpleMessageContent from './SimpleMessageContent';
import TravelBookingDecisionContent from './TravelBookingDecisionContent';

type ActionContentRouterProps = {
    action: OnyxTypes.ReportAction;

    /** Report for this action */
    report: OnyxEntry<OnyxTypes.Report>;

    /** The chat report associated with the report for this action */
    chatReport: OnyxEntry<OnyxTypes.Report>;

    /** ID of the original report from which the given reportAction is first created */
    originalReportID?: string;

    /** The IOU/Expense report we are paying */
    iouReport?: OnyxTypes.Report;

    reportID: string | undefined;

    /** Should the comment have the appearance of being grouped with the previous comment? */
    displayAsGroup: boolean;

    draftMessage: string | undefined;
    isWhisper: boolean;

    /** Whether the report action is hovered (or context menu / emoji picker active) */
    hovered: boolean;

    /** Whether the message is moderation-hidden */
    isHidden: boolean;

    /** Toggle the hidden state of the message */
    updateHiddenState: (isHiddenValue: boolean) => void;

    isClosedExpenseReportWithNoExpenses?: boolean;

    /** Whether the report action is the "Created" action of a harvest-created expense report */
    isHarvestCreatedExpenseReport: boolean;

    /** Whether to show border for MoneyRequestReportPreviewContent */
    shouldShowBorder?: boolean;

    /** Whether the search-page UI is active */
    isOnSearch: boolean;

    /** Whether this is the newest comment of Concierge or of a custom agent that is eligible for the inline feedback prompt */
    isLatestConciergeFeedbackAction: boolean;

    setIsPaymentMethodPopoverActive: (value: boolean) => void;
    isTrackIntentUser?: boolean;
    paymentExpectedDate?: string;

    /** Whether the action is shown at the top of its thread */
    isThreadReportParentAction?: boolean;
};

function ActionContentRouter({
    action,
    report,
    chatReport,
    originalReportID,
    iouReport,
    reportID,
    displayAsGroup,
    draftMessage,
    isWhisper,
    hovered,
    isHidden,
    updateHiddenState,
    isClosedExpenseReportWithNoExpenses,
    isHarvestCreatedExpenseReport,
    shouldShowBorder,
    isOnSearch,
    setIsPaymentMethodPopoverActive,
    isTrackIntentUser,
    isLatestConciergeFeedbackAction,
    paymentExpectedDate,
    isThreadReportParentAction = false,
}: ActionContentRouterProps): React.JSX.Element | null {
    const {translate, formatTravelDate} = useLocalize();
    const styles = useThemeStyles();
    const {email: currentUserEmail} = useCurrentUserPersonalDetails();

    const [originalReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`, {selector: getStableReportSelector});
    const [policyRole] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`, {selector: policyRoleSelector});

    // Report that owns this action for mutations (thread / merged-list cases use originalReport). This is a stable projection (heartbeat fields stripped).
    const actionOwnerReportStable = originalReport ?? report;

    const actionOwnerReportID = originalReportID ?? reportID;
    const [isInvoiceLinkedToBill = false] = useOnyx(
        `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(isInvoiceReport(actionOwnerReportStable) ? actionOwnerReportID : undefined)}`,
        {selector: isLinkedToBillSelector},
    );
    const policyID = report?.policyID;
    const reportOwnerAccountID = report?.ownerAccountID;
    const isSupportTicketReport = report?.type === CONST.REPORT.TYPE.SUPPORT_TICKET;

    if (isBillPayHistoryAction(action, actionOwnerReportStable, isInvoiceLinkedToBill)) {
        return (
            <BillPayHistoryContent
                reportID={actionOwnerReportID}
                reportActionID={action.reportActionID}
            />
        );
    }

    if (isIOURequestReportAction(action)) {
        const moneyRequestOriginalMessage = isMoneyRequestAction(action) ? getOriginalMessage(action) : undefined;
        const isSplitBill = moneyRequestOriginalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.SPLIT;
        const isSplitScanWithNoAmount = isSplitBill && moneyRequestOriginalMessage?.amount === 0;
        const shouldShowSplitPreview = isSplitBill || isSplitScanWithNoAmount;

        // In a workspace/group chat the per-action preview lives in the linked expense report, so only SELF_DM
        // chats and split bills render an inline preview here. Expense reports (non-chat) render it directly.
        if (report?.type === CONST.REPORT.TYPE.CHAT && report.chatType !== CONST.REPORT.CHAT_TYPE.SELF_DM && !shouldShowSplitPreview) {
            return null;
        }
        return (
            <ChatTransactionPreview
                action={action}
                reportID={reportID}
                chatReport={report?.type === CONST.REPORT.TYPE.CHAT ? report : chatReport}
                iouReport={report?.type === CONST.REPORT.TYPE.CHAT ? iouReport : report}
                shouldShowSplitPreview={shouldShowSplitPreview}
                transactionID={shouldShowSplitPreview ? moneyRequestOriginalMessage?.IOUTransactionID : undefined}
            />
        );
    }
    if (isTripPreview(action)) {
        return (
            <TripRoomPreview
                action={action}
                isHovered={hovered}
                containerStyles={displayAsGroup ? [] : [styles.mt2]}
            />
        );
    }
    // No report left to open, so show the placeholder rather than a link to nothing.
    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW && (isClosedExpenseReportWithNoExpenses || isDeletedReportPreviewWithError(action))) {
        return <RenderHTML html={`<deleted-action>${translate('parentReportAction.deletedReport')}</deleted-action>`} />;
    }
    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
        return (
            <MoneyRequestReportPreview
                // Lists recycle cells, so this instance can be handed another report's props. Key forces a remount,
                // or `useNewTransactions` would consider the new report's transactions as newly added on top of the old report's.
                key={action.reportActionID}
                iouReportID={getIOUReportIDFromReportActionPreview(action)}
                iouReport={iouReport}
                policyID={policyID}
                chatReportID={reportID}
                chatReport={report}
                action={action}
                isHovered={hovered}
                isWhisper={isWhisper}
                onPaymentOptionsShow={() => setIsPaymentMethodPopoverActive(true)}
                onPaymentOptionsHide={() => setIsPaymentMethodPopoverActive(false)}
                shouldShowBorder={shouldShowBorder}
            />
        );
    }
    if (isTaskAction(action)) {
        return <TaskAction action={action} />;
    }
    if (isCreatedTaskReportAction(action)) {
        return (
            <TaskPreview
                style={displayAsGroup ? [] : [styles.mt1]}
                chatReportID={reportID}
                action={action}
                isHovered={hovered}
                policyID={policyID}
            />
        );
    }
    if (isCreatedSupportTicketReportAction(action)) {
        return (
            <SupportTicketPreview
                style={displayAsGroup ? [] : [styles.mt1]}
                action={action}
                isHovered={hovered}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY)) {
        return (
            <SupportTicketSurvey
                action={action}
                report={report}
                reportID={reportID}
            />
        );
    }
    if (isReimbursementQueuedAction(action)) {
        return (
            <ReimbursementQueuedContent
                action={action}
                report={report}
                iouReport={iouReport}
            />
        );
    }
    if (isReimbursementDeQueuedOrCanceledAction(action)) {
        return (
            <ReimbursementDeQueuedContent
                action={action}
                reportOwnerAccountID={reportOwnerAccountID}
            />
        );
    }
    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE) {
        return (
            <ModifiedExpenseContent
                action={action}
                policyID={policyID}
                originalReport={originalReport}
            />
        );
    }
    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_MATCH_VENDOR) {
        return (
            <ConciergeAutoMatchVendorContent
                action={action}
                originalReport={originalReport}
            />
        );
    }
    if (isApprovalFlowAction(action)) {
        return (
            <ApprovalFlowContent
                action={action}
                policyID={policyID}
                reportID={reportID}
                originalReport={originalReport}
                isTrackIntentUser={isTrackIntentUser ?? false}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU) && getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY) {
        return (
            <PaymentContent
                action={action}
                reportID={actionOwnerReportID}
                expectedDate={paymentExpectedDate}
                policyID={policyID}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSED)) {
        return (
            <ReimbursedContent
                action={action}
                reportOwnerAccountID={reportOwnerAccountID}
                originalReport={originalReport}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED)) {
        return (
            <ReceiptScanFailedContent
                reportID={reportID}
                reportType={report?.type}
                parentReportID={report?.parentReportID}
                parentReportActionID={report?.parentReportActionID}
                actionReportID={action.reportID}
                action={action}
                originalReport={originalReport}
            />
        );
    }
    if (isSupportTicketReport && (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CLOSED) || isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REOPENED))) {
        return (
            <ReportActionMessageContent
                action={action}
                displayAsGroup={displayAsGroup}
                reportID={reportID}
                isSupportTicketReport={isSupportTicketReport}
            />
        );
    }
    if (isSimpleMessageAction(action)) {
        return <SimpleMessageContent action={action} />;
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.FORWARDED)) {
        const wasAutoForwarded = getOriginalMessage(action)?.automaticAction ?? false;
        if (wasAutoForwarded) {
            return (
                <ReportActionItemBasicMessage>
                    <RenderHTML html={`<comment><muted-text>${translate('iou.automaticallyForwarded')}</muted-text></comment>`} />
                </ReportActionItemBasicMessage>
            );
        }
        return <ReportActionItemBasicMessage message={getForwardedReportActionMessage(action, translate)} />;
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REMOVED_FROM_APPROVAL_CHAIN)) {
        return <RemovedFromApprovalChainContent action={action} />;
    }
    if (isMemberChangeAction(action)) {
        return <MemberChangeContent action={action} />;
    }
    if (isHandledPolicyChangeLogAction(action)) {
        return (
            <PolicyChangeLogContent
                action={action}
                policyID={policyID}
                isThreadReportParentAction={isThreadReportParentAction}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION)) {
        return (
            <MovedTransactionAction
                action={action}
                originalReport={originalReport}
            />
        );
    }
    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.MOVED) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getMovedActionMessage(translate, action, report)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE)) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getTravelUpdateMessage(translate, action, formatTravelDate)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION)) {
        return (
            <TravelBookingDecisionContent
                action={action}
                reportID={reportID}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE)) {
        return (
            <ReportActionItemBasicMessage message="">
                {/* The helper returns plain text, so encode it before it becomes HTML or a workspace name containing an entity like `&copy;` would be parsed as markup. */}
                <RenderHTML html={`<comment><muted-text>${Str.htmlEncode(getConciergeAutoSelectDistanceRateMessage(translate, action))}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TRAVEL_NUDGE)) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getTravelNudgeMessage(translate, action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION)) {
        return (
            <UnreportedTransactionAction
                action={action}
                originalReport={originalReport}
            />
        );
    }
    if (
        action.actionName === CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN ||
        action.actionName === CONST.REPORT.ACTIONS.TYPE.CARD_UNFROZEN ||
        action.actionName === CONST.REPORT.ACTIONS.TYPE.CARD_DEACTIVATED ||
        action.actionName === CONST.REPORT.ACTIONS.TYPE.CARD_LIMIT_AMOUNT_CHANGED
    ) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getReportActionHtml(action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionableCardFraudAlert(action)) {
        return (
            <FraudAlertContent
                action={action}
                reportID={reportID}
            />
        );
    }
    if (isActionableJoinRequest(action)) {
        return (
            <JoinRequestContent
                action={action}
                actionOwnerReportID={actionOwnerReportID}
                policyID={policyID}
            />
        );
    }
    if (isActionableMentionWhisper(action)) {
        return (
            <MentionWhisperContent
                action={action}
                actionOwnerReportStable={actionOwnerReportStable}
                originalReportID={originalReportID}
                parentReport={originalReport ? report : undefined}
                policyID={policyID}
            />
        );
    }
    if (isActionableReportMentionWhisper(action)) {
        return (
            <ReportMentionWhisperContent
                action={action}
                reportID={reportID}
                actionOwnerReportStable={actionOwnerReportStable}
            />
        );
    }
    if (isActionableMentionInviteToSubmitExpenseConfirmWhisper(action)) {
        return (
            <ConfirmWhisperContent
                action={action}
                reportID={reportID}
                actionOwnerReportStable={actionOwnerReportStable}
                originalReportID={originalReportID}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.LEAVE_ROOM)) {
        return <ReportActionItemBasicMessage message={translate('report.actions.type.leftTheChat')} />;
    }
    if (isCardIssuedAction(action)) {
        return (
            <IssueCardMessage
                action={action}
                policyID={policyID}
            />
        );
    }
    if (isCardBrokenConnectionAction(action)) {
        return <CardBrokenConnectionContent action={action} />;
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION)) {
        return (
            <ExportIntegration
                action={action}
                originalReport={originalReport}
            />
        );
    }
    if (isRenamedAction(action)) {
        return <ReportActionItemBasicMessage message={getRenamedAction(translate, action, isExpenseOrBillReport(report))} />;
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED)) {
        return (
            <IntegrationSyncFailedMessage
                action={action}
                policyID={policyID}
                originalReport={originalReport}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.EXPORT_FAILED)) {
        return (
            <ExportFailedContent
                action={action}
                policyID={actionOwnerReportStable?.policyID}
                reportID={actionOwnerReportID}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE)) {
        return <IntegrationMessage action={action} />;
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN)) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getCompanyCardConnectionBrokenMessage(translate, action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN_30_DAYS)) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getCompanyCardConnectionBroken30DaysMessage(translate, action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING)) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getCompanyCardConsentExpiringMessage(translate, action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE)) {
        return (
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${getPlaidBalanceFailureMessage(translate, action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMMUTER_EXCLUSION)) {
        // Only admins can open the workspace distance settings, so members get plain text instead of a link.
        const distanceSettingsPolicyID = policyRole === CONST.POLICY.ROLE.ADMIN ? policyID : undefined;
        return (
            <ReportActionItemBasicMessage>
                <RenderHTML html={`<comment><muted-text>${getCommuterExclusionMessage(translate, action, distanceSettingsPolicyID)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED) && isHarvestCreatedExpenseReport) {
        return <CreateHarvestReportAction reportID={reportID} />;
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS)) {
        return <CreatedReportForUnapprovedTransactionsAction action={action} />;
    }
    if (
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REROUTE) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER)
    ) {
        return (
            <ReportActionItemBasicMessage>
                <RenderHTML html={`<comment><muted-text>${getChangedApproverActionMessage(translate, action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.HOME_ADDRESS_REQUIRED)) {
        return (
            <HomeAddressRequiredContent
                action={action}
                reportID={reportID}
            />
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT)) {
        const delegateSubmitMessage = getDelegateSubmitMessage(translate, action, currentUserEmail);
        if (delegateSubmitMessage) {
            return (
                <ReportActionItemBasicMessage>
                    <RenderHTML html={`<comment><muted-text>${delegateSubmitMessage}</muted-text></comment>`} />
                </ReportActionItemBasicMessage>
            );
        }
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED)) {
        return (
            <ReportActionItemBasicMessage>
                <RenderHTML html={`<comment><muted-text>${getSettlementAccountLockedMessage(translate, action)}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
        );
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE)) {
        return <AutoPayFeeDisclosureContent action={action} />;
    }

    return (
        <ChatMessageContent
            action={action}
            policyID={policyID}
            reportID={reportID}
            originalReportID={originalReportID}
            displayAsGroup={displayAsGroup}
            draftMessage={draftMessage}
            isHidden={isHidden}
            updateHiddenState={updateHiddenState}
            isOnSearch={isOnSearch}
            isLatestConciergeFeedbackAction={isLatestConciergeFeedbackAction}
        />
    );
}

export default ActionContentRouter;
