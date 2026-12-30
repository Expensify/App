import allowLegendListItemOverflow from '@components/LegendList/allowLegendListItemOverflow';

import useEmitComposerScrollEvents from '@hooks/useEmitComposerScrollEvents';
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';
import useRecordScrollForFrameDrops from '@hooks/useRecordScrollForFrameDrops';
import useReportActionsPaginationScroll from '@hooks/useReportActionsPaginationScroll';
import useReportActionsScrollBehavior from '@hooks/useReportActionsScrollBehavior';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import {useReportActionsListActions, useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import useFollowActionBadgeTarget from '@pages/inbox/report/useFollowActionBadgeTarget';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnViewableItemsChangedInfo} from '@legendapp/list/react-native';
import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useState} from 'react';

import type {UseReportActionsListPropsParams} from './types';

import {getReportActionItemType, getReportActionKey} from './reportActionListUtils';
import useLegendListActionListRef from './useLegendListActionListRef';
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
        isLoadingOlderReportActions,
        hasLoadingOlderReportActionsError,
        isLoadingNewerReportActions,
        hasLoadingNewerReportActionsError,
        hasOlderActions,
        hasNewerActions,
        olderReportActionsRequestCursor,
        newerReportActionsRequestCursor,
        canLoadNewerChats,
        sortedAllReportActions,
        oldestUnreadReportAction,
        transactionThreadReport,
        treatAsNoPaginationAnchor,
    } = useReportActionsListState();
    const {setTreatAsNoPaginationAnchor, loadOlderChats, loadNewerChats} = useReportActionsListActions();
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
    const {listRef, legendListRef, recordHeaderSize} = useLegendListActionListRef();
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
        sortedAllReportActionsForPagination: sortedAllReportActions ?? [],
        treatAsNoPaginationAnchor,
        setTreatAsNoPaginationAnchor,
    });

    const [loadedInitialViewportListID, setLoadedInitialViewportListID] = useState<string>();
    useReportActionsListWebInput({legendListRef, listID, loadedInitialViewportListID, scrollToLatest, stopLinkedMessagePositioning});

    // Cover every initial LegendList layout, including cached chats, until the rows are positioned.
    // Offline reports still need their cached rows positioned, but cannot wait for OpenReport. A chat opened at a
    // linked action stays covered a few frames longer, so a row that resized as the list became ready does not move.
    const shouldShowInitialViewportSkeleton = loadedInitialViewportListID !== listID || isLinkedActionSettling || (!isOffline && isInitialReportLoadPending);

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
    };

    const [newerFooterHeight, setNewerFooterHeight] = useState(0);
    const isInitialViewportLoaded = loadedInitialViewportListID === listID;
    const canPaginateOlder = !isOffline && !!hasOnceLoadedReportActions && hasOlderActions;
    const canPaginateNewer = !isOffline && !!hasOnceLoadedReportActions && hasNewerActions;
    const shouldShowOlderPaginationLoadingIndicator = canPaginateOlder && !!isLoadingOlderReportActions && !hasLoadingOlderReportActionsError;
    // The newer-actions skeleton already shows that the page below a linked message is loading.
    const shouldShowNewerPaginationLoadingIndicator = canPaginateNewer && !!isLoadingNewerReportActions && !hasLoadingNewerReportActionsError && !shouldShowNewerActionsSkeleton;
    // Pagination boundaries are measured from the messages, so loading indicators and footer content don't count toward them.
    const olderPaginationExtent = shouldShowOlderPaginationLoadingIndicator ? CONST.PAGINATION_LOADING_INDICATOR_HEIGHT : 0;
    const newerPaginationExtent = canPaginateNewer ? newerFooterHeight + (shouldShowNewerPaginationLoadingIndicator ? CONST.PAGINATION_LOADING_INDICATOR_HEIGHT : 0) : 0;

    const {onScroll: checkPaginationOnScroll, onContentSizeChange: checkPaginationOnContentSizeChange} = useReportActionsPaginationScroll({
        reportID,
        linkedReportActionID: reportActionIDFromRoute,
        listRef: legendListRef,
        olderPaginationExtent,
        newerPaginationExtent,
        olderCursor: olderReportActionsRequestCursor,
        newerCursor: newerReportActionsRequestCursor,
        hasOlderActions,
        hasNewerActions,
        isLoadingOlderReportActions: !!isLoadingOlderReportActions,
        isLoadingNewerReportActions: !!isLoadingNewerReportActions,
        hasLoadingOlderReportActionsError: !!hasLoadingOlderReportActionsError,
        hasLoadingNewerReportActionsError: !!hasLoadingNewerReportActionsError,
        isOffline,
        // Before the initial scroll lands, the list still reports offsets near the top. Loading a page then inserts it
        // above the target while it is being positioned.
        canLoadOlder: isInitialViewportLoaded,
        canLoadNewer: canLoadNewerChats && isInitialViewportLoaded,
        loadOlderActions: () => loadOlderChats(false),
        loadNewerActions: () => loadNewerChats(false),
    });

    const trackScrollPositionAndThreshold = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        recordScrollForFrameDrops();
        trackLinkedMessageScroll(event);
        checkPaginationOnScroll();
        const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
        const distanceFromBottom = Math.max(0, contentSize.height - layoutMeasurement.height - contentOffset.y);
        trackVerticalScrolling(event);
        onScrolledOverThresholdChange(distanceFromBottom >= CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);
        emitComposerScrollEvents();
    };

    const trackLayout = (event: LayoutChangeEvent) => {
        onLayout?.(event);
        // A resized viewport changes the pagination threshold.
        checkPaginationOnScroll();
    };

    const trackContentSizeChange = () => {
        trackVerticalScrolling(undefined);
        checkPaginationOnContentSizeChange();
    };

    const updateNewerFooterHeight = (event: LayoutChangeEvent) => {
        setNewerFooterHeight(event.nativeEvent.layout.height);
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
        shouldShowOlderPaginationLoadingIndicator,
        shouldShowNewerPaginationLoadingIndicator,
        onNewerFooterLayout: updateNewerFooterHeight,
        legendListProps: {
            ref: legendListRef,
            keyExtractor: getReportActionKey,
            getItemType: getReportActionItemType,
            onLayout: trackLayout,
            onScroll: trackScrollPositionAndThreshold,
            onUserScroll: stopLinkedMessagePositioning,
            estimatedHeaderSize: olderPaginationExtent,
            onViewableItemsChanged: trackViewableItems,
            initialScrollAtEnd: initialScrollIndex === undefined,
            initialScrollIndex: initialScrollIndex === undefined ? undefined : {index: initialScrollIndex, ...initialScrollIndexParams},
            alignItemsAtEnd: !shouldAlignListToTop,
            // The new-message scroll policy sees saved actions only. Let LegendList follow the temporary
            // Concierge reply when it first appears, then keep following as its text grows.
            maintainScrollAtEnd: hasNewerActions ? false : {on: {dataAppend: isDraftPendingCompletion, itemLayout: true, footerLayout: true}},
            onReady: markInitialViewportReady,
            onViewportBottomPreserved: (distanceFromEnd: number) => {
                scrollOffsetRef.current = distanceFromEnd;
            },
            shouldBeAlignedToTop: shouldAlignListToTop,
            onItemSizeChanged,
            onContentSizeChange: trackContentSizeChange,
            onMetricsChange: recordHeaderSize,
        },
    };
}

export default useReportActionsListProps;
