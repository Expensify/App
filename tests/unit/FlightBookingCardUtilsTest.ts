import {
    doLegsShareRules,
    getAirportChanges,
    getBagsDescription,
    getDurationInSeconds,
    getFlightBookingCard,
    getFlightDescription,
    getFlightLegName,
    getFlightName,
    getFlightTimeRange,
    getFlightTimes,
    getOperatingAirlines,
    parseFlightBookingCard,
    parseLocalDateTime,
} from '@libs/FlightBookingCardUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {ReportAction} from '@src/types/onyx';

import flightBookingCardSamples from '../data/FlightBookingCardSamples';
import {translateLocal} from '../utils/TestHelper';

function buildFlight(overrides: Record<string, unknown> = {}) {
    return {
        airline: 'DL',
        flightNumber: 'DL2721',
        origin: 'SFO',
        destination: 'SEA',
        departureTime: '2027-01-14T08:30:00',
        arrivalTime: '2027-01-14T10:41:00',
        ...overrides,
    };
}

function buildFare(overrides: Record<string, unknown> = {}) {
    return {
        fareName: 'Main Cabin',
        cabin: 'ECONOMY',
        total: 37200,
        currency: 'USD',
        refund: 'Credit refund',
        change: 'Free changes',
        carryOn: ['1 carry-on bag'],
        checkedBags: [],
        policyViolations: [],
        isListed: true,
        ...overrides,
    };
}

function buildResults(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        version: 1,
        type: 'results',
        legIndex: 0,
        legCount: 2,
        itineraries: [
            {option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H11M', fares: [buildFare()]},
            {
                option: 2,
                flights: [buildFlight({airline: 'UA', flightNumber: 'UA2192'}), buildFlight({airline: 'UA', flightNumber: 'UA18', origin: 'SEA', destination: 'PDX'})],
                stops: 1,
                duration: 'PT4H',
                fares: [buildFare()],
            },
        ],
        ...overrides,
    };
}

function buildCheckout(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        version: 1,
        type: 'checkout',
        legs: [
            {
                flights: [buildFlight()],
                stops: 0,
                duration: 'PT2H11M',
                fareName: 'Main Cabin',
                cabin: 'ECONOMY',
                refund: '',
                change: 'Free changes',
                carryOn: [],
                checkedBags: ['1 checked bag'],
            },
        ],
        policyViolations: [],
        travelerName: 'Test Tester',
        card: {name: 'Expensify Card', network: 'Visa', lastFour: '1234', isCompanyCard: true},
        price: {fare: 40000, taxes: 5200, fees: [{type: 'tripFee', amount: 1500}], total: 46700, currency: 'USD'},
        ...overrides,
    };
}

function buildOutcome(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        version: 1,
        type: 'outcome',
        status: 'confirmed',
        confirmationNumber: 'ABC123',
        price: {fees: [], total: 46700, currency: 'USD'},
        ...overrides,
    };
}

function buildConciergeComment(flightBooking: unknown, actorAccountID: number = CONST.ACCOUNT_ID.CONCIERGE): ReportAction {
    return {
        reportActionID: '1',
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID,
        created: '2027-01-01 10:00:00.000',
        message: [{type: 'COMMENT', html: 'Here are the best flights.', text: 'Here are the best flights.'}],
        originalMessage: {html: 'Here are the best flights.', whisperedTo: [], flightBooking},
    };
}

