/**
 * Decides where the report-actions list opens (a linked message, the unread marker, the top of an aligned-to-top
 * report, or the newest message) and how the list holds its position while content loads around it.
 */
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';
import useLinkedReportActionScroll from '@hooks/useLinkedReportActionScroll';

import Navigation from '@libs/Navigation/Navigation';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import {isReportPreviewAction} from '@libs/ReportActionsUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';

import {useEffect, useState} from 'react';

import type {ReadyReportActionsList, UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult} from './types';

type UseReportActionsOpeningPositionParams = Pick<
    UseReportActionsScrollBehaviorParams,
    'listID' | 'reportID' | 'sortedVisibleReportActions' | 'renderedVisibleReportActions' | 'reportActionIDToDisplayIndex' | 'keyExtractor' | 'unreadMarkerReportActionID' | 'hasNewerActions'
> &
    Pick<ReportsSplitNavigatorParamList[typeof SCREENS.REPORT], 'shouldScrollToLatest' | 'reportActionAlignment'> & {
        linkedReportActionID: string | undefined;

        readyList: ReadyReportActionsList | undefined;
    };

type UseReportActionsOpeningPositionResult = Pick<
    UseReportActionsScrollBehaviorResult,
    | 'initialScrollIndex'
    | 'initialScrollIndexParams'
    | 'shouldShowNewerActionsSkeleton'
    | 'shouldShowSkeletonBelowLinkedAction'
    | 'hasRowsBelowLinkedAction'
    | 'hideSkeletonBelowLinkedAction'
    | 'onItemSizeChanged'
    | 'trackLinkedMessageScroll'
    | 'stopLinkedMessagePositioning'
    | 'isLinkedActionSettling'
> & {
    /** Starts holding the linked action in place; call it once the list is ready */
    onReady: () => void;

    /** The unread expense the list opens at, which the list keeps in place once it is ready */
    unreadExpenseID: string | undefined;
};

