import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import TripDetailsView from '@components/ReportActionItem/TripDetailsView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Beta, Report} from '@src/types/onyx';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';
import type {TripData} from '@src/types/onyx/TripData';

import React from 'react';
import Onyx from 'react-native-onyx';

import {airReservationPnrData, airReservationTravelers} from '../data/TripAirReservationData';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@react-navigation/native');

const TRIP_ROOM_ID = '7101';
const PNR_ID = 'PNR12345';
const NOW = new Date('2026-11-16T12:00:00Z');

// One round-trip flight: one booking with two legs
const tripPayload = createMock<TripData>({
    pnrs: [{...airReservationPnrData, data: {...airReservationPnrData.data, pnrTravelers: airReservationTravelers}}],
});

const tripRoom = createMock<Report>({
    reportID: TRIP_ROOM_ID,
    reportName: 'Trip to Denver',
    type: CONST.REPORT.TYPE.CHAT,
    chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
});

function buildOutstandingBooking(deadline: string): BookingApproval {
    return {
        status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING,
        approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.SOFT,
        approvalID: 'approval',
        approverAccountIDs: [1],
        deadline: {iso8601: deadline, zoneId: 'UTC'},
    };
}

async function setUpTrip(betas: Beta[], bookingApproval?: BookingApproval) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, betas);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${TRIP_ROOM_ID}`, {
            tripData: {tripID: 'trip-denver', payload: tripPayload, bookingApprovalState: bookingApproval ? {[PNR_ID]: bookingApproval} : undefined},
        });
    });
    await waitForBatchedUpdatesWithAct();
}

function renderTripDetails() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <TripDetailsView
                tripRoomReport={tripRoom}
                shouldShowHorizontalRule={false}
                tripTransactions={[]}
            />
        </ComposeProviders>,
    );
}

describe('TripDetailsView', () => {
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

    it('describes a round-trip flight as one booking and shows its badge and deadline with travel approval', async () => {
        // Given a round-trip flight waiting for approval, with two hours left
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], buildOutstandingBooking('2026-11-16T14:00:00'));

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then the card counts the booking once, and shows its status and how long is left to decide
        expect(screen.getByText(/Round trip/)).toBeOnTheScreen();
        expect(screen.queryByText(/2 trips/)).not.toBeOnTheScreen();
        expect(screen.getByText('Outstanding')).toBeOnTheScreen();
        expect(screen.getByText(/^Auto-approves in .+ Free cancellation until then\.$/)).toBeOnTheScreen();
    });

    it('says the deadline has passed once it goes by while the trip room is open', async () => {
        // Given a booking whose deadline is half an hour away
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], buildOutstandingBooking('2026-11-16T12:30:00'));
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(/Auto-approves in/)).toBeOnTheScreen();

        // When the deadline goes by with the card on screen
        act(() => {
            jest.advanceTimersByTime(30 * CONST.TRAVEL.BOOKING_APPROVAL.DEADLINE_REFRESH_INTERVAL_MS);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the card says the deadline has passed instead of counting down
        expect(screen.getByText('The approval deadline has passed.')).toBeOnTheScreen();
        expect(screen.queryByText(/Auto-approves in/)).not.toBeOnTheScreen();
    });

    it('says nothing about the deadline of a passive approval, even after it passes', async () => {
        // Given a passive approval whose deadline went by an hour ago, which never needed a decision
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], {...buildOutstandingBooking('2026-11-16T11:00:00'), approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.PASSIVE});

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then no deadline line shows, since there was no deadline to miss
        expect(screen.queryByText('The approval deadline has passed.')).not.toBeOnTheScreen();
        expect(screen.queryByText(/Auto-approves in/)).not.toBeOnTheScreen();
    });

    it('keeps counting flight legs without travel approval', async () => {
        // Given the same booking for a user without the travel approval beta
        await setUpTrip([], buildOutstandingBooking('2026-11-16T14:00:00'));

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then the card stays as it was before the beta
        expect(screen.getByText(/2 trips/)).toBeOnTheScreen();
        expect(screen.queryByText('Outstanding')).not.toBeOnTheScreen();
        expect(screen.queryByText(/Auto-approves in/)).not.toBeOnTheScreen();
    });
});
