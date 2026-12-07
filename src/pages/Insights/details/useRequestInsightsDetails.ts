/** Requests the Details panel's data when it opens, and again when the query changes, the device comes back online, or the expenses change. */
import type {SearchQueryJSON} from '@components/Search/types';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import {getInsightsDetails} from '@libs/actions/Insights';
import {search} from '@libs/actions/Search';

import ONYXKEYS from '@src/ONYXKEYS';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef} from 'react';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';

/**
 * Fetches the Details panel's sections. Use Search for expenses when Details doesn't populate their snapshot.
 * With `shouldRequestOnEveryReturn`, they're also fetched every time the user returns to the panel.
 */
function useRequestInsightsDetails(query: InsightsDetailsQuery | undefined, topExpensesQueryJSON: Readonly<SearchQueryJSON> | undefined, shouldRequestOnEveryReturn: boolean) {
    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();
    const [spendDataSignature] = useOnyx(ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE);

    const requestDetails = () => {
        if (isOffline || !query) {
            return;
        }
        getInsightsDetails(query.hash, query.jsonQuery, query.topExpensesSnapshotHash);
    };

    const requestSearch = () => {
        if (isOffline || !topExpensesQueryJSON || query?.topExpensesSnapshotHash !== undefined) {
            return;
        }
        search({queryJSON: topExpensesQueryJSON, searchKey: undefined, offset: 0, isLoading: false});
    };

    const onRefreshKeyChange = useEffectEvent(() => {
        requestDetails();
        requestSearch();
    });

    // An expense edit moves the spend signature and can change the panel's numbers and expenses, so they're fetched again.
    // A change made while an expense is open on top waits until the user is back on the panel.
    const refreshKey = [query?.hash, topExpensesQueryJSON?.hash, isOffline, spendDataSignature?.expenses ?? 0].join('|');
    const lastRefreshKeyRef = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (!isFocused || (!shouldRequestOnEveryReturn && refreshKey === lastRefreshKeyRef.current)) {
            return;
        }
        lastRefreshKeyRef.current = refreshKey;
        onRefreshKeyChange();
    }, [refreshKey, isFocused, shouldRequestOnEveryReturn]);

    return {requestDetails, requestTopExpenses: query?.topExpensesSnapshotHash === undefined ? requestSearch : requestDetails};
}

export default useRequestInsightsDetails;
