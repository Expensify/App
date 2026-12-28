/**
 * Loads older and newer pages of report actions as the user reaches either end of the list, including the newer
 * pages FlashList doesn't ask for again while the list stays at the bottom.
 */
import useOnyx from '@hooks/useOnyx';

import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import ONYXKEYS from '@src/ONYXKEYS';
import {canLoadNewerReportActionsSelector} from '@src/selectors/ReportMetaData';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useEffectEvent, useRef} from 'react';

import type {UseReportActionsListPagingParams} from './types';

const START_REACHED_THRESHOLD = 0.75;

const newestFetchedReportActionIDSelector = (paginationState: OnyxEntry<OnyxTypes.ReportPaginationState>) => paginationState?.newestFetchedReportActionID;

function useReportActionsListPaging({reportID, hasNewerActions, loadOlderChats, loadNewerChats, listRef}: UseReportActionsListPagingParams) {
    const loadOlderChatsOnEndReached = () => {
        loadOlderChats(false);
    };

    const [newestFetchedReportActionID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`, {selector: newestFetchedReportActionIDSelector});
    const [canLoadNewerReportActions = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {selector: canLoadNewerReportActionsSelector});
    const requestedNewerCursorRef = useRef(newestFetchedReportActionID);
    const listHeightRef = useRef(0);

    const loadNewerChatsAfterTransitions = () => {
        if (!canLoadNewerReportActions) {
            // FlashList won't call this again while the list stays at the bottom, so let the effect below ask for this page once loading ends
            requestedNewerCursorRef.current = undefined;
            return;
        }
        requestedNewerCursorRef.current = newestFetchedReportActionID;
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

    // FlashList won't call onStartReached again while the user stays at the bottom, so ask for the next page when the cursor moves.
    const loadNewerChatsIfAtBottom = useEffectEvent(() => {
        if (!hasNewerActions || !newestFetchedReportActionID || requestedNewerCursorRef.current === newestFetchedReportActionID || listHeightRef.current <= 0) {
            return;
        }
        const scrollOffset = listRef.current?.getAbsoluteLastScrollOffset?.();
        if (scrollOffset === undefined || scrollOffset > listHeightRef.current * START_REACHED_THRESHOLD) {
            return;
        }
        loadNewerChatsAfterTransitions();
    });

    useEffect(() => {
        loadNewerChatsIfAtBottom();
    }, [hasNewerActions, newestFetchedReportActionID, canLoadNewerReportActions]);

    return {loadOlderChatsOnEndReached, loadNewerChatsAfterTransitions, listHeightRef};
}

export default useReportActionsListPaging;
export {START_REACHED_THRESHOLD};
