import useOnyx from '@hooks/useOnyx';

import type {ReservationData} from '@libs/TripReservationUtils';
import {getReservationsFromSpotnanaPayload} from '@libs/TripReservationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';

import {emailSelector} from '@selectors/Session';

import useTripRoomReportIDs from './useTripRoomReportIDs';

type UpcomingReservation = ReservationData & {
    reportID: string;
};

function isCurrentUserTraveler(reportNameValuePairs: Pick<ReportNameValuePairs, 'tripData'> | undefined, currentUserEmail: string): boolean {
    return reportNameValuePairs?.tripData?.payload?.pnrs.some((pnr) => pnr.data.travelers?.some((traveler) => traveler.user?.email === currentUserEmail)) ?? false;
}

function useUpcomingTravelReservations(): UpcomingReservation[] {
    const tripRoomReportIDs = useTripRoomReportIDs();
    // Opening any report writes its name-value pairs, so Home reads only the trip data of trip rooms to re-render only when a trip changes
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
        selector: (allReportNameValuePairs) => {
            const tripRoomNameValuePairs: Record<string, Pick<ReportNameValuePairs, 'tripData'>> = {};
            for (const reportID of tripRoomReportIDs) {
                const key = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`;
                tripRoomNameValuePairs[key] = {tripData: allReportNameValuePairs?.[key]?.tripData};
            }
            return tripRoomNameValuePairs;
        },
    });
    const [currentUserEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});

    if (!currentUserEmail) {
        return [];
    }

    const now = new Date();
    const windowEnd = new Date(now);
    windowEnd.setDate(windowEnd.getDate() + CONST.UPCOMING_TRAVEL_WINDOW_DAYS);

    const upcoming: UpcomingReservation[] = [];

    for (const reportID of tripRoomReportIDs) {
        const tripReportNameValuePairs = reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`];
        if (!isCurrentUserTraveler(tripReportNameValuePairs, currentUserEmail)) {
            continue;
        }
        const reservations = getReservationsFromSpotnanaPayload(reportID, tripReportNameValuePairs?.tripData?.payload);
        for (const resData of reservations) {
            if (resData.isCancelled) {
                continue;
            }
            const startDate = new Date(resData.reservation.start.date);
            if (Number.isNaN(startDate.getTime())) {
                continue;
            }
            if (startDate >= now && startDate <= windowEnd) {
                upcoming.push({...resData, reportID});
            }
        }
    }

    return upcoming.sort((a, b) => new Date(a.reservation.start.date).getTime() - new Date(b.reservation.start.date).getTime());
}

export default useUpcomingTravelReservations;
export type {UpcomingReservation};
