import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import TripRoomDeadline from '@pages/inbox/TripRoomDeadline';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Beta} from '@src/types/onyx';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const TRIP_ROOM_ID = '7102';
const NOW = new Date('2026-11-16T12:00:00Z');

function buildBooking(status: BookingApproval['status'], deadline: string): BookingApproval {
    return {status, approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.SOFT, approvalID: 'approval', approverAccountIDs: [1], deadline: {iso8601: deadline, zoneId: 'UTC'}};
}

async function setUpTrip(betas: Beta[], bookingApprovalState: Record<string, BookingApproval>) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, betas);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${TRIP_ROOM_ID}`, {tripData: {tripID: 'trip', bookingApprovalState}});
    });
    await waitForBatchedUpdatesWithAct();
}

function renderDeadline() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <TripRoomDeadline reportID={TRIP_ROOM_ID} />
        </ComposeProviders>,
    );
}

describe('TripRoomDeadline', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.useFakeTimers({now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask']});
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
    });

    afterEach(async () => {
        jest.useRealTimers();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the earliest deadline of the bookings still waiting for approval', async () => {
        // Given a trip with a decided booking due first and two outstanding ones, due in 2 and 5 hours
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], {
            approved: buildBooking(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED, '2026-11-16T12:30:00'),
            later: buildBooking(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, '2026-11-16T17:00:00'),
            sooner: buildBooking(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, '2026-11-16T14:00:00'),
        });

        // When the trip room header shows
        renderDeadline();
        await waitForBatchedUpdatesWithAct();

        // Then it counts down to the soonest outstanding booking, since that's the next one to decide
        expect(screen.getByText(/^Auto-approves in (2h|1h 5\dm)\b/)).toBeOnTheScreen();
    });

    it('shows nothing when no booking waits for approval or without travel approval', async () => {
        // Given a trip with an outstanding booking but no travel approval beta
        await setUpTrip([], {sooner: buildBooking(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, '2026-11-16T14:00:00')});

        // When the trip room header shows
        renderDeadline();
        await waitForBatchedUpdatesWithAct();

        // Then there's no deadline line
        expect(screen.queryByText(/Auto-approves in/)).not.toBeOnTheScreen();
    });
});
