import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import TripRoomApproveAllButton from '@pages/inbox/TripRoomApproveAllButton';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const TRIP_ROOM_ID = '7201';
const APPROVER_ACCOUNT_ID = 1;
const OTHER_APPROVER_ACCOUNT_ID = 3;
const NOW = new Date('2026-11-16T12:00:00Z');

function buildBooking(overrides: Partial<BookingApproval> = {}): BookingApproval {
    return {
        status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING,
        approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD,
        approvalID: 'approval',
        approverAccountIDs: [APPROVER_ACCOUNT_ID],
        deadline: {iso8601: '2026-11-16T14:00:00', zoneId: 'UTC'},
        ...overrides,
    };
}

async function setUpTrip(bookingApprovalState: Record<string, BookingApproval>) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.TRAVEL_APPROVAL]);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: APPROVER_ACCOUNT_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${TRIP_ROOM_ID}`, {reportID: TRIP_ROOM_ID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${TRIP_ROOM_ID}`, {tripData: {tripID: 'trip-lisbon', bookingApprovalState}});
    });
    await waitForBatchedUpdatesWithAct();
}

function renderApproveAll() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <TripRoomApproveAllButton reportID={TRIP_ROOM_ID} />
        </ComposeProviders>,
    );
}

describe('TripRoomApproveAllButton', () => {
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

    it('sends exactly the bookings the user can approve', async () => {
        // Given a trip with two bookings waiting on the user, plus one already approved, one for another approver and one past its deadline
        const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
        await setUpTrip({
            flight: buildBooking(),
            hotel: buildBooking(),
            car: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED}),
            train: buildBooking({approverAccountIDs: [OTHER_APPROVER_ACCOUNT_ID]}),
            rail: buildBooking({deadline: {iso8601: '2026-11-16T11:00:00', zoneId: 'UTC'}}),
        });
        renderApproveAll();
        await waitForBatchedUpdatesWithAct();

        // When the user taps Approve all in the header
        fireEvent.press(screen.getByText('Approve all'));
        await waitForBatchedUpdatesWithAct();

        // Then only the two bookings they can decide are sent, so nothing they didn't see waiting on them is approved
        const approveCalls = writeSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.APPROVE_TRAVEL_BOOKINGS);
        expect(approveCalls).toHaveLength(1);
        expect(approveCalls.at(0)?.[1]).toEqual(expect.objectContaining({reportID: TRIP_ROOM_ID, pnrIDs: JSON.stringify(['flight', 'hotel'])}));
    });

    it('stays hidden when only one booking waits on the user', async () => {
        // Given a trip where only one booking still waits on the user
        await setUpTrip({
            flight: buildBooking(),
            hotel: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.REJECTED}),
        });

        // When the header renders
        renderApproveAll();
        await waitForBatchedUpdatesWithAct();

        // Then there's no Approve all, since the card's own Approve covers it
        expect(screen.queryByText('Approve all')).not.toBeOnTheScreen();
    });
});
