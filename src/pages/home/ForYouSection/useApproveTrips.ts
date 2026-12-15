import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import Navigation from '@libs/Navigation/Navigation';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';
import {getTripRoomIDsWaitingOnApprover} from '@libs/TravelApprovalUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {accountIDSelector} from '@src/selectors/Session';
import type {ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

type TripsWaitingOnApprover = {
    /** How many trips have a booking waiting on the user */
    count: number;

    /** The trip room to open when only one trip waits */
    tripRoomID: string | undefined;
};

type ApproveTrips = {
    /** Number of trips waiting on the user's approval, used to decide whether to render the row */
    count: number;

    /** Opens the trip room when one trip waits, or Travel → Needs approval when there are several */
    approveTrips: () => void;
};

const noTripsWaiting: TripsWaitingOnApprover = {count: 0, tripRoomID: undefined};

/** Counts trips, not bookings, since the user approves a trip's bookings together in its trip room */
function tripsWaitingOnApproverSelector(allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>, accountID: number | undefined): TripsWaitingOnApprover {
    const tripRoomIDs = getTripRoomIDsWaitingOnApprover(allReportNameValuePairs, accountID);
    return {count: tripRoomIDs.length, tripRoomID: tripRoomIDs.at(0)};
}

// Users without trip approvals select the same value on every write, so Onyx skips the re-render
const idleSelector = (): TripsWaitingOnApprover => noTripsWaiting;

/** Handles the "Approve X trip(s)" row on the "For you" section of the home page. */
function useApproveTrips(): ApproveTrips {
    const {isBetaEnabled} = usePermissions();
    const isTravelApprovalEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL);
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [{count, tripRoomID} = noTripsWaiting] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
        selector: isTravelApprovalEnabled ? (allReportNameValuePairs) => tripsWaitingOnApproverSelector(allReportNameValuePairs, accountID) : idleSelector,
    });

    const approveTrips = () => {
        if (count === 1 && tripRoomID) {
            Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(tripRoomID, undefined, undefined, ROUTES.HOME));
            return;
        }
        const needsApprovalQuery = getSuggestedSearches(accountID)[CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS].searchQuery;
        Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: needsApprovalQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS}));
    };

    return {count, approveTrips};
}

export default useApproveTrips;
export {tripsWaitingOnApproverSelector};
