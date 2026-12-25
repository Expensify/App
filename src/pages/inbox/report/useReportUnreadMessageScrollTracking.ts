import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';

import CONST from '@src/CONST';

import type {ViewToken} from '@shopify/flash-list';
import type {RefObject} from 'react';
import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useRef, useState} from 'react';

/** FlashList and LegendList both report viewability here, and only FlashList's tokens carry a timestamp */
type ListViewToken = Omit<ViewToken<unknown>, 'timestamp'> & {timestamp?: number};

type ViewableItemsInfo = {viewableItems: ListViewToken[]; changed: ListViewToken[]};

type Args = {
    reportID: string;

    /** Whether the FlatList is inverted, we need it to determine if the current unread message is visible. */
    isInverted: boolean;

    /** The current offset of scrolling from either top or bottom of chat list */
    currentVerticalScrollingOffsetRef: RefObject<number>;

    /** Called when the unread-marker action is within the viewport, on every viewability change */
    onUnreadActionVisible: () => void;

    unreadMarkerReportActionIndex: number;

    /** Whether the report has newer actions to load */
    hasNewerActions: boolean;

    /** Callback to call on every scroll event */
    onTrackScrolling: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

    /** The index of the action badge target report action in the sorted visible actions list (-1 if none) */
    actionBadgeTargetIndex?: number;

    /** Returns the list's visible index range as of now, or undefined before the list has a layout */
    getVisibleIndexRange?: () => {startIndex: number; endIndex: number} | undefined;

    /** If pill tracking should be disabled, used during initial linked message positioning */
    shouldDisablePillTracking?: boolean;

    /** Whether the report has anything newer than its welcome content to scroll to. When false, the "Latest messages" pill is never shown. */
    hasMessages?: boolean;
};

