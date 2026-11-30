/** Requests the Details panel's data when it opens, and again when the query changes, the device comes back online, or the expenses change. */
import type {SearchQueryJSON} from '@components/Search/types';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import {getInsightsBiggestChanges, getInsightsDetails} from '@libs/actions/Insights';
import {search} from '@libs/actions/Search';

import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsBiggestChangesGroupBy} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef} from 'react';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';

type BiggestChangesRequest = {
    query: InsightsDetailsQuery;
    groupBy: InsightsBiggestChangesGroupBy;
};

/** What the panel last requested */
type RequestedState = {
    /** Changes whenever the sections need fetching again */
    refreshKey: string;

    biggestChangesGroupBy: InsightsBiggestChangesGroupBy | undefined;

    /** Whether the panel was visible at the last check, so a return to it can be told apart */
    isFocused: boolean;
};

const REQUEST_TYPE = {
    NONE: 'none',
    FULL: 'full',
    BIGGEST_CHANGES: 'biggestChanges',
} as const;

/** Decides between fetching every section, only Biggest changes, or nothing. */
function getRequestType(previous: RequestedState | undefined, current: RequestedState, shouldRequestOnEveryReturn: boolean): ValueOf<typeof REQUEST_TYPE> {
    if (!current.isFocused) {
        return REQUEST_TYPE.NONE;
    }
    if (!previous || previous.refreshKey !== current.refreshKey || (shouldRequestOnEveryReturn && !previous.isFocused)) {
        return REQUEST_TYPE.FULL;
    }
    if (current.biggestChangesGroupBy !== undefined && previous.biggestChangesGroupBy !== current.biggestChangesGroupBy) {
        return REQUEST_TYPE.BIGGEST_CHANGES;
    }
    return REQUEST_TYPE.NONE;
}

/**
 * Fetches the Details panel's sections and returns a function to fetch them again. Without a Details request, only the Top expenses are fetched, using Search.
 * With `shouldRequestOnEveryReturn`, they're also fetched every time the user returns to the panel.
 * When only the Biggest changes grouping changes, only that section is fetched again.
 */
function useRequestInsightsDetails(
    query: InsightsDetailsQuery | undefined,
    topExpensesQueryJSON: Readonly<SearchQueryJSON> | undefined,
    shouldRequestOnEveryReturn: boolean,
    biggestChangesRequest?: BiggestChangesRequest,
): () => void {
    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();
    const [spendDataSignature] = useOnyx(ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE);

    const request = () => {
        if (isOffline) {
            return;
        }
        if (query) {
            getInsightsDetails(query.hash, query.jsonQuery, query.topExpensesSnapshotHash);
            return;
        }
        if (topExpensesQueryJSON) {
            search({queryJSON: topExpensesQueryJSON, searchKey: undefined, offset: 0, isLoading: false});
        }
    };

    const requestBiggestChanges = () => {
        if (isOffline || !biggestChangesRequest) {
            return;
        }
        getInsightsBiggestChanges(biggestChangesRequest.query.hash, biggestChangesRequest.query.jsonQuery);
    };

    // An expense edit moves the spend signature and can change the panel's numbers and expenses, so they're fetched again.
    // A change made while an expense is open on top waits until the user is back on the panel.
    const refreshKey = [query?.hash, topExpensesQueryJSON?.hash, isOffline, spendDataSignature?.expenses ?? 0].join('|');
    const biggestChangesGroupBy = biggestChangesRequest?.groupBy;
    const lastRequestedRef = useRef<RequestedState | undefined>(undefined);

    const onRequestedStateChange = useEffectEvent((current: RequestedState) => {
        const requestType = getRequestType(lastRequestedRef.current, current, shouldRequestOnEveryReturn);
        if (requestType === REQUEST_TYPE.NONE) {
            // Keeps what was last requested, so an expense edited while the panel is hidden gets fetched when the user comes back
            if (lastRequestedRef.current) {
                lastRequestedRef.current = {...lastRequestedRef.current, isFocused: current.isFocused};
            }
            return;
        }
        lastRequestedRef.current = current;
        if (requestType === REQUEST_TYPE.BIGGEST_CHANGES) {
            requestBiggestChanges();
            return;
        }
        request();
    });
    useEffect(() => {
        onRequestedStateChange({refreshKey, biggestChangesGroupBy, isFocused});
    }, [refreshKey, biggestChangesGroupBy, isFocused]);

    return request;
}

export default useRequestInsightsDetails;
