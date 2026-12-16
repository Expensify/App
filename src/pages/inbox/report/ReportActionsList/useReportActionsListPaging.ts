/**
 * Loads older and newer pages of report actions when the user reaches either end of the list, including the newer
 * page below a linked action whose skeleton keeps the list end out of LegendList's reach.
 */
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useEffect, useEffectEvent, useRef} from 'react';

import type {UseReportActionsListPagingParams} from './types';

const PAGINATION_THRESHOLD = 0.75;

function useReportActionsListPaging({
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
}: UseReportActionsListPagingParams) {
    const lastRequestedOldestActionIDRef = useRef<string | undefined>(undefined);
    const lastRequestedNewestActionIDRef = useRef<string | undefined>(undefined);
    const newestRenderedActionID = listData.at(-1)?.reportActionID;

    const loadOlderChatsOnStartReached = () => {
        const shouldSkipOlderPageRequest = isOffline || !hasOlderActions || !oldestReportActionID || lastRequestedOldestActionIDRef.current === oldestReportActionID;
        if (shouldSkipOlderPageRequest) {
            return;
        }

        lastRequestedOldestActionIDRef.current = oldestReportActionID;
        loadOlderChats(false);
    };

    const loadNewerChatsAfterTransitions = () => {
        if (!isSearchTopmostFullScreenRoute()) {
            loadNewerChats(false);
            return;
        }

        TransitionTracker.runAfterTransitions({
            callback: () => {
                requestAnimationFrame(() => loadNewerChats(false));
            },
        });
    };

    // LegendList, the scroll check and the linked-action request below can all ask for the same page.
    const loadNewerChatsOnEndReached = () => {
        const shouldSkipNewerPageRequest = isOffline || !hasNewerActions || !newestRenderedActionID || lastRequestedNewestActionIDRef.current === newestRenderedActionID;
        if (shouldSkipNewerPageRequest) {
            return;
        }

        lastRequestedNewestActionIDRef.current = newestRenderedActionID;
        loadNewerChatsAfterTransitions();
    };

    // A failed request leaves the same edge action, so let the next scroll near that edge ask for its page again.
    useEffect(() => {
        if (!hasLoadingOlderReportActionsError) {
            return;
        }
        lastRequestedOldestActionIDRef.current = undefined;
    }, [hasLoadingOlderReportActionsError]);

    useEffect(() => {
        if (!hasLoadingNewerReportActionsError) {
            return;
        }
        lastRequestedNewestActionIDRef.current = undefined;
    }, [hasLoadingNewerReportActionsError]);

    const loadPagesNearScrollEdges = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
        const distanceFromBottom = Math.max(0, contentSize.height - layoutMeasurement.height - contentOffset.y);
        const isNearStart = contentOffset.y <= layoutMeasurement.height * PAGINATION_THRESHOLD;

        if (!isNearStart) {
            lastRequestedOldestActionIDRef.current = undefined;
        } else if (readyEndListIDRef.current === listID) {
            // Before the initial scroll lands, the list still reports offsets near the top. Loading older actions then
            // inserts a page above the target while it is being positioned.
            loadOlderChatsOnStartReached();
        }

        // onEndReachedThreshold counts the footer, and the newer-messages skeleton there is a screen tall, so measure
        // from the newest loaded message to start loading the next page as soon as the skeleton comes into view.
        if (distanceFromBottom - footerSizeRef.current > layoutMeasurement.height * PAGINATION_THRESHOLD) {
            lastRequestedNewestActionIDRef.current = undefined;
        } else if (readyEndListIDRef.current === listID) {
            loadNewerChatsOnEndReached();
        }
    };

    // The skeleton below a linked final action can keep the list end outside onEndReachedThreshold once the link sits at
    // the top, so request the newer page directly.
    const loadNewerChatsBelowLinkedAction = useEffectEvent(loadNewerChatsOnEndReached);
    const isInitialViewportLoaded = loadedInitialViewportListID === listID;
    useEffect(() => {
        const shouldSkipLinkedPageRequest = !isInitialViewportLoaded || !shouldShowNewerActionsSkeleton;
        if (shouldSkipLinkedPageRequest) {
            return;
        }
        const frame = requestAnimationFrame(loadNewerChatsBelowLinkedAction);
        return () => cancelAnimationFrame(frame);
    }, [isInitialViewportLoaded, shouldShowNewerActionsSkeleton]);

    return {loadOlderChatsOnStartReached, loadNewerChatsOnEndReached, loadPagesNearScrollEdges};
}

export default useReportActionsListPaging;
export {PAGINATION_THRESHOLD};
