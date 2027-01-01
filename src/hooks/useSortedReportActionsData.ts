import ONYXKEYS from '@src/ONYXKEYS';
import type {SortedReportActionsData} from '@src/types/onyx';

import {getSortedReportActionsData} from '@selectors/SortedReportActions';

import useNetwork from './useNetwork';
import useOnyxState from './useOnyxState';

/**
 * Returns the sorted actions, last action and one-transaction thread ID of every report, from the live Onyx state.
 * The map keeps its reference until one report's result changes, so it is compared by reference: a deep compare
 * would walk every report's actions.
 */
function useSortedReportActionsData(): SortedReportActionsData {
    // The offline state comes from NetworkState rather than the NETWORK key, which changes on every server response.
    const {isOffline} = useNetwork();
    return useOnyxState((state) => getSortedReportActionsData(state[ONYXKEYS.COLLECTION.REPORT_ACTIONS], state[ONYXKEYS.COLLECTION.REPORT], isOffline), {
        selectorEquality: Object.is,
        shouldUseLiveData: true,
    });
}

export default useSortedReportActionsData;
