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

import flightBookingCardSamples from '../data/FlightBookingCardSamples';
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
    airline: 'DL',
    airlineName: 'Delta',
    flightNumber: 'DL2721',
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
        expect(jest.mocked(addComment).mock.calls.at(0)?.at(0)?.text).toBe('Option 6: Delta DL2721, Main Cabin, $372.00');
    });

    it('shows a checkout without the traveler row when Concierge sends no name', async () => {
        // Given a checkout whose traveler changed their name after it was priced
        const {travelerName, ...checkoutWithoutTraveler} = checkoutCard;
        renderMessage(buildAction(checkoutWithoutTraveler));
        await waitForBatchedUpdatesWithAct();

        // Then the card still shows, without a traveler row
        expect(travelerName).toBeDefined();
        expect(screen.getByText('Book for $467.00')).toBeOnTheScreen();
        expect(screen.queryByText('Traveler')).not.toBeOnTheScreen();
    });

    it('marks an overnight arrival, names the operating airline, and shows each leg its own bags', async () => {
        // Given a round trip that lands in London the next day, with a codeshare return and a checked bag on the way out only
        const overnight = {...flight, airline: 'DL', flightNumber: 'DL20', origin: 'SEA', destination: 'LHR', departureTime: '2027-01-14T21:30:00', arrivalTime: '2027-01-15T15:05:00'};
        const back = {
            ...flight,
            airline: 'DL',
            flightNumber: 'DL21',
            origin: 'LHR',
            destination: 'SEA',
            departureTime: '2027-01-20T10:00:00',
            arrivalTime: '2027-01-20T12:00:00',
            operatedBy: 'Virgin Atlantic',
        };
        const legRules = {stops: 0, duration: 'PT9H35M', fareName: 'Main Cabin', cabin: 'ECONOMY', refund: '', change: 'Free changes', carryOn: ['1 carry-on bag']};
        renderMessage(
            buildAction({
                ...checkoutCard,
                legs: [
                    {...legRules, flights: [overnight], checkedBags: ['1 checked bag']},
                    {...legRules, flights: [back], checkedBags: []},
                ],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then the outbound arrival reads as the next day, the return names who flies it,
        // and each leg states its own bags instead of one line that implies both include a checked bag
        expect(screen.getByText('9:30 PM SEA → 3:05\u00A0PM\u00A0LHR\u00A0+1')).toBeOnTheScreen();
        expect(screen.getByLabelText('9:30 PM SEA → 3:05 PM LHR, Arrives 1 day later')).toBeOnTheScreen();
        expect(screen.getByText('Operated by Virgin Atlantic')).toBeOnTheScreen();
        expect(screen.getByText('1 carry-on bag • 1 checked bag')).toBeOnTheScreen();
        expect(screen.getByText('1 carry-on bag')).toBeOnTheScreen();
        expect(screen.queryByText('Bags')).not.toBeOnTheScreen();
    });

    it('shows a repriced checkout with the change, the fees and the new total, and no empty rows', async () => {
        // Given a checkout the airline repriced, which Auth sends without a fare or tax breakdown
        renderMessage(buildAction({...checkoutCard, previousTotal: 45200}));
        await waitForBatchedUpdatesWithAct();

        // Then the traveler sees what changed and what they now pay, with no rows for the amounts Auth left out
        expect(screen.getByText('The airline changed the price from $452.00 to $467.00.')).toBeOnTheScreen();
        expect(screen.getByText('Fees')).toBeOnTheScreen();
        expect(screen.getByText('$15.00')).toBeOnTheScreen();
        expect(screen.getByText('Book for $467.00')).toBeOnTheScreen();
        expect(screen.queryByText('Fare')).not.toBeOnTheScreen();
        expect(screen.queryByText('Taxes')).not.toBeOnTheScreen();
    });

    it('names a payment card without a nickname by its network', async () => {
        // Given a checkout paid with a card that has no nickname
        renderMessage(buildAction({...checkoutCard, card: {network: 'MasterCard', lastFour: '4444', isCompanyCard: false}}));
        await waitForBatchedUpdatesWithAct();

        // Then the card still shows and names the card by its network and last four
        expect(screen.getByText('MasterCard ending in 4444')).toBeOnTheScreen();
    });

    it("shows the airline's bag text from an Auth search as is, fees included", async () => {
        // Given Auth's outbound results, whose bag lists are the airline's own text with fees
        renderMessage(buildAction(flightBookingCardSamples.resultsOutboundCodeshareConnection));
        await waitForBatchedUpdatesWithAct();

        // When the traveler opens the codeshare flight's fares
        fireEvent.press(screen.getByLabelText(/^7:00 AM → 3:31 PM/));

        // Then each bag shows exactly as the airline wrote it, with no wording that calls the bags included or free
        expect(screen.getAllByText('1 carry-on bag • 1 checked bag, 50 lbs (45 USD) • +1 checked bag, 50 lbs (55 USD)').length).toBeGreaterThan(0);
        expect(screen.getByText('Operated by KL')).toBeOnTheScreen();
        expect(screen.queryByText(/included|free bag/i)).not.toBeOnTheScreen();
    });

    it.each([
        ['checkout', flightBookingCardSamples.checkout],
        ['checkout after a price change', flightBookingCardSamples.checkoutAfterPriceChange],
    ])('leaves out the bags and rules an Auth %s does not state', async (_, sample) => {
        // Given an Auth checkout whose legs list no bags, changes or refunds, which means the provider didn't say
        renderMessage(buildAction(sample));
        await waitForBatchedUpdatesWithAct();

        // Then the card makes no claim about them, so nobody pays believing a bag is or isn't included
        expect(screen.getByText(/^Book for /)).toBeOnTheScreen();
        expect(screen.queryByText('Bags')).not.toBeOnTheScreen();
        expect(screen.queryByText('Changes')).not.toBeOnTheScreen();
        expect(screen.queryByText('Refunds')).not.toBeOnTheScreen();
        expect(screen.queryByText(/included/i)).not.toBeOnTheScreen();
    });

    it('shows the price change of an Auth checkout after a price change', async () => {
        // Given Auth's checkout after the airline repriced the trip
        renderMessage(buildAction(flightBookingCardSamples.checkoutAfterPriceChange));
        await waitForBatchedUpdatesWithAct();

        // Then the change and the new total show
        expect(screen.getByText('The airline changed the price from $361.81 to $481.81.')).toBeOnTheScreen();
        expect(screen.getByText('Book for $481.81')).toBeOnTheScreen();
    });

    it("shows a leg's known rules on that leg only when the other leg's are unknown", async () => {
        // Given an Auth checkout where only the outbound leg states its bags and rules
        const [outbound, back] = flightBookingCardSamples.checkout.legs;
        const knownOutbound = {...outbound, carryOn: ['1 carry-on bag'], checkedBags: ['1 checked bag, 50 lbs (45 USD)'], change: 'Change allowed for 99 USD', refund: 'Non-refundable'};
        renderMessage(buildAction({...flightBookingCardSamples.checkout, legs: [knownOutbound, back]}));
        await waitForBatchedUpdatesWithAct();

        // Then the outbound leg shows its own rules, and no line suggests they cover the return
        expect(screen.getByText('1 carry-on bag • 1 checked bag, 50 lbs (45 USD)')).toBeOnTheScreen();
        expect(screen.getByText('Change allowed for 99 USD • Non-refundable')).toBeOnTheScreen();
        expect(screen.getAllByText(/1 checked bag, 50 lbs/)).toHaveLength(1);
        expect(screen.queryByText('Bags')).not.toBeOnTheScreen();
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
