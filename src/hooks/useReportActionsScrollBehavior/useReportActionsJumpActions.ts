/**
 * What the "Latest messages" pill and the action badge do when pressed: jump to the unread marker, the newest message
 * (loading the live tail when it isn't loaded yet), or the action badge target.
 */
import type {ReportScrollManagerData} from '@hooks/useReportScrollManager/types';

import CONST from '@src/CONST';

import type {UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult} from './types';

type UseReportActionsJumpActionsParams = Pick<UseReportActionsScrollBehaviorParams, 'markNewestActionAsRead' | 'unreadMarkerReportActionIndex' | 'actionBadgeTargetIndex'> &
    Pick<UseReportActionsScrollBehaviorResult, 'stopLinkedMessagePositioning'> & {
        reportScrollManager: ReportScrollManagerData;

        /** Whether the loaded actions reach the newest action of the report */
        hasNewestReportAction: boolean;

        /** Whether the composer is expanded over the list */
        isComposerFullSize: boolean;

        /** Loads the newest page when the loaded actions don't reach it, and leaves the list on it once it has arrived */
        requestLiveTailJump: () => void;

        setIsFloatingMessageCounterVisible: (isVisible: boolean) => void;

        setIsActionBadgeAboveViewport: (isAbove: boolean) => void;

        setIsActionBadgeBelowViewport: (isBelow: boolean) => void;
    };

function useReportActionsJumpActions({
    markNewestActionAsRead,
    unreadMarkerReportActionIndex,
    actionBadgeTargetIndex,
    stopLinkedMessagePositioning,
    reportScrollManager,
    hasNewestReportAction,
    isComposerFullSize,
    requestLiveTailJump,
    setIsFloatingMessageCounterVisible,
    setIsActionBadgeAboveViewport,
    setIsActionBadgeBelowViewport,
}: UseReportActionsJumpActionsParams): Pick<UseReportActionsScrollBehaviorResult, 'scrollToBottomAndMarkReportAsRead' | 'scrollToLatest' | 'scrollToActionBadgeTarget'> {
    const jumpToReportAction = (destination: 'unread' | 'latest') => {
        stopLinkedMessagePositioning();
        setIsFloatingMessageCounterVisible(false);

        if (destination === 'unread' && unreadMarkerReportActionIndex >= 0) {
            reportScrollManager.scrollToIndex(unreadMarkerReportActionIndex, {viewPosition: 0, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
            if (hasNewestReportAction) {
                markNewestActionAsRead();
            }
            return;
        }

        if (!hasNewestReportAction) {
            // Scrolling now would only reach the end of the loaded page, so the list leaves it once the newest page has arrived.
            requestLiveTailJump();
            return;
        }
        reportScrollManager.scrollToBottom();
        markNewestActionAsRead();
    };

    const scrollToActionBadgeTarget = () => {
        if (actionBadgeTargetIndex < 0) {
            return;
        }
        stopLinkedMessagePositioning();
        // The expanded composer covers the list, so the target never becomes viewable to hide the pill
        if (isComposerFullSize) {
            setIsActionBadgeAboveViewport(false);
            setIsActionBadgeBelowViewport(false);
            setIsFloatingMessageCounterVisible(false);
        }
        // `animated` is explicit because native defaults to an instant jump, which would teleport the list and lose the user's place.
        reportScrollManager.scrollToIndex(actionBadgeTargetIndex, {animated: true, viewPosition: 0, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
    };

    return {scrollToBottomAndMarkReportAsRead: () => jumpToReportAction('unread'), scrollToLatest: () => jumpToReportAction('latest'), scrollToActionBadgeTarget};
}

export default useReportActionsJumpActions;
