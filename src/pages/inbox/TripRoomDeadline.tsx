import TravelDeadlineLine from '@components/TravelDeadlineLine';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelApprovalNow from '@hooks/useTravelApprovalNow';

import {getTripDeadlineText, hasOutstandingBooking} from '@libs/TravelApprovalUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type ReportNameValuePairs from '@src/types/onyx/ReportNameValuePairs';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

/** The deadline line under a trip room's header, shown while one of its bookings waits for approval */

type TripRoomDeadlineProps = {
    /** The trip room whose earliest booking deadline is shown */
    reportID: string;
};

const tripDataSelector = (reportNameValuePairs: OnyxEntry<ReportNameValuePairs>) => reportNameValuePairs?.tripData;

function TripRoomDeadline({reportID}: TripRoomDeadlineProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const [tripData] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {selector: tripDataSelector});
    const isTravelApprovalEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL);
    const now = useTravelApprovalNow(isTravelApprovalEnabled && hasOutstandingBooking(tripData));

    const deadlineText = isTravelApprovalEnabled ? getTripDeadlineText(translate, tripData, now) : undefined;
    if (!deadlineText) {
        return null;
    }

    return (
        <TravelDeadlineLine
            text={deadlineText}
            style={styles.pb3}
        />
    );
}

export default TripRoomDeadline;
