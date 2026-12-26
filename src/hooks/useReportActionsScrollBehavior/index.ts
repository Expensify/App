/**
 * Scroll behavior of the main chat list: where it opens, when it follows new messages, the unread and action badge
 * pills, and what those pills do when pressed. Composes the focused hooks in this folder.
 */
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useReportScrollManager from '@hooks/useReportScrollManager';

import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import {isCreatedAction, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {isThread} from '@libs/ReportTypeAndStatus';
import {getReportLastVisibleActionCreated} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import useReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';
import useReportUnreadMessageScrollTracking from '@pages/inbox/report/useReportUnreadMessageScrollTracking';

import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {reportLastVisibleActionCreatedSelector} from '@src/selectors/Report';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useRoute} from '@react-navigation/native';
import {useEffect, useEffectEvent, useState} from 'react';

import type {ReadyReportActionsList, UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult} from './types';

import useReportActionsAutoScroll from './useReportActionsAutoScroll';
import useReportActionsJumpActions from './useReportActionsJumpActions';
import useReportActionsOpeningPosition from './useReportActionsOpeningPosition';

function useReportActionsScrollBehavior({
    listID,
    reportID,
    transactionThreadReport,
    sortedVisibleReportActions,
    renderedVisibleReportActions,
    reportActionIDToDisplayIndex,
    keyExtractor,
    markNewestActionAsRead,
    completeSkippedMarkAsRead,
    unreadMarkerReportActionID,
    unreadMarkerReportActionIndex,
    hasNewerActions,
    actionBadgeTargetIndex,
    sortedAllReportActionsForPagination,
    treatAsNoPaginationAnchor,
    setTreatAsNoPaginationAnchor,
}: UseReportActionsScrollBehaviorParams): UseReportActionsScrollBehaviorResult {
    const reportScrollManager = useReportScrollManager();
    const {scrollOffsetRef, syncScrollSharedValues, getListRef} = useActionListContext();
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const linkedReportActionID = route?.params?.reportActionID;
    const backTo = route?.params?.backTo;
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    // The list holds the stable report, which leaves out the last action time
    const [reportLastVisibleAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: reportLastVisibleActionCreatedSelector});
    const [isReportThread = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: isThread});

    const newestAction = sortedVisibleReportActions.at(0);
    const lastVisibleActionCreated = getReportLastVisibleActionCreated(reportLastVisibleAction, transactionThreadReport);
    // A report preview can be the newest loaded action of a historical page. While newer pages are missing, loading
    // the next one must not read as a new message, or each page would scroll to its end and request another.
    const hasNewestReportAction = !hasNewerActions && (newestAction?.created === lastVisibleActionCreated || isReportPreviewAction(newestAction));
    // Only a report that isn't a thread shows welcome content in its created row. A thread's created row shows the parent message, the task or the expense, which can be taller than the window.
    const hasMessages = hasNewerActions || isReportThread || renderedVisibleReportActions.some((action) => !isCreatedAction(action));

    const [readyList, setReadyList] = useState<ReadyReportActionsList>();

    const {
        initialScrollIndex,
        initialScrollIndexParams,
        shouldShowNewerActionsSkeleton,
        shouldShowSkeletonBelowLinkedAction,
        hasRowsBelowLinkedAction,
        hideSkeletonBelowLinkedAction,
        onReady,
        onItemSizeChanged,
        trackLinkedMessageScroll,
        stopLinkedMessagePositioning,
        isLinkedActionSettling,
        unreadExpenseID,
    } = useReportActionsOpeningPosition({
        listID,
        reportID,
        sortedVisibleReportActions,
        renderedVisibleReportActions,
        reportActionIDToDisplayIndex,
        keyExtractor,
        unreadMarkerReportActionID,
        hasNewerActions,
        shouldScrollToLatest: route?.params?.[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST],
        linkedReportActionID,
        readyList,
    });

    const shouldDisablePillTracking = readyList?.listID !== listID;

    const {
        isFloatingMessageCounterVisible,
        setIsFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        setIsActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        setIsActionBadgeBelowViewport,
        trackVerticalScrolling,
        onViewableItemsChanged,
        updatePillVisibility,
    } = useReportUnreadMessageScrollTracking({
        reportID,
        currentVerticalScrollingOffsetRef: scrollOffsetRef,
        onUnreadActionVisible: completeSkippedMarkAsRead,
        hasNewerActions,
        unreadMarkerReportActionIndex,
        isInverted: false,
        // The list is hidden behind the expanded composer, so scrolling it must not bring the Latest messages pill back
        shouldDisablePillTracking: shouldDisablePillTracking || isComposerFullSize,
        onTrackScrolling: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
            const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
            const distanceToNewestEnd = contentSize.height - layoutMeasurement.height - contentOffset.y;
            scrollOffsetRef.current = Math.max(0, distanceToNewestEnd);
            syncScrollSharedValues({
                offset: -contentOffset.y,
                distanceToOldestEnd: contentOffset.y,
                distanceToNewestEnd,
                viewportHeight: layoutMeasurement.height,
            });
        },
        actionBadgeTargetIndex,
        getVisibleIndexRange: () => getListRef()?.current?.computeVisibleIndices?.(),
        hasMessages,
    });

    const prevIsComposerFullSize = usePrevious(isComposerFullSize);
    // Scroll events skipped pill tracking while expanded, so sync the Latest messages pill with the current offset
    const syncPillAfterComposerCollapse = useEffectEvent(() => {
        if (!prevIsComposerFullSize || isComposerFullSize || shouldDisablePillTracking) {
            return;
        }
        updatePillVisibility();
    });
    useEffect(() => {
        syncPillAfterComposerCollapse();
    }, [isComposerFullSize]);

    const {isScrollToBottomEnabled, setIsScrollToBottomEnabled, completeLiveTailPruneAfterScrollToBottom, openReportAtLiveTail} = useReportActionsNewActionLiveTail({
        reportID,
        reportScrollManager,
        setIsFloatingMessageCounterVisible,
        unreadMarkerReportActionID,
        hasNewerActions,
        linkedReportActionID,
        hasNewestReportAction,
        renderedVisibleReportActions,
        sortedAllReportActionsForPagination,
        setTreatAsNoPaginationAnchor,
        treatAsNoPaginationAnchor,
    });

    // Consume an explicit live-tail request after the data render, not on an unrelated future
    // viewport layout (for example, opening the keyboard after the user has scrolled away).
    useEffect(() => {
        if (!isScrollToBottomEnabled) {
            return;
        }
        reportScrollManager.scrollToBottom();
        // The list can already sit at the bottom, so no scroll event corrects the offset left by the linked message.
        // Sync it here, or the next content size change shows the Latest messages pill again.
        scrollOffsetRef.current = 0;
        setIsFloatingMessageCounterVisible(false);
        setIsScrollToBottomEnabled(false);
        completeLiveTailPruneAfterScrollToBottom();
    }, [isScrollToBottomEnabled, reportScrollManager, scrollOffsetRef, setIsFloatingMessageCounterVisible, setIsScrollToBottomEnabled, completeLiveTailPruneAfterScrollToBottom]);

    useReportActionsAutoScroll({
        reportID,
        sortedVisibleReportActions,
        stopLinkedMessagePositioning,
        linkedReportActionID,
        reportScrollManager,
        scrollOffsetRef,
        newestAction,
        hasNewestReportAction,
        setIsFloatingMessageCounterVisible,
    });

    const {scrollToBottomAndMarkReportAsRead, scrollToLatest, scrollToActionBadgeTarget} = useReportActionsJumpActions({
        reportID,
        markNewestActionAsRead,
        unreadMarkerReportActionIndex,
        actionBadgeTargetIndex,
        backTo,
        stopLinkedMessagePositioning,
        reportScrollManager,
        hasNewestReportAction,
        isComposerFullSize,
        openReportAtLiveTail,
        setIsFloatingMessageCounterVisible,
        setIsActionBadgeAboveViewport,
        setIsActionBadgeBelowViewport,
    });

    const onLoad = () => {
        onReady();
        if (!shouldDisablePillTracking) {
            return;
        }
        // Wait one frame so the initial positioning can settle, then mark this list ready.
        requestAnimationFrame(() => {
            setReadyList({listID, unreadExpenseID});
            updatePillVisibility();
        });
    };

    return {
        trackVerticalScrolling,
        onViewableItemsChanged,
        isFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        scrollToBottomAndMarkReportAsRead,
        scrollToLatest,
        scrollToActionBadgeTarget,
        initialScrollIndex,
        initialScrollIndexParams,
        shouldShowNewerActionsSkeleton,
        shouldShowSkeletonBelowLinkedAction,
        hasRowsBelowLinkedAction,
        hideSkeletonBelowLinkedAction,
        onLoad,
        onItemSizeChanged,
        trackLinkedMessageScroll,
        stopLinkedMessagePositioning,
        isLinkedActionSettling,
    };
}

export default useReportActionsScrollBehavior;
