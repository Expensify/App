import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** One flight of an itinerary. Times are the airport's local time as an ISO 8601 date and time. */
type FlightBookingCardFlight = {
    /** The airline's two-character code, which `flightNumber` already starts with */
    airline: string;

    /** The airline's full name, sent only when the travel provider has it */
    airlineName?: string;

    /** Starts with the airline's code, such as AS101 */
    flightNumber: string;

    /** The airline that flies a codeshare, when it isn't the marketing airline */
    operatedBy?: string;

    /** IATA airport code */
    origin: string;

    /** IATA airport code */
    destination: string;
    departureTime: string;
    arrivalTime: string;
};

/** The baggage and change rules shared by a search fare and a checkout leg */
type FlightBookingCardFareRules = {
    fareName: string;
    cabin: string;

    /** The airline's refund rule, empty when unknown */
    refund: string;

    /** The airline's change rule, empty when unknown */
    change: string;

    /** One description per included carry-on bag */
    carryOn: string[];

    /** One description per included checked bag */
    checkedBags: string[];
};

/** A fare offered on an itinerary of a search */
type FlightBookingCardFare = FlightBookingCardFareRules & {
    /** In cents */
    total: number;
    currency: string;
    policyViolations: string[];

    /** Whether this is the fare Concierge's message lists for the itinerary */
    isListed?: boolean;
};

/** A flight Concierge offers in its list, with every fare it can be booked at */
type FlightBookingCardItinerary = {
    /** The number this flight has in Concierge's list, which a reply names to pick it */
    option: number;
    flights: FlightBookingCardFlight[];
    stops: number;

    /** ISO 8601 duration. Only sent for a single flight, since the travel provider gives no total for a connection. */
    duration?: string;
    fares: FlightBookingCardFare[];
};

/** The outbound flight the traveler already picked, shown on the return leg's results */
type FlightBookingCardPick = {
    flights: FlightBookingCardFlight[];
    fareName: string;

    /** In cents */
    total: number;
    currency: string;
};

/** The flights Concierge found for one leg of a trip */
type FlightBookingCardResults = {
    version: typeof CONST.FLIGHT_BOOKING_CARD.VERSION;
    type: typeof CONST.FLIGHT_BOOKING_CARD.TYPE.RESULTS;

    /** Zero-based index of the leg these results are for */
    legIndex: number;
    legCount: number;
    outboundPick?: FlightBookingCardPick;
    itineraries: FlightBookingCardItinerary[];
};

/** One leg of the trip being checked out, at the fare the traveler picked */
type FlightBookingCardLeg = FlightBookingCardFareRules & {
    flights: FlightBookingCardFlight[];
    stops: number;

    /** ISO 8601 duration. Only sent for a single flight, since the travel provider gives no total for a connection. */
    duration?: string;
};

/** The card the trip is paid with. Only its last four digits are sent. */
type FlightBookingCardPaymentCard = {
    /** The card's display name, such as Expensify Card. Not the cardholder's name. Missing when the travel provider has none. */
    name?: string;

    /** The card's network, such as Visa */
    network: string;
    lastFour: string;
    isCompanyCard: boolean;
};

/** A fee added to the fare, such as the trip fee */
type FlightBookingCardFee = {
    /** The fee's name as the travel tool sends it, such as tripFee. It is free text, not a fixed list. */
    type: string;

    /** In cents */
    amount: number;
};

/** What the trip costs, as the airline priced it at checkout */
type FlightBookingCardCheckoutPrice = {
    /** In cents */
    fare?: number;

    /** In cents */
    taxes?: number;
    fees: FlightBookingCardFee[];

    /** In cents, the amount the traveler agrees to by replying yes */
    total: number;
    currency: string;
};

/** Sent only on the summary that ends with Concierge's request to reply yes to book */
type FlightBookingCardCheckout = {
    version: typeof CONST.FLIGHT_BOOKING_CARD.VERSION;
    type: typeof CONST.FLIGHT_BOOKING_CARD.TYPE.CHECKOUT;
    legs: FlightBookingCardLeg[];
    policyViolations: string[];
    /** Missing when the traveler changed their name after this checkout */
    travelerName?: string;
    card: FlightBookingCardPaymentCard;
    price: FlightBookingCardCheckoutPrice;

    /** In cents, the total before the airline repriced the trip. Only set when the price changed. */
    previousTotal?: number;
};

/** What happened after the traveler replied yes to book */
type FlightBookingCardOutcome = {
    version: typeof CONST.FLIGHT_BOOKING_CARD.VERSION;
    type: typeof CONST.FLIGHT_BOOKING_CARD.TYPE.OUTCOME;
    status: ValueOf<typeof CONST.FLIGHT_BOOKING_CARD.STATUS>;

    /** The airline's record locator */
    confirmationNumber?: string;
    tripName?: string;
    price: {
        fees: FlightBookingCardFee[];

        /** In cents */
        total: number;
        currency: string;
    };
};

/** Flight data Concierge attaches to a flight booking reply so App can show it as a card */
type FlightBookingCard = FlightBookingCardResults | FlightBookingCardCheckout | FlightBookingCardOutcome;

export default FlightBookingCard;
export type {
    FlightBookingCardCheckout,
    FlightBookingCardFareRules,
    FlightBookingCardFare,
    FlightBookingCardFee,
    FlightBookingCardFlight,
    FlightBookingCardItinerary,
    FlightBookingCardLeg,
    FlightBookingCardOutcome,
    FlightBookingCardPick,
    FlightBookingCardResults,
};
