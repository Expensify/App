import type {ViewableItemsChangedHandler} from '@components/FlashList/types';

import useReportActionsScrollBehavior from '@hooks/useReportActionsScrollBehavior';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {useActionListRef} from '@pages/inbox/ActionListContext';
import {useReportActionsListActions, useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import useFollowActionBadgeTarget from '@pages/inbox/report/useFollowActionBadgeTarget';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useState} from 'react';

import type {UseReportActionsListPropsParams} from './types';

import useReportActionsListPaging, {START_REACHED_THRESHOLD} from './useReportActionsListPaging';
import useScrollReportActionIntoView from './useScrollReportActionIntoView';

/**
 * Create a unique key for each action in the FlatList.
 * We use the reportActionID that is a string representation of a random 64-bit int, which should be
 * random enough to avoid collisions
 */
function keyExtractor(item: OnyxTypes.ReportAction): string {
    // A report has exactly one CREATED action. Using a stable key lets FlashList recycle the same cell
    // when the optimistic CREATED is swapped for the server one, avoiding a remount-induced scroll jump.
    if (item.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        return CONST.REPORT.ACTIONS.TYPE.CREATED;
    }
    return item.reportActionID;
}

/** Builds the report-actions list props from initial positioning, pagination, unread tracking, and scroll events. */
function useReportActionsListProps({
    reportID,
    sortedVisibleReportActions,
    renderedVisibleReportActions: allRows,
    reportActionIDToDisplayIndex,
    hasScrolledOverThreshold,
    markNewestActionAsRead,
    completeSkippedMarkAsRead,
    unreadMarkerReportActionID,
    unreadMarkerReportActionIndex,
    draftAutoScrollKey,
    focusRequestedReportActionID,
    actionBadgeTargetID,
    linkedReportActionID,
    onScrolledOverThresholdChange,
    onLayout,
}: UseReportActionsListPropsParams) {
    const {windowHeight} = useWindowDimensions();
    const {initialDMGroup, hasOnceLoadedReportActions, hasNewerActions, sortedAllReportActions, oldestUnreadReportAction, transactionThreadReport, treatAsNoPaginationAnchor} =
        useReportActionsListState();
    const {setTreatAsNoPaginationAnchor, loadOlderChats, loadNewerChats} = useReportActionsListActions();

    // Remount the list when the deep-linked message or unread anchor changes (scroll positioning), or when the report changes.
    const listID = [reportID, linkedReportActionID, hasOnceLoadedReportActions ? undefined : oldestUnreadReportAction?.reportActionID].join(':');

    // FlashList waits for the initial rows to be measured before showing any of them. Keep its scroll
    // indexes in sync with the first draw and fall back to live history if a message changes or needs focus.
    const [hasLoadedInitialGroup, setHasLoadedInitialGroup] = useState(false);
    const hasTarget = !!(linkedReportActionID || oldestUnreadReportAction || unreadMarkerReportActionID || actionBadgeTargetID || focusRequestedReportActionID);
    const listData =
        !hasLoadedInitialGroup && initialDMGroup && !hasTarget && !hasNewerActions && initialDMGroup.every((action, index) => action === allRows.at(index)) ? initialDMGroup : allRows;

    const listRef = useActionListRef();
    const viewableRowIndexesRef = useScrollReportActionIntoView({renderedVisibleReportActions: listData, reportActionIDToDisplayIndex, focusRequestedReportActionID, listRef});

    // Find the index of the action badge target in the rendered actions list (which is what the FlatList uses as data)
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
        scrollToActionBadgeTarget,
        flushPendingScrollToBottom,
        shouldFocusToTopOnMount,
        initialScrollIndex,
        initialScrollIndexParams,
        maintainVisibleContentPosition,
        onLoad,
    } = useReportActionsScrollBehavior({
        reportID,
        transactionThreadReport,
        sortedVisibleReportActions,
        renderedVisibleReportActions: listData,
        reportActionIDToDisplayIndex,
        keyExtractor,
        hasScrolledOverThreshold,
        markNewestActionAsRead,
        completeSkippedMarkAsRead,
        unreadMarkerReportActionID,
        unreadMarkerReportActionIndex,
        hasNewerActions,
        draftAutoScrollKey,
        actionBadgeTargetIndex,
        sortedAllReportActionsForPagination: sortedAllReportActions ?? [],
        treatAsNoPaginationAnchor,
        setTreatAsNoPaginationAnchor,
    });

    const trackScrollPositionAndThreshold = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        trackVerticalScrolling(event);
        onScrolledOverThresholdChange(event.nativeEvent.contentOffset.y >= CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);
    };

    const trackViewableRowIndexes = (info: Parameters<ViewableItemsChangedHandler>[0]) => {
        viewableRowIndexesRef.current = new Set(info.viewableItems.map((token) => token.index).filter((index) => typeof index === 'number'));
        onViewableItemsChanged(info);
    };

    const {loadOlderChatsOnEndReached, loadNewerChatsAfterTransitions, listHeightRef} = useReportActionsListPaging({reportID, hasNewerActions, loadOlderChats, loadNewerChats, listRef});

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
        isFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        scrollToBottomAndMarkReportAsRead,
        scrollToActionBadgeTarget,
        listProps: {
            data: listData,
            ref: listRef,
            keyExtractor,
            getItemType: (item: OnyxTypes.ReportAction) => item.actionName,
            onEndReached: listData === allRows ? loadOlderChatsOnEndReached : undefined,
            onEndReachedThreshold: 0.75,
            // FlashList calls this once per entry into the start zone, so don't use that call up before there are newer messages.
            onStartReached: hasNewerActions ? loadNewerChatsAfterTransitions : undefined,
            onStartReachedThreshold: START_REACHED_THRESHOLD,
            onLayout: (event: LayoutChangeEvent) => {
                listHeightRef.current = event.nativeEvent.layout.height;
                onLayout?.(event);
                flushPendingScrollToBottom();
            },
            onScroll: trackScrollPositionAndThreshold,
            onViewableItemsChanged: trackViewableRowIndexes,
            overrideProps: {
                isInvertedVirtualizedList: true,
                contentOffset: shouldFocusToTopOnMount ? {x: 0, y: windowHeight} : undefined,
            },
            initialScrollIndex,
            initialScrollIndexParams,
            maintainVisibleContentPosition,
            onLoad:
                initialDMGroup && !hasLoadedInitialGroup
                    ? () => {
                          setHasLoadedInitialGroup(true);
                          onLoad();
                      }
                    : onLoad,
            onContentSizeChange: () => {
                trackVerticalScrolling(undefined);
                flushPendingScrollToBottom();
            },
        },
    };
}

export default useReportActionsListProps;
