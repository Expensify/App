/** Whether the report's composer is unavailable. The footer and the message list share it so the list only makes room for a visible composer. */
import useNetwork from '@hooks/useNetwork';
import useOnyxState from '@hooks/useOnyxState';

import {isTransactionThread} from '@libs/ReportActionsUtils';
import {canUserPerformWriteAction, isArchivedReport, isExpenseOrBillReport, isExpenseReport, isPolicyAdmin, isResolvedSupportTicket, isSupportTicket} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isBlockedFromChatSelector} from '@selectors/BlockedFromChat';
import {getParentReportActionSelector} from '@selectors/ReportAction';
import {isAnonymousSessionSelector} from '@selectors/Session';

function useShouldHideComposer(reportID: string | undefined) {
    const {isOffline} = useNetwork();

    return useOnyxState((state) => {
        const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        const parentReport = state[`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`];
        const parentReportAction = getParentReportActionSelector(state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.parentReportID}`], report?.parentReportActionID);
        const isExpenseThread = isExpenseOrBillReport(parentReport) && isTransactionThread(parentReportAction);
        const isArchivedRoom = isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]) && !isExpenseReport(report) && !isExpenseThread;
        const canWriteUnlessArchived = canUserPerformWriteAction(
            report,
            false,
            isPolicyAdmin(state[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`]),
            isAnonymousSessionSelector(state[ONYXKEYS.SESSION]),
            parentReportAction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        );
        return (
            isArchivedRoom ||
            !canWriteUnlessArchived ||
            isBlockedFromChatSelector(state[ONYXKEYS.NVP_BLOCKED_FROM_CHAT]) ||
            isResolvedSupportTicket(report) ||
            (isOffline && isSupportTicket(report))
        );
    });
}

export default useShouldHideComposer;
