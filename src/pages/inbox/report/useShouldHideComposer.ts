import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {canUserPerformWriteAction, isPublicRoom, isResolvedSupportTicket, isSupportTicket} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import {isBlockedFromChatSelector} from '@selectors/BlockedFromChat';

function useShouldHideComposer(reportID: string | undefined) {
    const {isOffline} = useNetwork();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const isAnonymousUser = useIsAnonymousUser();
    const [isBlockedFromChat] = useOnyx(ONYXKEYS.NVP_BLOCKED_FROM_CHAT, {
        selector: isBlockedFromChatSelector,
    });
    const isLoadingInitialReportActions = useIsReportLoadPending(reportID);

    const shouldShowComposerOptimistically = !isAnonymousUser && isPublicRoom(report) && !!isLoadingInitialReportActions;
    const canPerformWriteAction = canUserPerformWriteAction(report, isReportArchived) ?? shouldShowComposerOptimistically;
    return !canPerformWriteAction || (isBlockedFromChat ?? false) || isResolvedSupportTicket(report) || (isOffline && isSupportTicket(report));
}

export default useShouldHideComposer;
