import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import TripDetailsView from '@components/ReportActionItem/TripDetailsView';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation from '@libs/Navigation/Navigation';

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
// The reject page opens on top of whatever route is active, which these tests don't have, so keep only the suffix
jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => jest.fn((suffix: string) => suffix));

const TRIP_ROOM_ID = '7101';
const PNR_ID = 'PNR12345';
const NOW = new Date('2026-11-16T12:00:00Z');
const APPROVER_ACCOUNT_ID = 1;
const TRAVELER_ACCOUNT_ID = 2;
// Errors are keyed by the time they happened, like the action's failure data
const ERROR_KEY = '1';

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
        approverAccountIDs: [APPROVER_ACCOUNT_ID],
        deadline: {iso8601: deadline, zoneId: 'UTC'},
    };
}

async function setUpTrip(betas: Beta[], bookingApproval?: BookingApproval, currentUserAccountID?: number) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, betas);
        if (currentUserAccountID) {
            await Onyx.set(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
        }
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
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('describes a round-trip flight as one booking with travel approval', async () => {
        // Given a round-trip flight that doesn't need approval
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL]);

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then the subtitle counts the booking once instead of counting its legs
        expect(screen.getByText(/Round trip/)).toBeOnTheScreen();
        expect(screen.queryByText(/2 trips/)).not.toBeOnTheScreen();
    });

    it('shows the badge and deadline instead of the subtitle while a booking waits for approval', async () => {
        // Given a round-trip flight waiting for approval, with two hours left
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], buildOutstandingBooking('2026-11-16T14:00:00'));

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then the card shows its status and how long is left to decide, and the total moves to the bottom row as in the final design
        expect(screen.getByText('Outstanding')).toBeOnTheScreen();
        expect(screen.getByText(/^Auto-approves in .+ Free cancellation until then\.$/)).toBeOnTheScreen();
        expect(screen.queryByText(/Round trip/)).not.toBeOnTheScreen();
        expect(screen.queryByText(/2 trips/)).not.toBeOnTheScreen();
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

    it('shows Approve and Reject to an approver before the deadline, and Approve sends only that booking', async () => {
        // Given an approver opening a trip room with a booking waiting on them
        const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], buildOutstandingBooking('2026-11-16T14:00:00'), APPROVER_ACCOUNT_ID);
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Reject')).toBeOnTheScreen();

        // When they approve the booking from its card
        fireEvent.press(screen.getByText('Approve'));
        await waitForBatchedUpdatesWithAct();

        // Then only that booking is sent for approval
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.APPROVE_TRAVEL_BOOKINGS, expect.objectContaining({reportID: TRIP_ROOM_ID, pnrIDs: JSON.stringify([PNR_ID])}), expect.anything());
    });

    it('opens the reject reason page for the booking when the approver taps Reject', async () => {
        // Given an approver looking at a booking waiting on them
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], buildOutstandingBooking('2026-11-16T14:00:00'), APPROVER_ACCOUNT_ID);
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // When they tap Reject
        fireEvent.press(screen.getByText('Reject'));

        // Then the reason form opens for that booking, since the reason is asked before anything is sent
        expect(navigateSpy).toHaveBeenCalledWith(`reject-booking/${TRIP_ROOM_ID}/${PNR_ID}`);
    });

    it('shows the badge but no buttons to the traveler, who is not an approver', async () => {
        // Given the traveler opening their own trip room while the booking waits on someone else
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], buildOutstandingBooking('2026-11-16T14:00:00'), TRAVELER_ACCOUNT_ID);

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then they see where the booking is, but can't decide on it
        expect(screen.getByText('Outstanding')).toBeOnTheScreen();
        expect(screen.queryByText('Approve')).not.toBeOnTheScreen();
        expect(screen.queryByText('Reject')).not.toBeOnTheScreen();
    });

    it('hides the buttons once the booking is decided, and when the deadline passes while open', async () => {
        // Given an approver looking at a booking whose deadline is half an hour away
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], buildOutstandingBooking('2026-11-16T12:30:00'), APPROVER_ACCOUNT_ID);
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Approve')).toBeOnTheScreen();

        // When the deadline goes by with the card on screen
        act(() => {
            jest.advanceTimersByTime(30 * CONST.TRAVEL.BOOKING_APPROVAL.DEADLINE_REFRESH_INTERVAL_MS);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the buttons go away, since Spotnana has already acted on it
        expect(screen.queryByText('Approve')).not.toBeOnTheScreen();
        expect(screen.queryByText('Reject')).not.toBeOnTheScreen();
        expect(screen.getByText('The approval deadline has passed.')).toBeOnTheScreen();
    });

    it('keeps an approved booking on the card with its new badge and no buttons', async () => {
        // Given a booking the approver already approved
        await setUpTrip([CONST.BETAS.TRAVEL_APPROVAL], {...buildOutstandingBooking('2026-11-16T14:00:00'), status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED}, APPROVER_ACCOUNT_ID);

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then the card stays with the Approved badge and nothing left to press
        expect(screen.getByText('Approved')).toBeOnTheScreen();
        expect(screen.queryByText('Approve')).not.toBeOnTheScreen();
        expect(screen.queryByText('Reject')).not.toBeOnTheScreen();
    });

    it('says the booking no longer needs approval when a decision failed because it changed first', async () => {
        // Given a decision that came back with an error after another approver already approved the booking
        await setUpTrip(
            [CONST.BETAS.TRAVEL_APPROVAL],
            {
                ...buildOutstandingBooking('2026-11-16T14:00:00'),
                status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED,
                errors: {[ERROR_KEY]: "Couldn't update this booking. Please try again."},
            },
            APPROVER_ACCOUNT_ID,
        );

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then the card explains there's nothing left to decide, next to the latest status
        expect(screen.getByText('This booking no longer needs your approval.')).toBeOnTheScreen();
        expect(screen.queryByText("Couldn't update this booking. Please try again.")).not.toBeOnTheScreen();
        expect(screen.getByText('Approved')).toBeOnTheScreen();
    });

    it('keeps the error of a failed decision when the booking can still be decided', async () => {
        // Given a decision that failed and put the booking back to outstanding
        await setUpTrip(
            [CONST.BETAS.TRAVEL_APPROVAL],
            {...buildOutstandingBooking('2026-11-16T14:00:00'), errors: {[ERROR_KEY]: "Couldn't update this booking. Please try again."}},
            APPROVER_ACCOUNT_ID,
        );

        // When the trip room shows its booking cards
        renderTripDetails();
        await waitForBatchedUpdatesWithAct();

        // Then the approver sees the error and can try again
        expect(screen.getByText("Couldn't update this booking. Please try again.")).toBeOnTheScreen();
        expect(screen.getByText('Approve')).toBeOnTheScreen();
    });
});
