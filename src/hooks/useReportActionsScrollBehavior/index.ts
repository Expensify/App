/**
 * Scroll behavior of the main chat list: where it opens, when it follows new messages, the unread and action badge
 * pills, and what those pills do when pressed. Composes the focused hooks in this folder.
 */
import useNetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useReportScrollManager from '@hooks/useReportScrollManager';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import durationHighlightItem from '@libs/Navigation/helpers/getDurationHighlightItem';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import {isReportPreviewAction} from '@libs/ReportActionsUtils';
import {getReportLastVisibleActionCreated} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import useReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';
import useReportUnreadMessageScrollTracking from '@pages/inbox/report/useReportUnreadMessageScrollTracking';

import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {reportLastVisibleActionCreatedSelector} from '@src/selectors/Report';
import type * as OnyxTypes from '@src/types/onyx';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useRoute} from '@react-navigation/native';
import {useEffect, useEffectEvent, useState} from 'react';

import type {UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult} from './types';

import useReportActionsAutoScroll from './useReportActionsAutoScroll';
import useReportActionsJumpActions from './useReportActionsJumpActions';
import useReportActionsOpeningPosition from './useReportActionsOpeningPosition';

function useReportActionsScrollBehavior({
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
}: UseReportActionsScrollBehaviorParams): UseReportActionsScrollBehaviorResult {
    const reportScrollManager = useReportScrollManager();
    const {scrollOffsetRef, syncScrollSharedValues, getListRef} = useActionListContext();
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const linkedReportActionID = route?.params?.reportActionID;
    const backTo = route?.params?.backTo;
    const {isOffline} = useNetworkWithOfflineStatus();
    const [reportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`);
    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${getNonEmptyStringOnyxID(reportID)}`);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    // The list holds the stable report, which leaves out the last action time
    const [reportLastVisibleAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: reportLastVisibleActionCreatedSelector});
    const prevIsLoadingInitialReportActions = usePrevious(reportLoadingState?.isLoadingInitialReportActions);

    const [actionIdToHighlight, setActionIdToHighlight] = useState('');

    const lastAction = sortedVisibleReportActions.at(0);
    const lastVisibleActionCreated = getReportLastVisibleActionCreated(reportLastVisibleAction, transactionThreadReport);
    const hasNewestReportAction = lastAction?.created === lastVisibleActionCreated || isReportPreviewAction(lastAction);

    const sortedVisibleReportActionsObjects: OnyxTypes.ReportActions = Object.fromEntries(sortedVisibleReportActions.map((action) => [action.reportActionID, action]));

    const {shouldBeAlignedToTop, shouldFocusToTopOnMount, initialScrollKey, maintainVisibleContentPosition, initialScrollIndex, initialScrollIndexParams, releaseAutoscrollToTop} =
        useReportActionsOpeningPosition({
            report,
            parentReportAction,
            renderedVisibleReportActions,
            reportActionIDToDisplayIndex,
            keyExtractor,
            hasScrolledOverThreshold,
            unreadMarkerReportActionID,
            hasNewerActions,
            shouldScrollToLatest: route?.params?.[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST],
            linkedReportActionID,
            sortedVisibleReportActionsObjects,
            hasOnceLoadedReportActions: reportLoadingState?.hasOnceLoadedReportActions,
            isOffline,
        });

    const [shouldDisablePillTracking, setShouldDisablePillTracking] = useState(!!initialScrollKey);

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

    useReportActionsAutoScroll({
        reportID,
        sortedVisibleReportActions,
        draftAutoScrollKey,
        initialScrollKey,
        shouldFocusToTopOnMount,
        linkedReportActionID,
        reportScrollManager,
        scrollOffsetRef,
        lastAction,
        hasNewestReportAction,
        sortedVisibleReportActionsObjects,
        setIsFloatingMessageCounterVisible,
    });

    const {scrollToBottomAndMarkReportAsRead, scrollToActionBadgeTarget} = useReportActionsJumpActions({
        reportID,
        markNewestActionAsRead,
        unreadMarkerReportActionIndex,
        actionBadgeTargetIndex,
        backTo,
        reportScrollManager,
        hasNewestReportAction,
        isComposerFullSize,
        openReportAtLiveTail,
        setIsFloatingMessageCounterVisible,
        setIsActionBadgeAboveViewport,
        setIsActionBadgeBelowViewport,
    });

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
        if (shouldDisablePillTracking) {
            // Wait one frame so the initial positioning can settle, then disable it.
            requestAnimationFrame(() => {
                setShouldDisablePillTracking(false);
                updatePillVisibility();
            });
        }
        releaseAutoscrollToTop();
    };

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

export default useReportActionsScrollBehavior;
