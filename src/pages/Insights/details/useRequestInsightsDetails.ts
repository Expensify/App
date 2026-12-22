/** Requests the Details panel's data when it opens, and again when the query changes, the device comes back online, or the expenses change. */
import type {SearchQueryJSON} from '@components/Search/types';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import {getInsightsBiggestChanges, getInsightsDetails} from '@libs/actions/Insights';
import {search} from '@libs/actions/Search';

import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsBiggestChangesGroupBy} from '@src/types/onyx';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef} from 'react';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';

type BiggestChangesRequest = {
    query: InsightsDetailsQuery;
    groupBy: InsightsBiggestChangesGroupBy;
};

/**
 * Fetches the Details panel's sections and returns functions to fetch each request again. Top expenses the Details request doesn't ask for are fetched with Search.
 * With `shouldRequestOnEveryReturn`, they're also fetched every time the user returns to the panel.
 * When only the Biggest changes grouping changes, only that section is fetched again.
 */
function useRequestInsightsDetails(
    query: InsightsDetailsQuery | undefined,
    topExpensesQueryJSON: Readonly<SearchQueryJSON> | undefined,
    shouldRequestOnEveryReturn: boolean,
    biggestChangesRequest?: BiggestChangesRequest,
): {requestDetails: () => void; requestTopExpenses: () => void; requestBiggestChanges: () => void} {
    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();
    const [spendDataSignature] = useOnyx(ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE);

    const requestDetails = () => {
        if (isOffline || !query) {
            return;
        }
        getInsightsDetails(query.hash, query.jsonQuery, query.loadsTopExpenses ? query.topExpensesSnapshotHash : undefined);
    };

    const requestTopExpenses = () => {
        if (isOffline || !topExpensesQueryJSON) {
            return;
        }
        search({queryJSON: topExpensesQueryJSON, searchKey: undefined, offset: 0, isLoading: false});
    };

    const request = () => {
        requestDetails();
        if (!query?.loadsTopExpenses) {
            requestTopExpenses();
        }
    };

    const requestBiggestChanges = () => {
        if (isOffline || !biggestChangesRequest) {
            return;
        }
        getInsightsBiggestChanges(biggestChangesRequest.query.hash, biggestChangesRequest.query.jsonQuery, biggestChangesRequest.groupBy);
    };

    // An expense edit moves the spend signature and can change the panel's numbers and expenses, so they're fetched again.
    // A change made while an expense is open on top waits until the user is back on the panel.
    const refreshKey = [query?.hash, topExpensesQueryJSON?.hash, isOffline, spendDataSignature?.expenses ?? 0].join('|');
    const biggestChangesGroupBy = biggestChangesRequest?.groupBy;
    const lastRefreshKeyRef = useRef<string | undefined>(undefined);
    const lastBiggestChangesGroupByRef = useRef<InsightsBiggestChangesGroupBy | undefined>(undefined);
    const wasFocusedRef = useRef(false);

    const onRequestInputsChange = useEffectEvent(() => {
        const isReturn = !wasFocusedRef.current;
        wasFocusedRef.current = true;
        if ((shouldRequestOnEveryReturn && isReturn) || refreshKey !== lastRefreshKeyRef.current) {
            // A full request covers the grouping too, so a grouping that changed with it isn't fetched again
            lastRefreshKeyRef.current = refreshKey;
            lastBiggestChangesGroupByRef.current = biggestChangesGroupBy;
            request();
            return;
        }
        if (biggestChangesGroupBy !== lastBiggestChangesGroupByRef.current) {
            lastBiggestChangesGroupByRef.current = biggestChangesGroupBy;
            requestBiggestChanges();
        }
    });
    useEffect(() => {
        if (!isFocused) {
            wasFocusedRef.current = false;
            return;
        }
        onRequestInputsChange();
    }, [refreshKey, biggestChangesGroupBy, isFocused, shouldRequestOnEveryReturn]);

    return {requestDetails, requestTopExpenses, requestBiggestChanges};
}

export default useRequestInsightsDetails;
