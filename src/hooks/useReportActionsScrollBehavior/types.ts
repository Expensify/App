import type {ViewableItemsChangedHandler} from '@components/FlashList/types';

import type * as OnyxTypes from '@src/types/onyx';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

type UseReportActionsScrollBehaviorParams = {
    /** The ID of the report currently being looked at */
    reportID: string;

    /** The report currently being looked at */
    report: OnyxEntry<OnyxTypes.Report>;

    /** The transaction thread report associated with the current report, if any */
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;

    parentReportAction: OnyxEntry<OnyxTypes.ReportAction>;

    /** Sorted actions that should be visible to the user */
    sortedVisibleReportActions: OnyxTypes.ReportAction[];

    /** Actions actually rendered by the list (may include a synthetic draft), used for mount scroll positioning */
    renderedVisibleReportActions: OnyxTypes.ReportAction[];

    /** Maps hidden canonical actions to the summary row used by the list. */
    reportActionIDToDisplayIndex?: ReadonlyMap<string, number>;

    /** Extracts the list key for an action; used to locate the initial scroll target */
    keyExtractor: (item: OnyxTypes.ReportAction) => string;

    /** Whether the user has scrolled past the "visible" threshold */
    hasScrolledOverThreshold: boolean;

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

    /** Stable key that changes when a streamed concierge draft becomes visible, used to trigger autoscroll */
    draftAutoScrollKey: string;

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
    onViewableItemsChanged: ViewableItemsChangedHandler;

    /** Whether the floating "new messages" counter is visible */
    isFloatingMessageCounterVisible: boolean;

    /** Whether the action badge target is above the viewport */
    isActionBadgeAboveViewport: boolean;

    /** Whether the action badge target is below the viewport */
    isActionBadgeBelowViewport: boolean;

    /** Scrolls to the unread marker when available, otherwise to the newest action, and marks the report as read when appropriate */
    scrollToBottomAndMarkReportAsRead: () => void;

    scrollToActionBadgeTarget: () => void;

    /** Completes a live-tail scroll-to-bottom once the list has laid out; call on every list layout and content size change */
    flushPendingScrollToBottom: () => void;

    /** Whether the list should be pinned to the visual top (transaction thread / money request) */
    shouldBeAlignedToTop: boolean;

    /** Whether the list should focus to the visual top on mount */
    shouldFocusToTopOnMount: boolean;

    /** The initial scroll target key for the list */
    initialScrollKey: string | undefined;

    /** maintainVisibleContentPosition config for the inverted list */
    maintainVisibleContentPosition: {disabled: boolean; autoscrollToBottomThreshold?: number; animateAutoScrollToBottom?: boolean};

    /** The index the list should scroll to on mount (undefined to keep default position) */
    initialScrollIndex: number | undefined;

    /** Positioning params (viewPosition/viewOffset) paired with initialScrollIndex */
    initialScrollIndexParams: {viewPosition?: number; viewOffset?: number} | undefined;

    /** onLoad handler that disables autoscroll-to-top once the initial render settles */
    onLoad: () => void;
};

export type {UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult};