function useReportActionsOpeningPosition({
    listID,
    reportID,
    sortedVisibleReportActions,
    renderedVisibleReportActions,
    reportActionIDToDisplayIndex,
    keyExtractor,
    unreadMarkerReportActionID,
    hasNewerActions,
    shouldScrollToLatest,
    reportActionAlignment,
    linkedReportActionID,
    readyList,
}: UseReportActionsOpeningPositionParams): UseReportActionsOpeningPositionResult {
    const shouldOpenAtOldestUnread = !useIsFinancialReportOrExpenseThread(reportID);
    const shouldAlignLinkedActionToStart = reportActionAlignment === 'start';

    // A report opened from the "X Replies" link should land on the latest message, which is the opposite of the
    // align-to-top mount that money-request and invoice reports normally get. Multi-expense reports get this from
    // MoneyRequestReportActionsList. A report holding a single expense renders this list instead, so it has to honor
    // the same route param. The value is latched on mount because clearing the param below must not flip the list
    // back to the top while the user is reading.
    const [shouldScrollToLatestOnOpen] = useState(() => shouldScrollToLatest === 'true');

    // A direct link takes priority. Only reports that normally open in the conversation fall back to the unread marker.
    // Sending from a link clears the route param to an empty string, which must not suppress unread positioning.
    let initialScrollKey = linkedReportActionID;
    const shouldPositionAtUnreadMarker = shouldOpenAtOldestUnread && !linkedReportActionID && unreadMarkerReportActionID;
    if (shouldPositionAtUnreadMarker) {
        initialScrollKey = unreadMarkerReportActionID;
    }

    // Use the usual start-of-report positioning for a link to the CREATED row.
    if (
        !shouldOpenAtOldestUnread &&
        initialScrollKey &&
        sortedVisibleReportActions.findLast((action) => action.reportActionID === initialScrollKey)?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED
    ) {
        initialScrollKey = undefined;
    }

    const shouldFocusToTopOnMount = !shouldOpenAtOldestUnread && !initialScrollKey && !shouldScrollToLatestOnOpen;

    // Clear the shouldScrollToLatest route param once it is latched above, so a later remount of this report doesn't pull
    // the user down again. MoneyRequestReportActionsList clears it the same way for the multi-expense view.
    useEffect(() => {
        if (!shouldScrollToLatestOnOpen) {
            return;
        }
        Navigation.setParams({[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST]: undefined});
    }, [shouldScrollToLatestOnOpen]);

    // Decide where the list should be positioned on mount.
    // 1. If we're opening a linked or unread message, find that action in the chronological list.
    // 2. Otherwise, aligned-to-top reports start at the first action.
    const targetIndex = initialScrollKey
        ? (reportActionIDToDisplayIndex?.get(initialScrollKey) ?? renderedVisibleReportActions.findIndex((item) => keyExtractor(item) === initialScrollKey))
        : -1;
    const isTargetLastRow = targetIndex >= 0 && targetIndex === renderedVisibleReportActions.length - 1;
    const isLinkedTargetLastRow = !!linkedReportActionID && initialScrollKey === linkedReportActionID && isTargetLastRow;
    // OpenReport returns a linked action with older actions only. The list shows a skeleton below it until the newest
    // page loads, so the link can open near the top like any other instead of at the end of a historical page. Removing
    // the skeleton with an intermediate page would shrink the content before LegendList sizes the new rows.
    const [newerActionsSkeletonListID, setNewerActionsSkeletonListID] = useState<string>();
    const shouldStartLinkedActionSkeleton = isLinkedTargetLastRow && hasNewerActions && newerActionsSkeletonListID !== listID;
    if (shouldStartLinkedActionSkeleton) {
        setNewerActionsSkeletonListID(listID);
    }
    const shouldShowNewerActionsSkeleton = hasNewerActions && (isLinkedTargetLastRow || newerActionsSkeletonListID === listID);
    // LegendList hides each newer row until it is measured, and rendering a page of them can take seconds on a slow
    // device. The footer skeleton moves below them as soon as they enter the data, so the linked action's row covers
    // the area below it until the first of them is measured.
    const [measuredNewerRowListID, setMeasuredNewerRowListID] = useState<string>();
    const hasRowsBelowLinkedAction = newerActionsSkeletonListID === listID && targetIndex >= 0 && targetIndex < renderedVisibleReportActions.length - 1;
    const shouldShowSkeletonBelowLinkedAction = newerActionsSkeletonListID === listID && measuredNewerRowListID !== listID && (hasNewerActions || hasRowsBelowLinkedAction);
    const hideSkeletonBelowLinkedAction = () => setMeasuredNewerRowListID(listID);
    const isLinkedLastAction = isLinkedTargetLastRow && !hasNewerActions;
    let initialScrollIndex: number | undefined;
    let initialScrollIndexParams: {viewPosition?: number; viewOffset?: number} | undefined;
    if (targetIndex >= 0) {
        initialScrollIndex = targetIndex;
        // Ordinary final links show the highlighted end; preloaded answers open at their beginning.
        // Unread actions still start at the New marker. Omit viewOffset for bottom alignment so
        // LegendList includes the footer (for example, Concierge's thinking indicator).
        initialScrollIndexParams = isLinkedLastAction && !shouldAlignLinkedActionToStart ? {viewPosition: 1} : {viewPosition: 0, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET};
    } else if (shouldFocusToTopOnMount) {
        initialScrollIndex = 0;
    }

    const shouldKeepUnreadExpensePosition = !!initialScrollKey && readyList?.listID === listID && readyList.unreadExpenseID === initialScrollKey;
    const {
        onReady,
        onItemSizeChanged,
        onScroll: trackLinkedMessageScroll,
        stopPositioning: stopLinkedMessagePositioning,
        isSettling: isLinkedActionSettling,
    } = useLinkedReportActionScroll({
        listID,
        linkedReportActionID: initialScrollKey === linkedReportActionID || shouldKeepUnreadExpensePosition ? initialScrollKey : undefined,
        targetIndex,
        isLastAction: isTargetLastRow && !hasNewerActions,
        shouldAlignToStart: shouldAlignLinkedActionToStart || shouldKeepUnreadExpensePosition,
    });

    // Keep the opening expense in place as rows above it are measured. A later unread marker must not restart positioning.
    const unreadExpenseID = shouldPositionAtUnreadMarker && isReportPreviewAction(renderedVisibleReportActions[targetIndex]) ? initialScrollKey : undefined;

    return {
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
    };
}

export default useReportActionsOpeningPosition;
