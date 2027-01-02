import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import FlightOutcomeCard from '@components/ReportActionItem/FlightBookingCard/FlightOutcomeCard';
import FlightResultsCard from '@components/ReportActionItem/FlightBookingCard/FlightResultsCard';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FlightBookingCardItinerary, FlightBookingCardOutcome, FlightBookingCardResults} from '@src/types/onyx/FlightBookingCard';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

function renderWithProviders(children: ReactNode) {
    return render(<ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>{children}</ComposeProviders>);
}

function buildItinerary(option: number): FlightBookingCardItinerary {
    return {
        option,
        flights: [
            {
                airline: 'DL',
                flightNumber: `DL${option}00`,
                origin: 'SFO',
                destination: 'SEA',
                departureTime: `2027-01-14T${String(option + 5).padStart(2, '0')}:00:00`,
                arrivalTime: `2027-01-14T${String(option + 7).padStart(2, '0')}:00:00`,
            },
        ],
        stops: 0,
        duration: 'PT2H',
        fares: [{fareName: 'Main Cabin', cabin: 'ECONOMY', total: 30000 + option, currency: 'USD', refund: '', change: '', carryOn: [], checkedBags: [], policyViolations: []}],
    };
}

describe('Flight booking cards', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    describe('FlightOutcomeCard', () => {
        it.each([
            [CONST.FLIGHT_BOOKING_CARD.STATUS.CONFIRMED, 'Booked'],
            [CONST.FLIGHT_BOOKING_CARD.STATUS.PENDING, 'Booking in progress'],
            [CONST.FLIGHT_BOOKING_CARD.STATUS.PENDING_APPROVAL, 'Awaiting approval'],
        ])('shows the %s status as "%s"', async (status, badgeText) => {
            // Given the outcome of a booking
            const card: FlightBookingCardOutcome = {version: 1, type: 'outcome', status, price: {fees: [], total: 46700, currency: 'USD'}};

            // When the card renders
            renderWithProviders(<FlightOutcomeCard card={card} />);
            await waitForBatchedUpdatesWithAct();

            // Then its badge names what happened, so a pending booking never reads as booked
            expect(screen.getByText(badgeText)).toBeOnTheScreen();
        });
    });

    describe('FlightResultsCard', () => {
        it('lists the first flights and shows the rest on request', async () => {
            // Given more flights than a card lists at first
            const card: FlightBookingCardResults = {version: 1, type: 'results', legIndex: 0, legCount: 1, itineraries: [1, 2, 3, 4, 5, 6].map(buildItinerary)};
            renderWithProviders(
                <FlightResultsCard
                    card={card}
                    canReply
                    onReply={() => {}}
                />,
            );
            await waitForBatchedUpdatesWithAct();

            // Then only the first ones show, with a button for the rest
            expect(screen.getByText('9:00 AM → 11:00 AM')).toBeOnTheScreen();
            expect(screen.queryByText('10:00 AM → 12:00 PM')).not.toBeOnTheScreen();

            // When the traveler asks for every flight
            fireEvent.press(screen.getByText('Show all 6 flights'));

            // Then every flight shows, and the button can hide them again
            expect(screen.getByText('11:00 AM → 1:00 PM')).toBeOnTheScreen();
            expect(screen.getByText('Show fewer flights')).toBeOnTheScreen();
        });
    });
});
