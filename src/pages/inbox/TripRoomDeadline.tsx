import TravelDeadlineLine from '@components/TravelDeadlineLine';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useTravelApprovalNow from '@hooks/useTravelApprovalNow';

import {getTripDeadlineText, hasOutstandingBooking} from '@libs/TravelApprovalUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {StyleProp, ViewStyle} from 'react-native';

import {tripBookingApprovalSelector} from '@selectors/ReportNameValuePairs';
import React from 'react';

/** The deadline line under a trip room's header, shown while one of its bookings waits for approval */

type TripRoomDeadlineProps = {
    /** The trip room whose earliest booking deadline is shown */
    reportID: string;

    /** Spacing around the line, which depends on whether Approve all sits beside it */
    style?: StyleProp<ViewStyle>;
};

function TripRoomDeadline({reportID, style}: TripRoomDeadlineProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const [tripData] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {selector: tripBookingApprovalSelector});
    const isTravelApprovalEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL);
    const now = useTravelApprovalNow(isTravelApprovalEnabled && hasOutstandingBooking(tripData));

    const deadlineText = isTravelApprovalEnabled ? getTripDeadlineText(translate, tripData, now) : undefined;
    if (!deadlineText) {
        return null;
    }

    return (
        <TravelDeadlineLine
            text={deadlineText}
            style={style}
        />
    );
}

export default TripRoomDeadline;
