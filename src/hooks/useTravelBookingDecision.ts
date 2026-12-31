import {approveTravelBookings, rejectTravelBooking} from '@libs/actions/Travel';
import {getBookingTitle, getPNRReservationDataFromTripReport} from '@libs/TripReservationUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type ReportNameValuePairs from '@src/types/onyx/ReportNameValuePairs';

import type {OnyxEntry} from 'react-native-onyx';

import {tripBookingApprovalSelector} from '@selectors/ReportNameValuePairs';

import useAlertModals from './useAlertModals';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/**
 * Approve and Reject for a trip room's bookings. Offline they show the Spend offline message and send nothing,
 * because Spotnana may approve or cancel the booking at its deadline before a queued decision would reach it.
 */
function useTravelBookingDecision(tripRoomReport: OnyxEntry<Report>) {
    const {isOffline} = useNetwork();
    const {showOfflineModal} = useAlertModals();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {translate} = useLocalize();
    const [tripData] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${tripRoomReport?.reportID}`, {selector: tripBookingApprovalSelector});

    // The decision message names each booking. Its title needs Spotnana's whole trip payload, so only the titles are kept from it
    const bookingTitlesSelector = (reportNameValuePairs: OnyxEntry<ReportNameValuePairs>) =>
        Object.fromEntries(
            getPNRReservationDataFromTripReport(tripRoomReport, reportNameValuePairs, undefined, true).map(({pnrID, reservations}) => [pnrID, getBookingTitle(translate, reservations)]),
        );
    const [bookingTitles] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${tripRoomReport?.reportID}`, {selector: bookingTitlesSelector});

    const approveBookings = (pnrIDs: string[]) => {
        if (isOffline) {
            showOfflineModal();
            return;
        }
        approveTravelBookings({tripRoomReport, tripData, currentUserAccountID, delegateAccountID, bookingTitles}, pnrIDs);
    };

    const rejectBooking = (pnrID: string, reason?: string) => {
        if (isOffline) {
            showOfflineModal();
            return;
        }
        rejectTravelBooking({tripRoomReport, tripData, currentUserAccountID, delegateAccountID, bookingTitles}, pnrID, reason);
    };

    return {approveBookings, rejectBooking};
}

export default useTravelBookingDecision;
