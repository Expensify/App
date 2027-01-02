/**
 * Loads older and newer pages of report actions when the user reaches either end of the list, including the newer
 * page below a linked action whose skeleton keeps the list end out of LegendList's reach.
 */
import useOnyx from '@hooks/useOnyx';

import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import ONYXKEYS from '@src/ONYXKEYS';
import {canLoadNewerReportActionsSelector} from '@src/selectors/ReportMetaData';
import type * as OnyxTypes from '@src/types/onyx';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useEffectEvent, useRef} from 'react';

import type {UseReportActionsListPagingParams} from './types';

const PAGINATION_THRESHOLD = 0.75;

const newestFetchedReportActionIDSelector = (paginationState: OnyxEntry<OnyxTypes.ReportPaginationState>) => paginationState?.newestFetchedReportActionID;

function useReportActionsListPaging({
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
}: UseReportActionsListPagingParams) {
    const [newestFetchedReportActionID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`, {selector: newestFetchedReportActionIDSelector});
    const [canLoadNewerReportActions = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {selector: canLoadNewerReportActionsSelector});
    const lastRequestedOldestActionIDRef = useRef<string | undefined>(undefined);
    const lastRequestedNewerCursorRef = useRef<string | undefined>(undefined);

    // loadNewerChats asks for the page after the stored cursor, and falls back to the newest action without one. A page
    // of actions the list hides moves the cursor but not the newest rendered message.
    const newerPageCursor = newestFetchedReportActionID ?? listData.at(-1)?.reportActionID;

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

    // LegendList, the scroll check and the requests below can all ask for the same page. A page asked for while another
    // one loads is not recorded, so the effect below asks for it once that load ends.
    const loadNewerChatsOnEndReached = () => {
        const shouldSkipNewerPageRequest = isOffline || !hasNewerActions || !canLoadNewerReportActions || !newerPageCursor || lastRequestedNewerCursorRef.current === newerPageCursor;
        if (shouldSkipNewerPageRequest) {
            return;
        }

        lastRequestedNewerCursorRef.current = newerPageCursor;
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
        lastRequestedNewerCursorRef.current = undefined;
    }, [hasLoadingNewerReportActionsError]);

    // onEndReachedThreshold counts the footer, and the newer-messages skeleton there is a screen tall, so measure from the
    // newest loaded message to start loading the next page as soon as the skeleton comes into view.
    const isNewestLoadedMessageNear = (distanceFromEnd: number, viewportLength: number) => distanceFromEnd - footerSizeRef.current <= viewportLength * PAGINATION_THRESHOLD;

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

        if (!isNewestLoadedMessageNear(distanceFromBottom, layoutMeasurement.height)) {
            lastRequestedNewerCursorRef.current = undefined;
        } else if (readyEndListIDRef.current === listID) {
            loadNewerChatsOnEndReached();
        }
    };

    // LegendList reports the end only once while the reader stays there, so ask for the next page when the cursor moves
    // or a load ends. A failed request waits for the next scroll instead, so a failing page is not requested in a loop.
    const loadNewerChatsIfNearEnd = useEffectEvent(() => {
        const listState = legendListRef.current?.getState();
        const isReaderNearNewestMessage = readyEndListIDRef.current === listID && !!listState && isNewestLoadedMessageNear(listState.distanceFromEnd, listState.scrollLength);
        if (hasLoadingNewerReportActionsError || !isReaderNearNewestMessage) {
            return;
        }
        loadNewerChatsOnEndReached();
    });
    useEffect(() => {
        loadNewerChatsIfNearEnd();
    }, [newerPageCursor, canLoadNewerReportActions, hasNewerActions]);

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
