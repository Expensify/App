import Button from '@components/Button';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useTravelApprovalNow from '@hooks/useTravelApprovalNow';
import useTravelBookingDecision from '@hooks/useTravelBookingDecision';

import {getApprovableBookingIDs, hasOutstandingBooking} from '@libs/TravelApprovalUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {StyleProp, ViewStyle} from 'react-native';

import {tripBookingApprovalSelector} from '@selectors/ReportNameValuePairs';
import React from 'react';
import {View} from 'react-native';

/** Approve all in the trip room header, shown when more than one booking waits on the user and sending exactly those bookings */

type TripRoomApproveAllButtonProps = {
    /** The trip room whose bookings the button approves */
    reportID: string;

    /** Where the button sits in the header: beside the title, or in its own row under it on narrow layouts */
    style?: StyleProp<ViewStyle>;
};

function TripRoomApproveAllButton({reportID, style}: TripRoomApproveAllButtonProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {accountID} = useCurrentUserPersonalDetails();
    const [tripRoomReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [tripData] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {selector: tripBookingApprovalSelector});
    const isTravelApprovalEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL);
    const now = useTravelApprovalNow(isTravelApprovalEnabled && hasOutstandingBooking(tripData));
    const {approveBookings} = useTravelBookingDecision(tripRoomReport);

    const approvableBookingIDs = isTravelApprovalEnabled ? getApprovableBookingIDs(tripData, accountID, now) : [];
    // With one booking left, its card's own Approve does the same
    if (approvableBookingIDs.length < 2) {
        return null;
    }

    return (
        <View style={style}>
            <Button
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={() => approveBookings(approvableBookingIDs)}
                sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.TRAVEL_APPROVE_ALL_BUTTON}
            >
                <Button.Text>{translate('travel.approval.approveAll')}</Button.Text>
            </Button>
        </View>
    );
}

export default TripRoomApproveAllButton;
