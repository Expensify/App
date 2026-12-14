import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import type {FormOnyxValues} from '@components/Form/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useTravelBookingDecision from '@hooks/useTravelBookingDecision';

import Navigation from '@libs/Navigation/Navigation';
import type {TravelNavigatorParamList} from '@libs/Navigation/types';

import RejectReasonFormView from '@pages/iou/RejectReasonFormView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type ReportNameValuePairs from '@src/types/onyx/ReportNameValuePairs';

import type {StackScreenProps} from '@react-navigation/stack';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

/** The reason form for rejecting one booking from its card in the trip room. The reason is optional, since Spotnana takes none and it's only posted as a comment */

type DynamicTravelBookingRejectPageProps = StackScreenProps<TravelNavigatorParamList, typeof SCREENS.TRAVEL.DYNAMIC_BOOKING_REJECT>;

// The reason is optional, so any input passes
const acceptAnyReason = () => ({});

function DynamicTravelBookingRejectPage({route}: DynamicTravelBookingRejectPageProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {accountID} = useCurrentUserPersonalDetails();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.TRAVEL_BOOKING_REJECT.path);
    const {reportID, pnrID} = route.params;

    const [tripRoomReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const approverSelector = (reportNameValuePairs: OnyxEntry<ReportNameValuePairs>) =>
        !!reportNameValuePairs?.tripData?.bookingApprovalState?.[pnrID]?.approverAccountIDs?.includes(accountID);
    const [isApprover] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {selector: approverSelector});
    const {rejectBooking} = useTravelBookingDecision(tripRoomReport);

    const submitRejection = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM>) => {
        Navigation.goBack(backPath);
        rejectBooking(pnrID, values.comment);
    };

    // Only the booking's approvers get here from its card. The status isn't checked, so rejecting doesn't swap the form for Not Found while it closes
    if (!isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL) || !isApprover) {
        return <FullPageNotFoundView shouldShow />;
    }

    return (
        <RejectReasonFormView
            title={translate('travel.approval.rejectBookingTitle')}
            description={translate('travel.approval.rejectBookingDescription')}
            label={translate('travel.approval.rejectReasonOptional')}
            onSubmit={submitRejection}
            validate={acceptAnyReason}
            backTo={backPath}
            enabledWhenOffline={false}
        />
    );
}

export default DynamicTravelBookingRejectPage;
