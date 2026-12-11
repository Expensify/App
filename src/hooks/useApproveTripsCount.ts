import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';

/** Counts the trip rooms waiting on the user. The backend flags a trip room for each approver it waits on, and a decision clears the flag right away. */
function approveTripsCountSelector(reports: OnyxCollection<Report>): number {
    let count = 0;
    for (const report of Object.values(reports ?? {})) {
        if (report?.chatType === CONST.REPORT.CHAT_TYPE.TRIP_ROOM && report.hasOutstandingChildRequest) {
            count++;
        }
    }
    return count;
}

// Users who approve no trips select the same 0 on every report write, so Onyx skips the re-render
const idleCountSelector = (): number => 0;

/** How many trips wait on the user's approval, for the Travel → Needs approval badge */
function useApproveTripsCount(): number {
    const [isTripApprover = false] = useOnyx(ONYXKEYS.NVP_TRIP_APPROVER);
    const [count = 0] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: isTripApprover ? approveTripsCountSelector : idleCountSelector});
    return count;
}

export default useApproveTripsCount;
export {approveTripsCountSelector};
