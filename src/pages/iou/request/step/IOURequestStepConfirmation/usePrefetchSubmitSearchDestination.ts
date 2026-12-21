/**
 * Loads the Search results a submit lands on while the confirmation page is open, so a user without them cached
 * does not wait for the Search request after the modal closes.
 */
import useOnyx from '@hooks/useOnyx';

import {search} from '@libs/actions/Search';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {Scheduler} from '@libs/Scheduler';
import type {IdleTask} from '@libs/Scheduler';
import {buildCannedSearchQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import getSubmitExpenseSearchType from '@pages/iou/request/step/confirmation/getSubmitExpenseSearchType';

import type {IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

const hasSnapshotDataSelector = (snapshot: OnyxEntry<SearchResults>) => !!snapshot?.data;

/** Search shows a submitted expense on top of cached results right away, but without them it waits for its own request */
function usePrefetchSubmitSearchDestination(iouType: IOUType, shouldPrefetch: boolean) {
    const queryJSON = buildSearchQueryJSON(buildCannedSearchQuery({type: getSubmitExpenseSearchType(iouType)}));
    const [hasDestinationData] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON?.hash}`, {selector: hasSnapshotDataSelector});

    // A snapshot still being read counts as missing, the deferred request is cancelled if the read finds data first
    const isDestinationMissing = !hasDestinationData;

    useEffect(() => {
        if (!shouldPrefetch || !isDestinationMissing || !queryJSON) {
            return;
        }

        let idleTask: IdleTask | undefined;
        const transitionHandle = TransitionTracker.runAfterTransitions({
            callback: () => {
                idleTask = Scheduler.scheduleWhenIdle(() => {
                    // No searchKey, it would overwrite the filters the user last picked for this tab with the canned query
                    search({queryJSON, searchKey: undefined, offset: 0, isLoading: false, shouldShowLoading: false});
                });
            },
            waitForUpcomingTransition: true,
        });

        return () => {
            transitionHandle.cancel();
            idleTask?.cancel();
        };
    }, [shouldPrefetch, isDestinationMissing, queryJSON]);
}

export default usePrefetchSubmitSearchDestination;
