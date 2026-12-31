/**
 * Loads older and newer pages of report actions as the user reaches either end of the list, including the newer
 * pages FlashList doesn't ask for again while the list stays at the bottom.
 */
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import ONYXKEYS from '@src/ONYXKEYS';
import {canLoadNewerReportActionsSelector} from '@src/selectors/ReportMetaData';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef} from 'react';

import type {UseReportActionsListPagingParams} from './types';

const START_REACHED_THRESHOLD = 0.75;

const newestFetchedReportActionIDSelector = (paginationState: OnyxEntry<OnyxTypes.ReportPaginationState>) => paginationState?.newestFetchedReportActionID;

function useReportActionsListPaging({reportID, hasNewerActions, loadOlderChats, loadNewerChats, listRef}: UseReportActionsListPagingParams) {
    const loadOlderChatsOnEndReached = () => {
        loadOlderChats(false);
    };

    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();
    const [newestFetchedReportActionID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`, {selector: newestFetchedReportActionIDSelector});
    const [canLoadNewerReportActions = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {selector: canLoadNewerReportActionsSelector});
    const requestedNewerCursorRef = useRef(newestFetchedReportActionID);
    const listHeightRef = useRef(0);
    const newerChatsTransitionRef = useRef<ReturnType<typeof TransitionTracker.runAfterTransitions> | undefined>(undefined);

    const isListAtBottom = () => {
        const scrollOffset = listRef.current?.getAbsoluteLastScrollOffset?.();
        return listHeightRef.current > 0 && scrollOffset !== undefined && scrollOffset <= listHeightRef.current * START_REACHED_THRESHOLD;
    };

    const loadNewerChatsAfterTransitions = () => {
        // No page loads while OpenReport or another page is loading, and loadNewerChats sends nothing while offline or unfocused. FlashList
        // won't call this again while the list stays at the bottom, so let the effect below ask for this page once it can load
        if (!canLoadNewerReportActions || isOffline || !isFocused) {
            requestedNewerCursorRef.current = undefined;
            return;
        }
        requestedNewerCursorRef.current = newestFetchedReportActionID;
        if (!isSearchTopmostFullScreenRoute()) {
            loadNewerChats(false);
            return;
        }

        newerChatsTransitionRef.current?.cancel();
        newerChatsTransitionRef.current = TransitionTracker.runAfterTransitions({
            callback: () => {
                requestAnimationFrame(() => {
                    // The user can scroll away while the transition runs, and FlashList asks again once they return to the bottom
                    if (!isListAtBottom()) {
                        requestedNewerCursorRef.current = undefined;
                        return;
                    }
                    loadNewerChats(false);
                });
            },
        });
    };

    // FlashList won't call onStartReached again while the user stays at the bottom, so ask for the next page when the cursor moves.
    const loadNewerChatsIfAtBottom = useEffectEvent(() => {
        if (!hasNewerActions || !newestFetchedReportActionID || requestedNewerCursorRef.current === newestFetchedReportActionID || !isListAtBottom()) {
            return;
        }
        loadNewerChatsAfterTransitions();
    });

    useEffect(() => {
        loadNewerChatsIfAtBottom();
    }, [hasNewerActions, newestFetchedReportActionID, canLoadNewerReportActions, isOffline, isFocused]);

    useEffect(() => () => newerChatsTransitionRef.current?.cancel(), []);

    return {loadOlderChatsOnEndReached, loadNewerChatsAfterTransitions, listHeightRef};
}

export default useReportActionsListPaging;
export {START_REACHED_THRESHOLD};
