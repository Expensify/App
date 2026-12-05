import type {ViewableItemsChangedHandler} from '@components/FlashList/types';

import {isSafari} from '@libs/Browser';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import durationHighlightItem from '@libs/Navigation/helpers/getDurationHighlightItem';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getVisibleReportActionErrors, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {getReportLastVisibleActionCreated, shouldReportAlignToTop} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import useReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';
import useReportUnreadMessageScrollTracking from '@pages/inbox/report/useReportUnreadMessageScrollTracking';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyValueObject} from '@src/types/utils/EmptyObject';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {useRoute} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef, useState} from 'react';

import useIsMobileWebLandscape from './useIsMobileWebLandscape';
import useNetworkWithOfflineStatus from './useNetworkWithOfflineStatus';
import useOnyx from './useOnyx';
import usePrevious from './usePrevious';
import useReportScrollManager from './useReportScrollManager';
import useScrollToEndOnNewMessageReceived from './useScrollToEndOnNewMessageReceived';
import useWindowDimensions from './useWindowDimensions';

type UseReportActionsScrollParams = {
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

type UseReportActionsScrollResult = {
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

function useReportActionsScroll({
    reportID,
    report,
    transactionThreadReport,
    parentReportAction,
    sortedVisibleReportActions,
    renderedVisibleReportActions,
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
    sortedAllReportActionsForPagination,
    treatAsNoPaginationAnchor,
    setTreatAsNoPaginationAnchor,
}: UseReportActionsScrollParams): UseReportActionsScrollResult {
    const reportScrollManager = useReportScrollManager();
    const {scrollOffsetRef, syncScrollSharedValues, getListRef} = useActionListContext();
    const {windowHeight} = useWindowDimensions();
    const isMobileWebLandscape = useIsMobileWebLandscape();
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const linkedReportActionID = route?.params?.reportActionID;
    const backTo = route?.params?.backTo;
    const {isOffline} = useNetworkWithOfflineStatus();
    const [reportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`);
    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${getNonEmptyStringOnyxID(reportID)}`);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    const prevIsLoadingInitialReportActions = usePrevious(reportLoadingState?.isLoadingInitialReportActions);

    const [actionIdToHighlight, setActionIdToHighlight] = useState('');
    const initialScrollStateRef = useRef<'awaitingLayout' | 'awaitingTransition' | 'scrolledAway' | undefined>('awaitingLayout');

    const lastAction = sortedVisibleReportActions.at(0);
    const lastVisibleActionCreated = getReportLastVisibleActionCreated(report, transactionThreadReport);
    const hasNewestReportAction = lastAction?.created === lastVisibleActionCreated || isReportPreviewAction(lastAction);

    const sortedVisibleReportActionsObjects: OnyxTypes.ReportActions = Object.fromEntries(sortedVisibleReportActions.map((action) => [action.reportActionID, action]));
    const prevSortedVisibleReportActionsObjects = usePrevious(sortedVisibleReportActionsObjects);

    const shouldBeAlignedToTop = shouldReportAlignToTop(report, parentReportAction);

    // A report opened from the "X Replies" link should land on the latest message, which is the opposite of the
    // align-to-top mount that money-request and invoice reports normally get. Multi-expense reports get this from
    // MoneyRequestReportActionsList. A report holding a single expense renders this list instead, so it has to honor
    // the same route param. The value is latched on mount because clearing the param below must not flip the list
    // back to the top while the user is reading.
    const [shouldScrollToLatestOnOpen] = useState(() => route?.params?.[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST] === 'true');

    // When the report is aligned to the top, only the linked action should drive the initial scroll position and the unread marker must be ignored.
    // Otherwise, prefer the linked action and fall back to the unread marker.
    let initialScrollKey = linkedReportActionID;
    if (!shouldBeAlignedToTop && linkedReportActionID === undefined && unreadMarkerReportActionID) {
        initialScrollKey = unreadMarkerReportActionID;
    }

    // The CREATED action is the top anchor of an aligned-to-top report; scrolling to it is handled by shouldFocusToTopOnMount instead.
    if (shouldBeAlignedToTop && initialScrollKey && sortedVisibleReportActionsObjects[initialScrollKey]?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        initialScrollKey = undefined;
    }

    const shouldFocusToTopOnMount = shouldBeAlignedToTop && !initialScrollKey && !shouldScrollToLatestOnOpen;
    // While newer messages are still on the server, the bottom isn't the live tail, so keep the view in place and let each newer page load below it.
    // The last page arrives in the same update that turns hasNewerActions off, so the previous value keeps the position for that page too.
    const hadNewerActions = usePrevious(hasNewerActions);
    const shouldMaintainVisibleContentPosition = hasScrolledOverThreshold || shouldFocusToTopOnMount || hasNewerActions || hadNewerActions;
    const [shouldAutoscrollToBottom, setShouldAutoscrollToBottom] = useState(shouldFocusToTopOnMount);
    const [shouldDisablePillTracking, setShouldDisablePillTracking] = useState(!!initialScrollKey);

    const maintainVisibleContentPosition = {
        disabled: !shouldMaintainVisibleContentPosition,
        // Focus-to-top mode: once autoscroll is released, keep the threshold at 0 rather than
        // removing it — FlashList only clears its pending-autoscroll flag while threshold >= 0,
        // otherwise the next content change (e.g. mark-as-unread) scrolls back to top.
        ...(shouldFocusToTopOnMount ? {autoscrollToBottomThreshold: shouldAutoscrollToBottom ? CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD : 0, animateAutoScrollToBottom: false} : {}),
    };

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
        isInverted: true,
        // The list is hidden behind the expanded composer, so scrolling it must not bring the Latest messages pill back
        shouldDisablePillTracking: shouldDisablePillTracking || isComposerFullSize,
        onTrackScrolling: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
            const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
            // Tell scheduleInitialScrollToBottom to keep the reader's place if they reach older messages (a positive offset on this inverted list).
            if (initialScrollStateRef.current === 'awaitingTransition' && contentOffset.y > 0) {
                initialScrollStateRef.current = 'scrolledAway';
            }
            scrollOffsetRef.current = contentOffset.y;
            syncScrollSharedValues({
                offset: contentOffset.y,
                distanceToOldestEnd: contentSize.height - layoutMeasurement.height - contentOffset.y,
                distanceToNewestEnd: contentOffset.y,
                viewportHeight: layoutMeasurement.height,
            });
        },
        actionBadgeTargetIndex,
        getVisibleIndexRange: () => {
            const list = getListRef()?.current;
            // getLayout is the one accessor that does not throw before FlashList has laid out
            if (!list?.getLayout?.(0)) {
                return undefined;
            }
            const range = list.computeVisibleIndices?.();
            // An empty viewport comes back as {-1, -2}, which would read as "target above", so fall back to the reported items
            return range && range.startIndex >= 0 ? range : undefined;
        },
        shouldBeAlignedToTop,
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
        policyID: report?.policyID,
        isOffline,
        reportScrollManager,
        setIsFloatingMessageCounterVisible,
        setActionIdToHighlight,
        unreadMarkerReportActionID,
        hasNewerActions,
        linkedReportActionID,
        hasNewestReportAction,
        sortedVisibleReportActions,
        sortedAllReportActionsForPagination,
        reportActionPages,
        setTreatAsNoPaginationAnchor,
        treatAsNoPaginationAnchor,
        prevIsLoadingInitialReportActions,
        reportLoadingState,
    });

    useScrollToEndOnNewMessageReceived({
        sizeChangeType: 'changed',
        scrollOffsetRef,
        lastActionID: lastAction?.reportActionID,
        visibleActionsLength: sortedVisibleReportActions.length,
        hasNewestReportAction,
        setIsFloatingMessageCounterVisible,
        scrollToEnd: reportScrollManager.scrollToBottom,
        // Include reportID so list-length / last-id baselines reset when the same screen instance shows another report.
        resetKey: `${reportID}:${linkedReportActionID}`,
    });

    const previousDraftAutoScrollKey = usePrevious(draftAutoScrollKey);

    useEffect(() => {
        if (!draftAutoScrollKey || previousDraftAutoScrollKey === draftAutoScrollKey) {
            return;
        }

        if (scrollOffsetRef.current >= CONST.REPORT.ACTIONS.AUTOSCROLL_TO_TOP_THRESHOLD || !hasNewestReportAction) {
            return;
        }

        setIsFloatingMessageCounterVisible(false);
        requestAnimationFrame(() => {
            reportScrollManager.scrollToBottom();
        });
    }, [draftAutoScrollKey, hasNewestReportAction, previousDraftAutoScrollKey, reportScrollManager, scrollOffsetRef, setIsFloatingMessageCounterVisible]);

    const scheduleInitialScrollToBottom = useEffectEvent(() => {
        if (initialScrollKey) {
            initialScrollStateRef.current = undefined;
            return undefined;
        }

        return TransitionTracker.runAfterTransitions({
            callback: () => {
                // The list can already be visible and scrollable while the opening transition is pending.
                const hasScrolledAway = initialScrollStateRef.current === 'scrolledAway';
                initialScrollStateRef.current = undefined;
                if (shouldFocusToTopOnMount || hasScrolledAway) {
                    return;
                }
                setIsFloatingMessageCounterVisible(false);
                reportScrollManager.scrollToBottom();
            },
            waitForUpcomingTransition: true,
        });
    });

    // The initial scroll-to-bottom must be scheduled exactly once, on mount; re-running it as deps change would yank the user back down while they read history.
    useEffect(() => {
        const handle = scheduleInitialScrollToBottom();
        return () => handle?.cancel();
    }, []);

    // Clear the shouldScrollToLatest route param once the mount scroll above has consumed it, so a later remount of
    // this report doesn't pull the user down again. MoneyRequestReportActionsList clears it the same way for the
    // multi-expense view.
    useEffect(() => {
        if (!shouldScrollToLatestOnOpen) {
            return;
        }
        Navigation.setParams({[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST]: undefined});
    }, [shouldScrollToLatestOnOpen]);

    // Fixes Safari-specific issue where the whisper option is not highlighted correctly on hover after adding new transaction.
    // https://github.com/Expensify/App/issues/54520
    useEffect(() => {
        if (!isSafari()) {
            return;
        }
        const prevSorted = lastAction?.reportActionID ? prevSortedVisibleReportActionsObjects[lastAction?.reportActionID] : null;
        if (lastAction?.actionName !== CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER || prevSorted) {
            return;
        }
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => {
                reportScrollManager.scrollToBottom();
            },
        });
        return () => handle.cancel();
    }, [lastAction?.reportActionID, lastAction?.actionName, prevSortedVisibleReportActionsObjects, reportScrollManager]);

    // Clear the highlighted report action after scrolling and highlighting
    useEffect(() => {
        if (actionIdToHighlight === '') {
            return;
        }
        // Time highlight is the same as SearchPage
        const timer = setTimeout(() => {
            setActionIdToHighlight('');
        }, durationHighlightItem);
        return () => clearTimeout(timer);
    }, [actionIdToHighlight]);

    // Only errors the user can actually see should pull the list down to them.
    const lastIOUActionWithError = sortedVisibleReportActions.find((action) => !isEmptyValueObject(getVisibleReportActionErrors(action)));
    const prevLastIOUActionWithError = usePrevious(lastIOUActionWithError);

    // Scroll to the bottom when a new errored action appears, so the user sees the failed money request. Re-checked
    // only when a new action arrives (keyed on lastAction), so loading older history never yanks a user who has
    // scrolled up. The !lastIOUActionWithError guard keeps a cleared error (retry succeeded / dismissed) from scrolling.
    const scheduleScrollToNewError = useEffectEvent(() => {
        if (!lastIOUActionWithError || lastIOUActionWithError.reportActionID === prevLastIOUActionWithError?.reportActionID) {
            return undefined;
        }
        return TransitionTracker.runAfterTransitions({callback: () => reportScrollManager.scrollToBottom()});
    });
    useEffect(() => {
        const handle = scheduleScrollToNewError();
        return () => handle?.cancel();
    }, [lastAction]);

    const scrollToBottomAndMarkReportAsRead = () => {
        setIsFloatingMessageCounterVisible(false);

        if (unreadMarkerReportActionIndex >= 0) {
            reportScrollManager.scrollToIndex(unreadMarkerReportActionIndex);
            if (hasNewestReportAction) {
                markNewestActionAsRead();
            }
            return;
        }

        if (!hasNewestReportAction) {
            if (!Navigation.getReportRHPActiveRoute()) {
                Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(reportID, undefined, undefined, backTo));
            }
            openReportAtLiveTail();
            reportScrollManager.scrollToBottom();
            return;
        }
        reportScrollManager.scrollToBottom();
        markNewestActionAsRead();
    };

    const scrollToActionBadgeTarget = () => {
        if (actionBadgeTargetIndex < 0) {
            return;
        }
        // The expanded composer covers the list, so the target never becomes viewable to hide the pill
        if (isComposerFullSize) {
            setIsActionBadgeAboveViewport(false);
            setIsActionBadgeBelowViewport(false);
            setIsFloatingMessageCounterVisible(false);
        }
        // `animated` is explicit because native defaults to an instant jump, which would teleport the list and lose the user's place.
        reportScrollManager.scrollToIndex(actionBadgeTargetIndex, {animated: true, viewPosition: 1, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
    };

    const flushPendingScrollToBottom = () => {
        if (!isScrollToBottomEnabled) {
            return;
        }
        reportScrollManager.scrollToBottom();
        // A list remounted for the live tail already sits at the bottom, so no scroll event corrects the offset left
        // by the linked message. Sync it here, or the next content size change shows the Latest messages pill again.
        scrollOffsetRef.current = 0;
        setIsFloatingMessageCounterVisible(false);
        setIsScrollToBottomEnabled(false);
        completeLiveTailPruneAfterScrollToBottom();
    };

    // Data is ready at the moment FlashList finishes its first render.
    const onLoad = () => {
        if (initialScrollStateRef.current === 'awaitingLayout') {
            initialScrollStateRef.current = 'awaitingTransition';
        }
        if (shouldDisablePillTracking) {
            // Wait one frame so the initial positioning can settle, then disable it.
            requestAnimationFrame(() => {
                setShouldDisablePillTracking(false);
                updatePillVisibility();
            });
        }
        if (!shouldFocusToTopOnMount) {
            return;
        }
        if (!reportLoadingState?.hasOnceLoadedReportActions && !isOffline) {
            return;
        }
        // Wait one frame so the initial autoscroll-to-top can settle, then disable it.
        requestAnimationFrame(() => setShouldAutoscrollToBottom(false));
    };
    const prevHasOnceLoadedReportActions = usePrevious(reportLoadingState?.hasOnceLoadedReportActions);

    // Data finished initial loading after the list mounted. onLoad has already fired, so we need
    // a separate trigger to turn off autoscroll-to-top.
    useEffect(() => {
        if (!shouldFocusToTopOnMount || !shouldAutoscrollToBottom) {
            return;
        }
        if (prevHasOnceLoadedReportActions || !reportLoadingState?.hasOnceLoadedReportActions) {
            return;
        }
        requestAnimationFrame(() => setShouldAutoscrollToBottom(false));
    }, [shouldFocusToTopOnMount, shouldAutoscrollToBottom, prevHasOnceLoadedReportActions, reportLoadingState?.hasOnceLoadedReportActions]);

    // Decide where the list should be positioned on mount.
    // 1. If we're opening a linked message (initialScrollKey), find that action in the list and scroll it to the top
    //    of the viewport (viewPosition: 1) with a small offset so the message above is partly visible.
    // 2. Otherwise, if the report should be opened at top (ex: for transaction threads), scroll to the top message and offset by
    //    the window height so we land at top of the top message for sure.
    const targetIndex = initialScrollKey
        ? (reportActionIDToDisplayIndex?.get(initialScrollKey) ?? renderedVisibleReportActions.findIndex((item) => keyExtractor(item) === initialScrollKey))
        : -1;
    let initialScrollIndex: number | undefined;
    let initialScrollIndexParams: {viewPosition?: number; viewOffset?: number} | undefined;
    if (targetIndex >= 0) {
        initialScrollIndex = targetIndex;
        initialScrollIndexParams = {viewPosition: 1, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET};
    } else if (shouldFocusToTopOnMount) {
        initialScrollIndex = renderedVisibleReportActions.length - 1;
        initialScrollIndexParams = isMobileWebLandscape ? {viewPosition: 1, viewOffset: windowHeight} : {viewOffset: windowHeight};
    }

    return {
        trackVerticalScrolling,
        onViewableItemsChanged,
        isFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        scrollToBottomAndMarkReportAsRead,
        scrollToActionBadgeTarget,
        flushPendingScrollToBottom,
        shouldBeAlignedToTop,
        shouldFocusToTopOnMount,
        initialScrollKey,
        maintainVisibleContentPosition,
        initialScrollIndex,
        initialScrollIndexParams,
        onLoad,
    };
}

export default useReportActionsScroll;
