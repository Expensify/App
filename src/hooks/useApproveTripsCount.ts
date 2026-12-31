import {getTripRoomIDsWaitingOnApprover} from '@libs/TravelApprovalUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

/** Counts the trips with a booking waiting on the user, read from each trip room's tripData so trips loaded by the to-do searches count too */
function approveTripsCountSelector(allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>, accountID: number | undefined): number {
    return getTripRoomIDsWaitingOnApprover(allReportNameValuePairs, accountID).length;
}

/** How many trips wait on the user's approval, for the Travel → Needs approval badge */
function useApproveTripsCount(isNeedsApprovalVisible: boolean): number {
    // A hidden menu item reads no keys, so it never re-renders on trip room writes
    return useOnyxState(
        (state) => (isNeedsApprovalVisible ? approveTripsCountSelector(state[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS], state[ONYXKEYS.SESSION]?.accountID) : 0),
        // The badge counts every trip waiting on the user, not just the trips the open search loaded
        {shouldUseLiveData: true},
    );
}

export default useApproveTripsCount;
export {approveTripsCountSelector};
