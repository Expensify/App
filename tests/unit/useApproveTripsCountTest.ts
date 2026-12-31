import {renderHook} from '@testing-library/react-native';

import useApproveTripsCount, {approveTripsCountSelector} from '@hooks/useApproveTripsCount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const APPROVER_ACCOUNT_ID = 10;
const OTHER_APPROVER_ACCOUNT_ID = 20;

function buildTripData(status: BookingApproval['status'], approverAccountIDs: number[], pnrIDs = ['flight']): ReportNameValuePairs['tripData'] {
    const bookingApprovalState: Record<string, BookingApproval> = {};
    for (const pnrID of pnrIDs) {
        bookingApprovalState[pnrID] = {status, approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD, approvalID: `approval-${pnrID}`, approverAccountIDs};
    }
    return {tripID: 'trip', bookingApprovalState};
}

describe('approveTripsCountSelector', () => {
    it('counts the trips with a booking waiting on the user, once per trip', () => {
        // Given a trip with two bookings waiting on the user, a trip waiting on them, a trip they already decided and a trip waiting on someone else
        const allReportNameValuePairs: OnyxCollection<ReportNameValuePairs> = {
            [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`]: {tripData: buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, [APPROVER_ACCOUNT_ID], ['flight', 'hotel'])},
            [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}2`]: {tripData: buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, [APPROVER_ACCOUNT_ID])},
            [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}3`]: {tripData: buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED, [APPROVER_ACCOUNT_ID])},
            [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}4`]: {tripData: buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, [OTHER_APPROVER_ACCOUNT_ID])},
        };

        // When the Needs approval badge counts them
        // Then each trip counts once however many of its bookings wait, and only trips still waiting on this user count
        expect(approveTripsCountSelector(allReportNameValuePairs, APPROVER_ACCOUNT_ID)).toBe(2);
        expect(approveTripsCountSelector(undefined, APPROVER_ACCOUNT_ID)).toBe(0);
    });
});

describe('useApproveTripsCount', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: APPROVER_ACCOUNT_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`, {tripData: buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, [APPROVER_ACCOUNT_ID])});
        await waitForBatchedUpdates();
    });

    it('counts the trips waiting on the signed-in user, and updates when one is decided', async () => {
        // Given a trip room whose booking waits on the signed-in user, and a menu that shows Needs approval
        const {result} = renderHook(() => useApproveTripsCount(true));
        await waitForBatchedUpdates();

        // Then the badge counts it
        expect(result.current).toBe(1);

        // When the user approves the booking
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`, {tripData: {bookingApprovalState: {flight: {status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED}}}});
        await waitForBatchedUpdates();

        // Then the badge drops, since nothing waits on them anymore
        expect(result.current).toBe(0);
    });

    it('counts nothing while Needs approval is hidden', async () => {
        // Given the same trip waiting on the user, but a menu without Needs approval
        const {result} = renderHook(() => useApproveTripsCount(false));
        await waitForBatchedUpdates();

        // Then there is no count to show
        expect(result.current).toBe(0);
    });
});