export default function useReportUnreadMessageScrollTracking({
    reportID,
    currentVerticalScrollingOffsetRef,
    hasNewerActions,
    onUnreadActionVisible,
    onTrackScrolling,
    unreadMarkerReportActionIndex,
    isInverted,
    actionBadgeTargetIndex = -1,
    getVisibleIndexRange,
    shouldDisablePillTracking = false,
    hasMessages = true,
}: Args) {
    const [isFloatingMessageCounterVisible, setIsFloatingMessageCounterVisible] = useState(false);
    const [isActionBadgeAboveViewport, setIsActionBadgeAboveViewport] = useState(false);
    const [isActionBadgeBelowViewport, setIsActionBadgeBelowViewport] = useState(false);
    const isFocused = useIsFocused();
    const shouldOfferLatestMessagesWhileBrowsing = !useIsFinancialReportOrExpenseThread(reportID);
    const ref = useRef<{
        previousViewableItems: ListViewToken[];
        reportID: string;
        unreadMarkerReportActionIndex: number;
        isFocused: boolean;
        onUnreadActionVisible: () => void;
        actionBadgeTargetIndex: number;
        getVisibleIndexRange: Args['getVisibleIndexRange'];
    }>({
        reportID,
        unreadMarkerReportActionIndex,
        previousViewableItems: [],
        isFocused: true,
        onUnreadActionVisible,
        actionBadgeTargetIndex,
        getVisibleIndexRange,
    });
    // We want to save the updated value on ref to use it in onViewableItemsChanged
    // because FlatList requires the callback to be stable and we cannot add a dependency on the useCallback.
    useEffect(() => {
        ref.current.reportID = reportID;
        ref.current.previousViewableItems = [];
    }, [reportID]);

    useEffect(() => {
        ref.current.isFocused = isFocused;
    }, [isFocused]);

    useEffect(() => {
        ref.current.onUnreadActionVisible = onUnreadActionVisible;
    }, [onUnreadActionVisible]);

    useEffect(() => {
        ref.current.getVisibleIndexRange = getVisibleIndexRange;
    }, [getVisibleIndexRange]);

    /**
     * Show/hide the latest message pill when user is scrolling back/forth in the history of messages.
     */
    const updatePillVisibility = () => {
        const hasUnreadMarkerReportAction = unreadMarkerReportActionIndex !== -1;

        // display floating button if we're scrolled more than the offset
        if (
            currentVerticalScrollingOffsetRef.current > CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD &&
            !isFloatingMessageCounterVisible &&
            !hasUnreadMarkerReportAction &&
            shouldOfferLatestMessagesWhileBrowsing &&
            hasMessages
        ) {
            setIsFloatingMessageCounterVisible(true);
        }

        // hide floating button if we're scrolled closer than the offset
        if (
            currentVerticalScrollingOffsetRef.current < CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD &&
            isFloatingMessageCounterVisible &&
            !hasUnreadMarkerReportAction &&
            !hasNewerActions
        ) {
            setIsFloatingMessageCounterVisible(false);
        }
    };

    /**
     * On every scroll event we want to:
     * Update the current scroll offset ref
     * Show/hide the latest message pill, if it's not disabled
     */
    const trackVerticalScrolling = (event: NativeSyntheticEvent<NativeScrollEvent> | undefined) => {
        if (event) {
            onTrackScrolling(event);
        }

        if (shouldDisablePillTracking) {
            return;
        }

        updatePillVisibility();

        // Without a divider, reaching the newest messages must still finish a skipped read.
        if (
            event &&
            ref.current.isFocused &&
            unreadMarkerReportActionIndex === -1 &&
            !hasNewerActions &&
            currentVerticalScrollingOffsetRef.current < CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD
        ) {
            ref.current.onUnreadActionVisible();
        }
    };

    const onViewableItemsChanged = ({viewableItems}: ViewableItemsInfo) => {
        if (!ref.current.isFocused) {
            return;
        }

        ref.current.previousViewableItems = viewableItems;
        // Initial positioning reports provisional rows behind the cover. Replay the latest viewport when tracking resumes.
        if (shouldDisablePillTracking) {
            return;
        }

        const viewableIndexes = viewableItems.map((viewableItem) => viewableItem.index).filter((value) => typeof value === 'number');

        if (viewableIndexes.length === 0) {
            return;
        }

        const maxIndex = Math.max(...viewableIndexes);
        const minIndex = Math.min(...viewableIndexes);
        const unreadActionIndex = ref.current.unreadMarkerReportActionIndex;
        const hasUnreadMarkerReportAction = unreadActionIndex !== -1;
        const unreadActionVisible = isInverted ? unreadActionIndex >= minIndex : unreadActionIndex <= maxIndex;

        // display floating button if the unread report action is out of view
        if (!unreadActionVisible && hasUnreadMarkerReportAction) {
            setIsFloatingMessageCounterVisible(true);
        }
        // hide floating button if the unread report action becomes visible
        if (unreadActionVisible && hasUnreadMarkerReportAction) {
            setIsFloatingMessageCounterVisible(false);
        }

        // when the unread action scrolls into view, the consumer decides whether a skipped mark-as-read needs completing
        if (hasUnreadMarkerReportAction && unreadActionVisible) {
            ref.current.onUnreadActionVisible();
        }

        // Track whether the action badge target is out of view above or below the viewport
        const badgeTargetIndex = ref.current.actionBadgeTargetIndex;
        if (badgeTargetIndex !== -1) {
            // Viewability snapshots can predate the new row's measured layout, so prefer the live range.
            const visibleRange = ref.current.getVisibleIndexRange?.();
            const startIndex = visibleRange?.startIndex ?? minIndex;
            const endIndex = visibleRange?.endIndex ?? maxIndex;
            const isAbove = isInverted ? badgeTargetIndex > endIndex : badgeTargetIndex < startIndex;
            const isBelow = isInverted ? badgeTargetIndex < startIndex : badgeTargetIndex > endIndex;
            setIsActionBadgeAboveViewport(isAbove);
            setIsActionBadgeBelowViewport(isBelow);
        } else {
            setIsActionBadgeAboveViewport(false);
            setIsActionBadgeBelowViewport(false);
        }
    };

    // When unreadMarkerReportActionIndex changes we will manually call onViewableItemsChanged with previousViewableItems to recalculate
    // the state of floating button because onViewableItemsChanged on  FlatList will only be called when viewable items change.
    useEffect(() => {
        ref.current.unreadMarkerReportActionIndex = unreadMarkerReportActionIndex;

        if (ref.current.previousViewableItems.length) {
            onViewableItemsChanged({viewableItems: ref.current.previousViewableItems, changed: []});
        }
    }, [onViewableItemsChanged, unreadMarkerReportActionIndex]);

    // When actionBadgeTargetIndex changes, recalculate visibility
    useEffect(() => {
        ref.current.actionBadgeTargetIndex = actionBadgeTargetIndex;
        onViewableItemsChanged({viewableItems: ref.current.previousViewableItems, changed: []});
    }, [onViewableItemsChanged, actionBadgeTargetIndex]);

    return {
        // A short viewport can scroll the welcome content of an empty report past the threshold, and deleting the last
        // message leaves nothing to jump to, so the pill only counts while there are messages
        isFloatingMessageCounterVisible: isFloatingMessageCounterVisible && hasMessages,
        setIsFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        setIsActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        setIsActionBadgeBelowViewport,
        trackVerticalScrolling,
        onViewableItemsChanged,
        updatePillVisibility,
    };
}

export type {ViewableItemsInfo};
