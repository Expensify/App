import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import FlightBookingMessage from '@components/ReportActionItem/FlightBookingCard/FlightBookingMessage';
import Text from '@components/Text';

import {addComment} from '@libs/actions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Beta, ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Report'),
    addComment: jest.fn(),
}));

// The outcome card stands in for any card that throws while rendering
jest.mock('@components/ReportActionItem/FlightBookingCard/FlightOutcomeCard', () => ({
    __esModule: true,
    default: () => {
        throw new Error('The card failed to render');
    },
}));

const REPORT_ID = 'concierge-report-1';
const CURRENT_USER_ACCOUNT_ID = 1;
const ACTION_CREATED = '2027-01-10 10:02:00.000';
const MESSAGE_TEXT = 'Here are the best outbound flights.';

const flight = {
    airline: 'Delta',
    flightNumber: 'DL 2721',
    origin: 'SFO',
    destination: 'SEA',
    departureTime: '2027-01-14T08:30:00',
    arrivalTime: '2027-01-14T10:41:00',
};

const resultsCard = {
    version: 1,
    type: 'results',
    legIndex: 0,
    legCount: 2,
    itineraries: [
        {
            option: 6,
            flights: [flight],
            stops: 0,
            duration: 'PT2H11M',
            fares: [
                {
                    fareName: 'Main Cabin',
                    cabin: 'ECONOMY',
                    total: 37200,
                    currency: 'USD',
                    refund: '',
                    change: 'Free changes',
                    carryOn: ['1 carry-on bag'],
                    checkedBags: [],
                    policyViolations: [],
                    isListed: true,
                },
            ],
        },
    ],
};

const checkoutCard = {
    version: 1,
    type: 'checkout',
    legs: [{flights: [flight], stops: 0, duration: 'PT2H11M', fareName: 'Main Cabin', cabin: 'ECONOMY', refund: '', change: 'Free changes', carryOn: [], checkedBags: []}],
    policyViolations: [],
    travelerName: 'Test Tester',
    card: {name: 'Expensify Card', network: 'Visa', lastFour: '1234', isCompanyCard: true},
    price: {fees: [{type: 'tripFee', amount: 1500}], total: 46700, currency: 'USD'},
};

const outcomeCard = {version: 1, type: 'outcome', status: 'confirmed', price: {fees: [], total: 46700, currency: 'USD'}};

function buildAction(flightBooking: unknown, actorAccountID: number = CONST.ACCOUNT_ID.CONCIERGE): ReportAction {
    return {
        reportActionID: 'concierge-action-1',
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID,
        created: ACTION_CREATED,
        message: [{type: 'COMMENT', html: MESSAGE_TEXT, text: MESSAGE_TEXT}],
        originalMessage: {html: MESSAGE_TEXT, whisperedTo: [], flightBooking},
    };
}

function renderMessage(action: ReportAction) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <FlightBookingMessage
                action={action}
                reportID={REPORT_ID}
                originalReportID={undefined}
            >
                <Text>{MESSAGE_TEXT}</Text>
            </FlightBookingMessage>
        </ComposeProviders>,
    );
}

async function setBetas(betas: Beta[]) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, betas);
        await Onyx.set(ONYXKEYS.BETA_CONFIGURATION, {explicitOnly: [CONST.BETAS.CONCIERGE_FLIGHT_BOOKING]});
    });
    await waitForBatchedUpdatesWithAct();
}

async function setLastVisibleActionCreated(created: string) {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT, lastVisibleActionCreated: created});
    });
    await waitForBatchedUpdatesWithAct();
}

