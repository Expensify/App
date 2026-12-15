import {getTripRoomIDsWaitingOnApprover} from '@libs/TravelApprovalUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {accountIDSelector} from '@src/selectors/Session';
import type {ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';

/** Counts the trips with a booking waiting on the user, read from each trip room's tripData so trips loaded by the to-do searches count too */
function approveTripsCountSelector(allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>, accountID: number | undefined): number {
    return getTripRoomIDsWaitingOnApprover(allReportNameValuePairs, accountID).length;
}

// Users without Needs approval select the same 0 on every write, so Onyx skips the re-render
const idleCountSelector = (): number => 0;

/** How many trips wait on the user's approval, for the Travel → Needs approval badge */
function useApproveTripsCount(isNeedsApprovalVisible: boolean): number {
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [count = 0] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
        selector: isNeedsApprovalVisible ? (allReportNameValuePairs) => approveTripsCountSelector(allReportNameValuePairs, accountID) : idleCountSelector,
    });
    return count;
}

export default useApproveTripsCount;
export {approveTripsCountSelector};