describe('FlightBookingCardUtils', () => {
    describe('parseFlightBookingCard', () => {
        it('reads every card type Concierge sends', () => {
            // Given well-formed results, checkout and outcome data
            const results = buildResults({outboundPick: {flights: [buildFlight()], fareName: 'Main Cabin', total: 37200, currency: 'USD'}});
            const checkout = buildCheckout({previousTotal: 45200});
            const outcome = buildOutcome({tripName: 'Seattle trip'});

            // When each is parsed
            // Then each comes back unchanged, since every field it holds is one the card reads
            expect(parseFlightBookingCard(results)).toEqual(results);
            expect(parseFlightBookingCard(checkout)).toEqual(checkout);
            expect(parseFlightBookingCard(outcome)).toEqual(outcome);
        });

        it('returns a copy, so later changes to the server data cannot reach a card', () => {
            // Given parsed results
            const itinerary = {option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare()]};
            const card = parseFlightBookingCard(buildResults({itineraries: [itinerary]}));

            // When the original data changes
            itinerary.option = 7;

            // Then the card keeps the values it was checked with
            expect(card?.type === 'results' && card.itineraries.at(0)?.option).toBe(1);
        });

        it.each([
            ['nothing', undefined],
            ['null', null],
            ['an array', [buildResults()]],
            ['a string', 'results'],
            ['no version', buildResults({version: undefined})],
            ['a future version', buildResults({version: 2})],
            ['the version as text', buildResults({version: '1'})],
            ['an unknown type', buildResults({type: 'seatMap'})],
        ])('rejects %s', (_, value) => {
            // Given data that isn't a version 1 card
            // When it is parsed
            // Then there is no card, so the message shows as it does today
            expect(parseFlightBookingCard(value)).toBeUndefined();
        });

        it.each([
            ['a top-level key the card does not know', buildResults({searchID: 'abc'})],
            ['an unknown key on a flight', buildResults({itineraries: [{option: 1, flights: [buildFlight({fareID: 'x'})], stops: 0, duration: 'PT2H', fares: [buildFare()]}]})],
            ['a booking reference on the payment card', buildCheckout({card: {name: 'Card', network: 'Visa', lastFour: '1234', isCompanyCard: false, bookingRef: 'ref'}})],
            ['a date of birth on the checkout', buildCheckout({dateOfBirth: '1990-01-01'})],
        ])('rejects %s', (_, value) => {
            // Given data with a field the contract leaves out, which may be one that must never reach the client
            // When it is parsed
            // Then the whole card is dropped rather than the field silently ignored
            expect(parseFlightBookingCard(value)).toBeUndefined();
        });

        it.each([
            ['negative cents', buildResults({itineraries: [{option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare({total: -1})]}]})],
            ['fractional cents', buildResults({itineraries: [{option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare({total: 12.5})]}]})],
            ['a lowercase currency', buildCheckout({price: {fees: [], total: 100, currency: 'usd'}})],
            [
                'an airport that is not a code',
                buildResults({itineraries: [{option: 1, flights: [buildFlight({origin: 'San Francisco'})], stops: 0, duration: 'PT2H', fares: [buildFare()]}]}),
            ],
            [
                'a date that does not exist',
                buildResults({itineraries: [{option: 1, flights: [buildFlight({departureTime: '2027-02-30T08:30:00'})], stops: 0, duration: 'PT2H', fares: [buildFare()]}]}),
            ],
            ['an empty duration', buildResults({itineraries: [{option: 1, flights: [buildFlight()], stops: 0, duration: 'PT', fares: [buildFare()]}]})],
            ['a leg index past the last leg', buildResults({legIndex: 2})],
            [
                'two flights with the same number',
                buildResults({
                    itineraries: [
                        {option: 3, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare()]},
                        {option: 3, flights: [buildFlight({airline: 'UA', flightNumber: 'UA2192'})], stops: 0, duration: 'PT2H', fares: [buildFare()]},
                    ],
                }),
            ],
            ['an itinerary without fares', buildResults({itineraries: [{option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: []}]})],
            ['a listed flag that is not a boolean', buildResults({itineraries: [{option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare({isListed: 'yes'})]}]})],
            [
                'a fare name that is too long',
                buildResults({itineraries: [{option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare({fareName: 'x'.repeat(301)})]}]}),
            ],
            ['a blank traveler name', buildCheckout({travelerName: '   '})],
            [
                'an airline name in place of its code',
                buildResults({itineraries: [{option: 1, flights: [buildFlight({airline: 'Delta'})], stops: 0, duration: 'PT2H', fares: [buildFare()]}]}),
            ],
            ['a card number longer than the last four digits', buildCheckout({card: {name: 'Card', network: 'Visa', lastFour: '41111234', isCompanyCard: false}})],
            ['a booking status the card does not show', buildOutcome({status: 'failed'})],
        ])('rejects %s', (_, value) => {
            // Given data with one malformed value
            // When it is parsed
            // Then there is no card
            expect(parseFlightBookingCard(value)).toBeUndefined();
        });

        it('rejects more flights than a card lists', () => {
            // Given results with one more itinerary than the cap
            const itinerary = (option: number) => ({option, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare()]});
            const atCap = buildResults({itineraries: Array.from({length: 30}, (_, index) => itinerary(index + 1))});
            const overCap = buildResults({itineraries: Array.from({length: 31}, (_, index) => itinerary(index + 1))});

            // When both are parsed
            // Then only the one within the cap is a card
            expect(parseFlightBookingCard(atCap)).toBeDefined();
            expect(parseFlightBookingCard(overCap)).toBeUndefined();
        });

        it('accepts a checkout without the traveler name', () => {
            // Given a checkout whose traveler changed their name afterwards, so Auth leaves the name out
            const checkout = buildCheckout();
            delete checkout.travelerName;

            // When it is parsed
            // Then it is still a card
            expect(parseFlightBookingCard(checkout)).toEqual(checkout);
        });

        it('accepts a payment card without a name', () => {
            // Given a checkout whose card has no nickname at the travel provider
            const checkout = buildCheckout({card: {network: 'MasterCard', lastFour: '4444', isCompanyCard: false}});

            // When it is parsed
            // Then it is still a card, since the network and last four are enough to name the card
            expect(parseFlightBookingCard(checkout)).toEqual(checkout);
        });

        it('accepts a zero total and empty rule text', () => {
            // Given a fare with a zero total and rules the airline did not state
            const results = buildResults({itineraries: [{option: 1, flights: [buildFlight()], stops: 0, duration: 'PT2H', fares: [buildFare({total: 0, refund: '', change: ''})]}]});

            // When it is parsed
            // Then it is still a card, since both values are valid
            expect(parseFlightBookingCard(results)).toBeDefined();
        });
    });

    describe('Auth sample cards', () => {
        it.each(Object.entries(flightBookingCardSamples))('accepts the %s card Auth sends', (_, sample) => {
            // Given a card exactly as Auth's own tests build it
            // When it is parsed
            // Then every field is accepted and kept, so real cards always show
            expect(parseFlightBookingCard(sample)).toEqual(sample);
        });
    });

    describe('getFlightBookingCard', () => {
        it('shows a card for Concierge when the beta is on', () => {
            // Given a Concierge comment with valid flight data
            const action = buildConciergeComment(buildOutcome());

            // When the traveler is in the beta
            // Then the comment shows the card
            expect(getFlightBookingCard(action, true)).toEqual(buildOutcome());
        });

        it('shows nothing when the beta is off', () => {
            // Given a Concierge comment with valid flight data
            const action = buildConciergeComment(buildOutcome());

            // When the traveler is not in the beta
            // Then the comment shows its text as it does today
            expect(getFlightBookingCard(action, false)).toBeUndefined();
        });

        it('shows nothing for a comment from anyone but Concierge', () => {
            // Given a comment from another account carrying flight data
            const action = buildConciergeComment(buildOutcome(), 12345);

            // When the traveler is in the beta
            // Then no card is shown, since only Concierge's own replies can carry one
            expect(getFlightBookingCard(action, true)).toBeUndefined();
        });

        it('shows nothing for a Concierge comment without flight data', () => {
            // Given an ordinary Concierge comment
            const action = buildConciergeComment(undefined);

            // When the traveler is in the beta
            // Then the comment shows its text as it does today
            expect(getFlightBookingCard(action, true)).toBeUndefined();
        });

        it('shows nothing for an action that is not a comment', () => {
            // Given another kind of report action with flight data in its original message
            const action = {...buildConciergeComment(buildOutcome()), actionName: CONST.REPORT.ACTIONS.TYPE.CREATED} as ReportAction;

            // When the traveler is in the beta
            // Then no card is shown
            expect(getFlightBookingCard(action, true)).toBeUndefined();
        });
    });

    describe('getFlightLegName', () => {
        beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

        it('names the legs of a round trip, counts longer trips, and leaves a one-way trip unnamed', () => {
            // Given trips of one, two and three legs
            // When each leg is named
            // Then a round trip reads outbound and return, a longer trip counts its legs, and a single leg has no name
            expect(getFlightLegName(0, 2, translateLocal)).toBe('Outbound');
            expect(getFlightLegName(1, 2, translateLocal)).toBe('Return');
            expect(getFlightLegName(2, 3, translateLocal)).toBe('Flight 3 of 3');
            expect(getFlightLegName(0, 1, translateLocal)).toBeUndefined();
        });
    });

    describe('parseLocalDateTime', () => {
        it('keeps the airport time whatever the offset', () => {
            // Given the same departure written with and without an offset
            // When each is read
            const plain = parseLocalDateTime('2027-01-14T08:30:00');
            const withOffset = parseLocalDateTime('2027-01-14T08:30:00-08:00');

            // Then both are 8:30 on January 14, the time printed on the ticket
            expect(plain).toEqual({wallClock: '2027-01-14T08:30:00', dayNumber: plain?.dayNumber});
            expect(withOffset).toEqual(plain);
        });

        it('accepts a time inside a daylight saving gap, since no device timezone applies to it', () => {
            // Given 2:30 AM on the night US clocks skip from 2 AM to 3 AM, which is a real departure time in Arizona or Hawaii
            // When it is read
            // Then it is kept as written rather than shifted or rejected
            expect(parseLocalDateTime('2027-03-14T02:30:00')?.wallClock).toBe('2027-03-14T02:30:00');
        });

        it('rejects a date that does not exist', () => {
            // Given February 30th
            // When it is read
            // Then there is no date
            expect(parseLocalDateTime('2027-02-30T08:30:00')).toBeUndefined();
        });
    });

    describe('flight display', () => {
        beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

        it('names a flight by its number, which already starts with the airline code, and adds the airline name when there is one', () => {
            // Given the same flight with and without the airline's full name
            const withoutName = [buildFlight()];
            const withName = [buildFlight({airlineName: 'Delta'})];

            // When each is named
            // Then the code is never printed twice
            expect(getFlightName(withoutName)).toBe('DL2721');
            expect(getFlightName(withName)).toBe('Delta DL2721');
        });

        it('marks an arrival on a later day', () => {
            // Given an overnight flight from Seattle that lands in London the next afternoon
            const overnight = [buildFlight({flightNumber: 'DL20', origin: 'SEA', destination: 'LHR', departureTime: '2027-01-14T21:30:00', arrivalTime: '2027-01-15T15:05:00'})];

            // When its times are written
            const times = getFlightTimes(overnight, undefined);
            const range = getFlightTimeRange(times, translateLocal);

            // Then the arrival shows it is a day later, kept on one line with its time, and the spoken label says so in words
            expect(times.arrivalDayOffset).toBe(1);
            expect(range.text).toBe('9:30 PM → 3:05\u00A0PM\u00A0+1');
            expect(range.accessibilityLabel).toBe('9:30 PM → 3:05 PM, Arrives 1 day later');
        });

        it('leaves a same-day arrival unmarked', () => {
            // Given a flight that lands the day it leaves
            const range = getFlightTimeRange(getFlightTimes([buildFlight()], undefined), translateLocal);

            // Then its times have no day marker
            expect(range.text).toBe('8:30 AM → 10:41 AM');
        });

        it('names where a connection stops, and every airline that operates a flight', () => {
            // Given a connection through Phoenix whose second flight another airline flies
            const flights = [
                buildFlight({airline: 'AA', flightNumber: 'AA100', destination: 'PHX'}),
                buildFlight({airline: 'AA', flightNumber: 'AA200', origin: 'PHX', operatedBy: 'Mesa Airlines'}),
            ];

            // When it is described
            // Then the stop is named, and the operating airline is listed
            expect(getFlightDescription(flights, 'PT5H', 1, translateLocal)).toBe('AA100 + AA200 • 5h 0m • 1 stop in PHX');
            expect(getOperatingAirlines(flights)).toEqual(['Mesa Airlines']);
        });

        it('leaves the duration out of a connection that has none', () => {
            // Given a connection through Phoenix, which Auth sends without a total duration
            const flights = [buildFlight({airline: 'AA', flightNumber: 'AA100', destination: 'PHX'}), buildFlight({airline: 'AA', flightNumber: 'AA200', origin: 'PHX'})];
            const results = buildResults({itineraries: [{option: 1, flights, stops: 1, fares: [buildFare()]}]});

            // When it is parsed and described
            // Then it is still a card, and its description has no duration and no empty separator
            expect(parseFlightBookingCard(results)).toEqual(results);
            expect(getFlightDescription(flights, undefined, 1, translateLocal)).toBe('AA100 + AA200 • 1 stop in PHX');
        });

        it('finds a connection that changes airports', () => {
            // Given a connection that lands at Santa Ana and leaves from Los Angeles
            const flights = [buildFlight({destination: 'SNA'}), buildFlight({origin: 'LAX'})];

            // When its connections are checked
            // Then the change of airport is found
            expect(getAirportChanges(flights)).toEqual([{arrival: 'SNA', departure: 'LAX'}]);
            expect(getAirportChanges([buildFlight({destination: 'PHX'}), buildFlight({origin: 'PHX'})])).toEqual([]);
        });

        it('says nothing about bags the travel provider did not list', () => {
            // Given a fare with bags and a checkout leg whose bag lists are empty because the provider sent none
            const withBags = {fareName: 'Main', cabin: 'ECONOMY', refund: '', change: '', carryOn: ['1 carry-on bag'], checkedBags: ['1 checked bag']};
            const unknownBags = {...withBags, carryOn: [], checkedBags: []};

            // When their bags are described
            // Then only the listed bags show, and an empty list never claims that no bag is included
            expect(getBagsDescription(withBags)).toBe('1 carry-on bag • 1 checked bag');
            expect(getBagsDescription(unknownBags)).toBe('');
        });

        it('only states bag and change rules once when every leg has the same ones', () => {
            // Given legs with the same rules, and legs where only one includes a checked bag
            const leg = (checkedBags: string[]) => ({
                flights: [buildFlight()],
                stops: 0,
                duration: 'PT2H',
                fareName: 'Main',
                cabin: 'ECONOMY',
                refund: '',
                change: '',
                carryOn: [],
                checkedBags,
            });

            // Then only the matching legs share their rules
            expect(doLegsShareRules([leg(['1 checked bag']), leg(['1 checked bag'])])).toBe(true);
            expect(doLegsShareRules([leg(['1 checked bag']), leg([])])).toBe(false);
        });
    });

    describe('getDurationInSeconds', () => {
        it.each([
            ['PT2H11M', 7860],
            ['PT45M', 2700],
            ['P1DT2H', 93600],
            ['PT0S', 0],
        ])('reads %s', (duration, seconds) => {
            // Given an ISO 8601 duration
            // When it is converted
            // Then it is the right number of seconds
            expect(getDurationInSeconds(duration)).toBe(seconds);
        });

        it.each(['', 'P', 'PT', '2h 11m', 'PT2.5H', 'PT-1H'])('rejects %p', (duration) => {
            // Given text that is not a whole ISO 8601 duration
            // When it is converted
            // Then there is no duration
            expect(getDurationInSeconds(duration)).toBeUndefined();
        });
    });
});
