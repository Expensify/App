import type {ViewableItemsInfo} from '@pages/inbox/report/useReportUnreadMessageScrollTracking';

import type * as OnyxTypes from '@src/types/onyx';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

type UseReportActionsScrollBehaviorParams = {
    /** Identifies the mounted list, including linked-message and hydration remounts. */
    listID: string;

    /** The ID of the report currently being looked at */
    reportID: string;

    /** The transaction thread report associated with the current report, if any */
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;

    /** Sorted actions that should be visible to the user */
    sortedVisibleReportActions: OnyxTypes.ReportAction[];

    /** Actions actually rendered by the list in chronological order (may include a synthetic draft), used for scroll positioning */
    renderedVisibleReportActions: OnyxTypes.ReportAction[];

    /** Maps hidden canonical actions to the summary row used by the list. */
    reportActionIDToDisplayIndex?: ReadonlyMap<string, number>;

    /** Extracts the list key for an action; used to locate the initial scroll target */
    keyExtractor: (item: OnyxTypes.ReportAction) => string;

    /** Marks the newest action as read and clears any pending skipped mark-as-read */
    markNewestActionAsRead: () => void;

    /** Completes a previously skipped mark-as-read; no-op when none is pending */
    completeSkippedMarkAsRead: () => void;

    /** The report action ID the unread marker is anchored to, if any */
    unreadMarkerReportActionID: string | null;

    /** The index of the unread report action in the rendered actions list (-1 if none) */
    unreadMarkerReportActionIndex: number;

    /** Whether the report has newer actions to load */
    hasNewerActions: boolean;

    /** The index of the action badge target in the rendered actions list (-1 if none) */
    actionBadgeTargetIndex: number;

    /** Full sorted report actions for collapsing stale pagination after a live-tail jump */
    sortedAllReportActionsForPagination: OnyxTypes.ReportAction[];

    /** When true, the paginated hook ignores deep-link / unread anchors */
    treatAsNoPaginationAnchor: boolean;

    setTreatAsNoPaginationAnchor: (value: boolean) => void;
};

type UseReportActionsScrollBehaviorResult = {
    /** Scroll handler that tracks vertical offset and floating counter visibility */
    trackVerticalScrolling: (event: NativeSyntheticEvent<NativeScrollEvent> | undefined) => void;

    /** Viewability handler that drives the floating counter and badge visibility */
    onViewableItemsChanged: (info: ViewableItemsInfo) => void;

    /** Whether the floating "new messages" counter is visible */
    isFloatingMessageCounterVisible: boolean;

    /** Whether the action badge target is above the viewport */
    isActionBadgeAboveViewport: boolean;

    /** Whether the action badge target is below the viewport */
    isActionBadgeBelowViewport: boolean;

    /** Scrolls to the unread marker when available, otherwise to the newest action, and marks the report as read when appropriate */
    scrollToBottomAndMarkReportAsRead: () => void;

    /** Jumps to the latest page even when the New marker is in older history. */
    scrollToLatest: () => void;

    scrollToActionBadgeTarget: () => void;

    /** The index the list should scroll to on mount (undefined to keep default position) */
    initialScrollIndex: number | undefined;

    /** Positioning params (viewPosition/viewOffset) paired with initialScrollIndex */
    initialScrollIndexParams: {viewPosition?: number; viewOffset?: number} | undefined;

    /** Whether to show a skeleton below a linked final action while newer actions are still to load */
    shouldShowNewerActionsSkeleton: boolean;

    /** Whether the linked action's row shows a skeleton below it until the first newer row is measured */
    shouldShowSkeletonBelowLinkedAction: boolean;

    /** Whether rows follow the linked action whose row shows that skeleton */
    hasRowsBelowLinkedAction: boolean;

    /** Called by that skeleton once LegendList has measured the first newer row */
    hideSkeletonBelowLinkedAction: () => void;

    /** onLoad handler that enables pill tracking after initial positioning settles */
    onLoad: () => void;

    onItemSizeChanged: (info: {index: number; size: number; previous: number}) => void;

    trackLinkedMessageScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

    stopLinkedMessagePositioning: () => void;

    /** Whether a list opened at a linked action became ready so recently that a late row resize may still be laid out */
    isLinkedActionSettling: boolean;
};

/** The list whose initial positioning settled, and the unread expense it opened at */
type ReadyReportActionsList = {listID: string; unreadExpenseID?: string};

export type {UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult, ReadyReportActionsList};