describe('FlightBookingMessage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        jest.mocked(addComment).mockClear();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@test.com'});
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        });
        await setBetas([CONST.BETAS.CONCIERGE_FLIGHT_BOOKING]);
        await setLastVisibleActionCreated(ACTION_CREATED);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the card in place of the message, and the message on request', async () => {
        // Given a traveler in the beta and a Concierge reply with valid results
        renderMessage(buildAction(resultsCard));
        await waitForBatchedUpdatesWithAct();

        // Then the card replaces the long message
        expect(screen.getByText('SFO → SEA')).toBeOnTheScreen();
        expect(screen.queryByText(MESSAGE_TEXT)).not.toBeOnTheScreen();

        // When the traveler asks for the full message
        fireEvent.press(screen.getByText('Show full message'), {preventDefault: jest.fn()});

        // Then the message shows under the card, since it can say things the card doesn't
        expect(screen.getByText(MESSAGE_TEXT)).toBeOnTheScreen();
    });

    it.each([
        ['the beta is off', [], buildAction(resultsCard)],
        ['only the all beta is on, since the beta is explicit only', [CONST.BETAS.ALL], buildAction(resultsCard)],
        ['the reply has no flight data', [CONST.BETAS.CONCIERGE_FLIGHT_BOOKING], buildAction(undefined)],
        ['the comment is not from Concierge', [CONST.BETAS.CONCIERGE_FLIGHT_BOOKING], buildAction(resultsCard, CURRENT_USER_ACCOUNT_ID)],
        ['the data is a future version', [CONST.BETAS.CONCIERGE_FLIGHT_BOOKING], buildAction({...resultsCard, version: 2})],
        ['the data is malformed', [CONST.BETAS.CONCIERGE_FLIGHT_BOOKING], buildAction({...resultsCard, itineraries: 'none'})],
        ['the card throws while rendering', [CONST.BETAS.CONCIERGE_FLIGHT_BOOKING], buildAction(outcomeCard)],
    ])('shows today’s message when %s', async (_, betas, action) => {
        // Given a reply that must not show a card
        await setBetas(betas);
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        // When it renders
        renderMessage(action);
        await waitForBatchedUpdatesWithAct();

        // Then the traveler sees the message exactly as before, with no card or card controls
        expect(screen.getByText(MESSAGE_TEXT)).toBeOnTheScreen();
        expect(screen.queryByText('Show full message')).not.toBeOnTheScreen();
        consoleErrorSpy.mockRestore();
    });

    it('replies with the flight number, fare and price when a fare is picked', async () => {
        // Given results on the newest message, with the flight's fares open
        renderMessage(buildAction(resultsCard));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('8:30 AM → 10:41 AM'));

        // When the traveler picks the fare
        fireEvent.press(screen.getByText('$372.00'));

        // Then the reply names everything Concierge needs to find the fare without the card
        expect(addComment).toHaveBeenCalledTimes(1);
        expect(jest.mocked(addComment).mock.calls.at(0)?.at(0)?.text).toBe('Option 6: Delta DL 2721, Main Cabin, $372.00');
    });

    it('sends exactly one yes when Book is pressed twice', async () => {
        // Given a checkout card on the newest message
        renderMessage(buildAction(checkoutCard));
        await waitForBatchedUpdatesWithAct();

        // When the traveler double taps Book
        fireEvent.press(screen.getByText('Book for $467.00'));
        fireEvent.press(screen.getByText('Book for $467.00'));

        // Then Concierge gets the one reply its summary asks for
        expect(addComment).toHaveBeenCalledTimes(1);
        expect(jest.mocked(addComment).mock.calls.at(0)?.at(0)?.text).toBe('yes');
    });

    it('sends nothing while offline', async () => {
        // Given a checkout card on the newest message, and no connection
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });
        renderMessage(buildAction(checkoutCard));
        await waitForBatchedUpdatesWithAct();

        // When the traveler presses Book
        fireEvent.press(screen.getByText('Book for $467.00'));

        // Then no yes waits in the offline queue to book later at a price that may have changed
        expect(addComment).not.toHaveBeenCalled();
    });

    it('sends nothing from an older card', async () => {
        // Given a checkout card with a newer message after it in the chat
        await setLastVisibleActionCreated('2027-01-10 10:05:00.000');
        renderMessage(buildAction(checkoutCard));
        await waitForBatchedUpdatesWithAct();

        // When the traveler presses Book on it
        fireEvent.press(screen.getByText('Book for $467.00'));

        // Then nothing is sent, since Concierge has moved on from that question
        expect(addComment).not.toHaveBeenCalled();
    });
});
