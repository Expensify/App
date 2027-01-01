import allowLegendListItemOverflow from '@components/LegendList/allowLegendListItemOverflow';

import useEmitComposerScrollEvents from '@hooks/useEmitComposerScrollEvents';
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';
import usePrevious from '@hooks/usePrevious';
import useRecordScrollForFrameDrops from '@hooks/useRecordScrollForFrameDrops';
import useReportActionsScrollBehavior from '@hooks/useReportActionsScrollBehavior';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import {useReportActionsListActions, useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import useFollowActionBadgeTarget from '@pages/inbox/report/useFollowActionBadgeTarget';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnViewableItemsChangedInfo} from '@legendapp/list/react-native';
import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useRef, useState} from 'react';

import type {UseReportActionsListPropsParams} from './types';

import {getReportActionItemType, getReportActionKey} from './reportActionListUtils';
import useLegendListActionListRef from './useLegendListActionListRef';
import useReportActionsListPaging, {PAGINATION_THRESHOLD} from './useReportActionsListPaging';
import useReportActionsListWebInput from './useReportActionsListWebInput';
import useScrollReportActionIntoView from './useScrollReportActionIntoView';

/** Builds the report-actions list props from initial positioning, pagination, unread tracking, and scroll events. */
function useReportActionsListProps({
    reportID,
    isDraftPendingCompletion,
    sortedVisibleReportActions,
    renderedVisibleReportActions: listData,
    reportActionIDToDisplayIndex,
    markNewestActionAsRead,
    completeSkippedMarkAsRead,
    unreadMarkerReportActionID,
    unreadMarkerReportActionIndex,
    focusRequestedReportActionID,
    actionBadgeTargetID,
    isOffline,
    linkedReportActionID: reportActionIDFromRoute,
    onScrolledOverThresholdChange,
    onLayout,
}: UseReportActionsListPropsParams) {
    const {
        hasOnceLoadedReportActions,
        isInitialReportLoadPending,
        hasLoadingOlderReportActionsError,
        hasLoadingNewerReportActionsError,
        hasOlderActions,
        hasNewerActions,
        oldestReportActionID,
        oldestUnreadReportAction,
        transactionThreadReport,
        hasJumpedToNewestActions,
    } = useReportActionsListState();
    const {jumpToNewestActions, loadOlderChats, loadNewerChats} = useReportActionsListActions();
    const shouldAlignListToTop = useIsFinancialReportOrExpenseThread(reportID);
    const emitComposerScrollEvents = useEmitComposerScrollEvents();
    const recordScrollForFrameDrops = useRecordScrollForFrameDrops();

    // Clearing a link after sending returns to the live tail of the same list. Only opening a link
    // needs fresh initial positioning, including reopening the same action after its link was cleared.
    const [linkedActionListState, setLinkedActionListState] = useState({reportActionID: reportActionIDFromRoute, version: 0});
    if (linkedActionListState.reportActionID !== reportActionIDFromRoute) {
        setLinkedActionListState({
            reportActionID: reportActionIDFromRoute,
            version: linkedActionListState.version + (reportActionIDFromRoute ? 1 : 0),
        });
    }

    // OpenReport can first provide a tiny cached page and then replace it with the hydrated page. Remounting
    // gives the complete dataset a fresh initial layout so initialScrollAtEnd targets its actual end.
    const listID = [
        reportID,
        linkedActionListState.version,
        hasOnceLoadedReportActions ? 'hydrated' : 'initial',
        hasOnceLoadedReportActions ? undefined : oldestUnreadReportAction?.reportActionID,
    ].join(':');

    const {scrollOffsetRef} = useActionListContext();
    const {listRef, legendListRef, footerSizeRef, recordHeaderAndFooterSizes} = useLegendListActionListRef();
    const viewableRowIndexesRef = useScrollReportActionIntoView({renderedVisibleReportActions: listData, reportActionIDToDisplayIndex, focusRequestedReportActionID, listRef});

    // Find the index of the action badge target in the chronological data rendered by LegendList.
    const actionBadgeTargetIndex = actionBadgeTargetID
        ? (reportActionIDToDisplayIndex.get(actionBadgeTargetID) ?? listData.findIndex((action) => action.reportActionID === actionBadgeTargetID))
        : -1;
    const {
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
    } = useReportActionsScrollBehavior({
        listID,
        reportID,
        transactionThreadReport,
        sortedVisibleReportActions,
        renderedVisibleReportActions: listData,
        reportActionIDToDisplayIndex,
        keyExtractor: getReportActionKey,
        markNewestActionAsRead,
        completeSkippedMarkAsRead,
        unreadMarkerReportActionID,
        unreadMarkerReportActionIndex,
        hasNewerActions,
        actionBadgeTargetIndex,
        hasJumpedToNewestActions,
        jumpToNewestActions,
    });

    // After a jump to the newest messages the list stays at the bottom, so a newest page that lands late still comes into view.
    // That page replaces the old one in the same update that turns hasNewerActions off, so the previous value covers it too.
    const hadNewerActions = usePrevious(hasNewerActions);
    const isShowingNewestActions = hasJumpedToNewestActions && !reportActionIDFromRoute;
    const isAwaitingNewestPageAfterJump = isShowingNewestActions && (hasNewerActions || !!hadNewerActions);

    const [loadedInitialViewportListID, setLoadedInitialViewportListID] = useState<string>();
    useReportActionsListWebInput({legendListRef, listID, loadedInitialViewportListID, scrollToLatest, stopLinkedMessagePositioning});

    // Cover every initial LegendList layout, including cached chats, until the rows are positioned.
    // Offline reports still need their cached rows positioned, but cannot wait for OpenReport. A chat opened at a
    // linked action stays covered a few frames longer, so a row that resized as the list became ready does not move.
    const shouldShowInitialViewportSkeleton = loadedInitialViewportListID !== listID || isLinkedActionSettling || (!isOffline && isInitialReportLoadPending);

    const readyEndListIDRef = useRef<string | undefined>(undefined);

    const trackViewableItems = (info: OnViewableItemsChangedInfo<OnyxTypes.ReportAction>) => {
        viewableRowIndexesRef.current = new Set(info.viewableItems.map((token) => token.index));
        onViewableItemsChanged(info);
    };

    // Runs when a row needs it (on hover, or for the skeleton below a linked action), because recycled containers aren't
    // always mounted at their index when viewability changes.
    const allowActionOverflow = (action: OnyxTypes.ReportAction) => {
        const index = legendListRef.current?.getState().indexByKey(getReportActionKey(action));
        if (index !== undefined) {
            allowLegendListItemOverflow(legendListRef.current, index);
        }
    };

    const markInitialViewportReady = () => {
        // onLoad only means rows rendered; keep their estimated positions covered until initial scrolling settles.
        onLoad();
        setLoadedInitialViewportListID(listID);
        readyEndListIDRef.current = listID;
    };

    const {loadOlderChatsOnStartReached, loadNewerChatsOnEndReached, loadPagesNearScrollEdges} = useReportActionsListPaging({
        reportID,
        renderedVisibleReportActions: listData,
        isOffline,
        hasOlderActions,
        hasNewerActions,
        oldestReportActionID,
        hasLoadingOlderReportActionsError,
        hasLoadingNewerReportActionsError,
        loadOlderChats,
        loadNewerChats,
        listID,
        loadedInitialViewportListID,
        shouldShowNewerActionsSkeleton,
        readyEndListIDRef,
        footerSizeRef,
        legendListRef,
    });

    const trackScrollPositionAndThreshold = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        recordScrollForFrameDrops();
        trackLinkedMessageScroll(event);
        loadPagesNearScrollEdges(event);
        const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
        const distanceFromBottom = Math.max(0, contentSize.height - layoutMeasurement.height - contentOffset.y);
        trackVerticalScrolling(event);
        onScrolledOverThresholdChange(distanceFromBottom >= CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);
        emitComposerScrollEvents();
    };

    useFollowActionBadgeTarget({
        reportID,
        actionTargetReportActionID: actionBadgeTargetID,
        actionBadgeTargetIndex,
        renderedVisibleReportActions: listData,
        reportActionIDToDisplayIndex,
        scrollToActionBadgeTarget,
    });

    return {
        listID,
        loadedInitialViewportListID,
        shouldShowInitialViewportSkeleton,
        shouldShowNewerActionsSkeleton,
        shouldShowSkeletonBelowLinkedAction,
        hasRowsBelowLinkedAction,
        hideSkeletonBelowLinkedAction,
        isFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        scrollToBottomAndMarkReportAsRead,
        scrollToActionBadgeTarget,
        allowActionOverflow,
        legendListProps: {
            ref: legendListRef,
            keyExtractor: getReportActionKey,
            getItemType: getReportActionItemType,
            onEndReached: loadNewerChatsOnEndReached,
            onEndReachedThreshold: PAGINATION_THRESHOLD,
            onLayout,
            onScroll: trackScrollPositionAndThreshold,
            onUserScroll: stopLinkedMessagePositioning,
            onStartReached: loadOlderChatsOnStartReached,
            onStartReachedThreshold: PAGINATION_THRESHOLD,
            onViewableItemsChanged: trackViewableItems,
            initialScrollAtEnd: initialScrollIndex === undefined,
            initialScrollIndex: initialScrollIndex === undefined ? undefined : {index: initialScrollIndex, ...initialScrollIndexParams},
            alignItemsAtEnd: !shouldAlignListToTop,
            // The new-message scroll policy sees saved actions only. Let LegendList follow the temporary
            // Concierge reply when it first appears, then keep following as its text grows.
            maintainScrollAtEnd:
                hasNewerActions && !isShowingNewestActions
                    ? false
                    : {on: {dataAppend: isDraftPendingCompletion, dataChange: isAwaitingNewestPageAfterJump, itemLayout: true, footerLayout: true}},
            onReady: markInitialViewportReady,
            onViewportBottomPreserved: (distanceFromEnd: number) => {
                scrollOffsetRef.current = distanceFromEnd;
            },
            shouldBeAlignedToTop: shouldAlignListToTop,
            onItemSizeChanged,
            onContentSizeChange: () => trackVerticalScrolling(undefined),
            onMetricsChange: recordHeaderAndFooterSizes,
        },
    };
}

export default useReportActionsListProps;
