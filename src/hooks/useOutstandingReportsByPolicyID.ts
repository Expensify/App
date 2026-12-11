/**
 * Returns the open and submitted workspace expense reports, grouped by policy ID, read through useOnyxState.
 * The grouping runs once per report write and every mounted consumer shares the result, see outstandingReportsByPolicyIDSelector.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {OutstandingReportsByPolicyID} from '@src/types/onyx/Report';

import {outstandingReportsByPolicyIDSelector} from '@selectors/Report';

import useOnyxState from './useOnyxState';

function useOutstandingReportsByPolicyID(): OutstandingReportsByPolicyID {
    return useOnyxState((state) => outstandingReportsByPolicyIDSelector(state[ONYXKEYS.COLLECTION.REPORT]), {
        // Reports are Search snapshot keys, but which reports can take expenses must not change on Search
        shouldUseLiveData: true,
        // The selector returns the previous object when nothing changed, so a deep compare of every report is not needed
        selectorEquality: Object.is,
    });
}

export default useOutstandingReportsByPolicyID;
