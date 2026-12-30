/**
 * Reads the flight data Concierge attaches to its flight booking replies. The data comes from the server, so nothing in it
 * is trusted: anything missing, extra, oversized or of the wrong type makes the whole card unreadable, and the reply then
 * shows as the plain message it already is.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';
import type FlightBookingCard from '@src/types/onyx/FlightBookingCard';
import type {
    FlightBookingCardCheckout,
    FlightBookingCardFare,
    FlightBookingCardFareRules,
    FlightBookingCardFee,
    FlightBookingCardFlight,
    FlightBookingCardItinerary,
    FlightBookingCardLeg,
    FlightBookingCardOutcome,
    FlightBookingCardPick,
    FlightBookingCardResults,
} from '@src/types/onyx/FlightBookingCard';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxEntry} from 'react-native-onyx';

import DateUtils from './DateUtils';
import {getOriginalMessage, isAddCommentAction} from './ReportActionsUtils';

type UnknownObject = Record<string, unknown>;

/** The longest text a card shows. Airline rules and policy messages are a sentence or two. */
const MAX_TEXT_LENGTH = 300;

/** Upper bounds that keep a malformed or oversized card from rendering huge lists */
const MAX_ITINERARIES = 30;
const MAX_FLIGHTS_PER_ITINERARY = 6;
const MAX_FARES_PER_ITINERARY = 10;
const MAX_LEGS = 6;
const MAX_LIST_ITEMS = 10;
const MAX_STOPS = 5;
const MAX_OPTION = 999;

/** A local date and time as the flight tools send it, with an optional UTC offset that the card ignores */
const LOCAL_DATE_TIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/;

/** An ISO 8601 duration of days, hours, minutes and seconds, such as PT2H11M */
const DURATION_REGEX = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/;

const NON_BREAKING_SPACE = '\u00A0';

const AIRPORT_CODE_REGEX = /^[A-Z]{3}$/;
const AIRLINE_CODE_REGEX = /^[A-Z0-9]{2}$/;
const CURRENCY_CODE_REGEX = /^[A-Z]{3}$/;
const LAST_FOUR_REGEX = /^\d{4}$/;

const FLIGHT_KEYS = ['airline', 'airlineName', 'flightNumber', 'operatedBy', 'origin', 'destination', 'departureTime', 'arrivalTime'] as const;
const FARE_RULE_KEYS = ['fareName', 'cabin', 'refund', 'change', 'carryOn', 'checkedBags'] as const;
const FARE_KEYS = [...FARE_RULE_KEYS, 'total', 'currency', 'policyViolations', 'isListed'] as const;
const ITINERARY_KEYS = ['option', 'flights', 'stops', 'duration', 'fares'] as const;
const PICK_KEYS = ['flights', 'fareName', 'total', 'currency'] as const;
const RESULTS_KEYS = ['version', 'type', 'legIndex', 'legCount', 'outboundPick', 'itineraries'] as const;
const LEG_KEYS = [...FARE_RULE_KEYS, 'flights', 'stops', 'duration'] as const;
const PAYMENT_CARD_KEYS = ['name', 'network', 'lastFour', 'isCompanyCard'] as const;
const FEE_KEYS = ['type', 'amount'] as const;
const CHECKOUT_PRICE_KEYS = ['fare', 'taxes', 'fees', 'total', 'currency'] as const;
const CHECKOUT_KEYS = ['version', 'type', 'legs', 'policyViolations', 'travelerName', 'card', 'price', 'previousTotal'] as const;
const OUTCOME_PRICE_KEYS = ['fees', 'total', 'currency'] as const;
const OUTCOME_KEYS = ['version', 'type', 'status', 'confirmationNumber', 'tripName', 'price'] as const;

const OUTCOME_STATUSES = new Set<string>(Object.values(CONST.FLIGHT_BOOKING_CARD.STATUS));

function isUnknownObject(value: unknown): value is UnknownObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** An unknown key could be data the card was never meant to carry, so it makes the object unreadable rather than being ignored. */
function hasOnlyKeys(value: UnknownObject, allowedKeys: readonly string[]): boolean {
    return Object.keys(value).every((key) => allowedKeys.includes(key));
}

function isText(value: unknown, canBeEmpty = false): value is string {
    return typeof value === 'string' && value.length <= MAX_TEXT_LENGTH && (canBeEmpty || value.trim().length > 0);
}

function isOptionalText(value: unknown): value is string | undefined {
    return value === undefined || isText(value);
}

function isCents(value: unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isWholeNumberInRange(value: unknown, min: number, max: number): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isCurrencyCode(value: unknown): value is string {
    return typeof value === 'string' && CURRENCY_CODE_REGEX.test(value);
}

function isLocalDateTime(value: unknown): value is string {
    return typeof value === 'string' && LOCAL_DATE_TIME_REGEX.test(value) && !!parseLocalDateTime(value);
}

function isDuration(value: unknown): value is string {
    return typeof value === 'string' && getDurationInSeconds(value) !== undefined;
}

/** Reads every item of a bounded array, or nothing at all when any item is unreadable */
function parseList<T>(value: unknown, minLength: number, maxLength: number, parseItem: (item: unknown) => T | undefined): T[] | undefined {
    if (!Array.isArray(value) || value.length < minLength || value.length > maxLength) {
        return undefined;
    }
    const items: T[] = [];
    for (const item of value) {
        const parsedItem = parseItem(item);
        if (parsedItem === undefined) {
            return undefined;
        }
        items.push(parsedItem);
    }
    return items;
}

function parseText(value: unknown): string | undefined {
    return isText(value) ? value : undefined;
}

function parseTextList(value: unknown): string[] | undefined {
    return parseList(value, 0, MAX_LIST_ITEMS, parseText);
}

function parseFlight(value: unknown): FlightBookingCardFlight | undefined {
    if (!isUnknownObject(value) || !hasOnlyKeys(value, FLIGHT_KEYS)) {
        return undefined;
    }
    const {airline, airlineName, flightNumber, operatedBy, origin, destination, departureTime, arrivalTime} = value;
    if (
        typeof airline !== 'string' ||
        !AIRLINE_CODE_REGEX.test(airline) ||
        !isOptionalText(airlineName) ||
        !isText(flightNumber) ||
        !isOptionalText(operatedBy) ||
        typeof origin !== 'string' ||
        !AIRPORT_CODE_REGEX.test(origin) ||
        typeof destination !== 'string' ||
        !AIRPORT_CODE_REGEX.test(destination) ||
        !isLocalDateTime(departureTime) ||
        !isLocalDateTime(arrivalTime)
    ) {
        return undefined;
    }
    return {
        airline,
        ...(airlineName === undefined ? {} : {airlineName}),
        flightNumber,
        ...(operatedBy === undefined ? {} : {operatedBy}),
        origin,
        destination,
        departureTime,
        arrivalTime,
    };
}

function parseFlights(value: unknown): FlightBookingCardFlight[] | undefined {
    return parseList(value, 1, MAX_FLIGHTS_PER_ITINERARY, parseFlight);
}

/** Reads the rules a search fare and a checkout leg share */
function parseFareRules(value: UnknownObject) {
    const {fareName, cabin, refund, change, carryOn, checkedBags} = value;
    const carryOnBags = parseTextList(carryOn);
    const checkedBagList = parseTextList(checkedBags);
    if (!isText(fareName) || !isText(cabin) || !isText(refund, true) || !isText(change, true) || !carryOnBags || !checkedBagList) {
        return undefined;
    }
    return {fareName, cabin, refund, change, carryOn: carryOnBags, checkedBags: checkedBagList};
}

function parseFare(value: unknown): FlightBookingCardFare | undefined {
    if (!isUnknownObject(value) || !hasOnlyKeys(value, FARE_KEYS)) {
        return undefined;
    }
    const rules = parseFareRules(value);
    const {total, currency, policyViolations, isListed} = value;
    const violations = parseTextList(policyViolations);
    if (!rules || !isCents(total) || !isCurrencyCode(currency) || !violations || (isListed !== undefined && typeof isListed !== 'boolean')) {
        return undefined;
    }
    return {...rules, total, currency, policyViolations: violations, ...(isListed === undefined ? {} : {isListed})};
}

function parseItinerary(value: unknown): FlightBookingCardItinerary | undefined {
    if (!isUnknownObject(value) || !hasOnlyKeys(value, ITINERARY_KEYS)) {
        return undefined;
    }
    const {option, stops, duration} = value;
    const flights = parseFlights(value.flights);
    const fares = parseList(value.fares, 1, MAX_FARES_PER_ITINERARY, parseFare);
    if (!isWholeNumberInRange(option, 1, MAX_OPTION) || !flights || !isWholeNumberInRange(stops, 0, MAX_STOPS) || (duration !== undefined && !isDuration(duration)) || !fares) {
        return undefined;
    }
    return {option, flights, stops, ...(duration === undefined ? {} : {duration}), fares};
}

function parsePick(value: unknown): FlightBookingCardPick | undefined {
    if (!isUnknownObject(value) || !hasOnlyKeys(value, PICK_KEYS)) {
        return undefined;
    }
    const {fareName, total, currency} = value;
    const flights = parseFlights(value.flights);
    if (!flights || !isText(fareName) || !isCents(total) || !isCurrencyCode(currency)) {
        return undefined;
    }
    return {flights, fareName, total, currency};
}

function parseResults(value: UnknownObject): FlightBookingCardResults | undefined {
    if (!hasOnlyKeys(value, RESULTS_KEYS)) {
        return undefined;
    }
    const {legIndex, legCount, outboundPick} = value;
    const itineraries = parseList(value.itineraries, 1, MAX_ITINERARIES, parseItinerary);
    const pick = outboundPick === undefined ? undefined : parsePick(outboundPick);
    if (
        !isWholeNumberInRange(legCount, 1, MAX_LEGS) ||
        !isWholeNumberInRange(legIndex, 0, legCount - 1) ||
        !itineraries ||
        (outboundPick !== undefined && !pick) ||
        // Every number in Concierge's list names exactly one flight, so a repeated number would make a reply ambiguous
        new Set(itineraries.map((itinerary) => itinerary.option)).size !== itineraries.length
    ) {
        return undefined;
    }
    return {
        version: CONST.FLIGHT_BOOKING_CARD.VERSION,
        type: CONST.FLIGHT_BOOKING_CARD.TYPE.RESULTS,
        legIndex,
        legCount,
        ...(pick ? {outboundPick: pick} : {}),
        itineraries,
    };
}

function parseLeg(value: unknown): FlightBookingCardLeg | undefined {
    if (!isUnknownObject(value) || !hasOnlyKeys(value, LEG_KEYS)) {
        return undefined;
    }
    const rules = parseFareRules(value);
    const {stops, duration} = value;
    const flights = parseFlights(value.flights);
    if (!rules || !flights || !isWholeNumberInRange(stops, 0, MAX_STOPS) || (duration !== undefined && !isDuration(duration))) {
        return undefined;
    }
    return {...rules, flights, stops, ...(duration === undefined ? {} : {duration})};
}

function parseFee(value: unknown): FlightBookingCardFee | undefined {
    if (!isUnknownObject(value) || !hasOnlyKeys(value, FEE_KEYS) || !isText(value.type) || !isCents(value.amount)) {
        return undefined;
    }
    return {type: value.type, amount: value.amount};
}

function parseFees(value: unknown): FlightBookingCardFee[] | undefined {
    return parseList(value, 0, MAX_LIST_ITEMS, parseFee);
}

function parseCheckout(value: UnknownObject): FlightBookingCardCheckout | undefined {
    if (!hasOnlyKeys(value, CHECKOUT_KEYS)) {
        return undefined;
    }
    const {travelerName, card, price, previousTotal} = value;
    const legs = parseList(value.legs, 1, MAX_LEGS, parseLeg);
    const policyViolations = parseTextList(value.policyViolations);
    if (!legs || !policyViolations || !isOptionalText(travelerName) || (previousTotal !== undefined && !isCents(previousTotal))) {
        return undefined;
    }
    if (
        !isUnknownObject(card) ||
        !hasOnlyKeys(card, PAYMENT_CARD_KEYS) ||
        !isOptionalText(card.name) ||
        !isText(card.network) ||
        typeof card.lastFour !== 'string' ||
        !LAST_FOUR_REGEX.test(card.lastFour) ||
        typeof card.isCompanyCard !== 'boolean'
    ) {
        return undefined;
    }
    if (!isUnknownObject(price) || !hasOnlyKeys(price, CHECKOUT_PRICE_KEYS)) {
        return undefined;
    }
    const fees = parseFees(price.fees);
    if ((price.fare !== undefined && !isCents(price.fare)) || (price.taxes !== undefined && !isCents(price.taxes)) || !fees || !isCents(price.total) || !isCurrencyCode(price.currency)) {
        return undefined;
    }
    return {
        version: CONST.FLIGHT_BOOKING_CARD.VERSION,
        type: CONST.FLIGHT_BOOKING_CARD.TYPE.CHECKOUT,
        legs,
        policyViolations,
        ...(travelerName === undefined ? {} : {travelerName}),
        card: {...(card.name === undefined ? {} : {name: card.name}), network: card.network, lastFour: card.lastFour, isCompanyCard: card.isCompanyCard},
        price: {
            ...(price.fare === undefined ? {} : {fare: price.fare}),
            ...(price.taxes === undefined ? {} : {taxes: price.taxes}),
            fees,
            total: price.total,
            currency: price.currency,
        },
        ...(previousTotal === undefined ? {} : {previousTotal}),
    };
}

function isOutcomeStatus(value: unknown): value is FlightBookingCardOutcome['status'] {
    return typeof value === 'string' && OUTCOME_STATUSES.has(value);
}

function parseOutcome(value: UnknownObject): FlightBookingCardOutcome | undefined {
    if (!hasOnlyKeys(value, OUTCOME_KEYS)) {
        return undefined;
    }
    const {status, confirmationNumber, tripName, price} = value;
    if (!isOutcomeStatus(status) || !isOptionalText(confirmationNumber) || !isOptionalText(tripName) || !isUnknownObject(price) || !hasOnlyKeys(price, OUTCOME_PRICE_KEYS)) {
        return undefined;
    }
    const fees = parseFees(price.fees);
    if (!fees || !isCents(price.total) || !isCurrencyCode(price.currency)) {
        return undefined;
    }
    return {
        version: CONST.FLIGHT_BOOKING_CARD.VERSION,
        type: CONST.FLIGHT_BOOKING_CARD.TYPE.OUTCOME,
        status,
        ...(confirmationNumber === undefined ? {} : {confirmationNumber}),
        ...(tripName === undefined ? {} : {tripName}),
        price: {fees, total: price.total, currency: price.currency},
    };
}

/**
 * Checks Concierge's flight data and returns a copy holding only the fields a card reads.
 *
 * @returns the card, or undefined when the data is missing, of another version, or unexpected in any way
 */
function parseFlightBookingCard(value: unknown): FlightBookingCard | undefined {
    if (!isUnknownObject(value) || value.version !== CONST.FLIGHT_BOOKING_CARD.VERSION) {
        return undefined;
    }
    switch (value.type) {
        case CONST.FLIGHT_BOOKING_CARD.TYPE.RESULTS:
            return parseResults(value);
        case CONST.FLIGHT_BOOKING_CARD.TYPE.CHECKOUT:
            return parseCheckout(value);
        case CONST.FLIGHT_BOOKING_CARD.TYPE.OUTCOME:
            return parseOutcome(value);
        default:
            return undefined;
    }
}

/**
 * Returns the unchecked flight data of a comment. Most comments have none, so this is the only flight booking work they cost.
 */
function getFlightBookingCardData(action: OnyxEntry<ReportAction>): unknown {
    if (!isAddCommentAction(action)) {
        return undefined;
    }
    return getOriginalMessage(action)?.flightBooking;
}

/**
 * Returns the card a comment should show in place of its text.
 * Only Concierge's own comments can show a card, and only for travelers in the flight booking beta.
 */
function getFlightBookingCard(action: OnyxEntry<ReportAction>, isFlightBookingBetaEnabled: boolean): FlightBookingCard | undefined {
    if (!isFlightBookingBetaEnabled || action?.actorAccountID !== CONST.ACCOUNT_ID.CONCIERGE) {
        return undefined;
    }
    return parseFlightBookingCard(getFlightBookingCardData(action));
}

/** A flight's local date and time, kept apart from any timezone */
type LocalDateTime = {
    /** The date and time without an offset, such as 2027-01-14T08:30:00, which formatting reads as UTC so no timezone moves it */
    wallClock: string;

    /** Whole days from 1970-01-01 to the date, for counting how many days later a flight lands */
    dayNumber: number;
};

/**
 * Reads a flight's local date and time, as the flight tools send it.
 * A flight's times are the airport's local time, so they are checked and shown in UTC: the traveler's own timezone,
 * and its daylight saving gaps, must never move or reject them.
 */
function parseLocalDateTime(value: string): LocalDateTime | undefined {
    const match = LOCAL_DATE_TIME_REGEX.exec(value);
    if (!match) {
        return undefined;
    }
    const [year, month, day, hours, minutes] = match.slice(1, 6).map(Number);
    const time = Date.UTC(year, month - 1, day, hours, minutes);
    const date = new Date(time);

    // Date rolls invalid parts over, such as February 30th into March, so a date that changed was never a real one
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date.getUTCHours() !== hours || date.getUTCMinutes() !== minutes) {
        return undefined;
    }
    return {
        wallClock: `${match.at(1)}-${match.at(2)}-${match.at(3)}T${match.at(4)}:${match.at(5)}:00`,
        dayNumber: Math.floor(time / (CONST.DATE.SECONDS_PER_DAY * CONST.MILLISECONDS_PER_SECOND)),
    };
}

/** Converts an ISO 8601 duration such as PT2H11M into seconds, or undefined when it isn't one */
function getDurationInSeconds(duration: string): number | undefined {
    const match = DURATION_REGEX.exec(duration);

    // "P" and "PT" match the pattern but name no time at all
    if (!match || duration === 'P' || duration.endsWith('T')) {
        return undefined;
    }
    const [days = 0, hours = 0, minutes = 0, seconds = 0] = match.slice(1).map((part) => (part === undefined ? 0 : Number(part)));
    return days * CONST.DATE.SECONDS_PER_DAY + hours * CONST.DATE.SECONDS_PER_HOUR + minutes * CONST.DATE.SECONDS_PER_MINUTE + seconds;
}

/** Joins the flight numbers of an itinerary, such as "UA2192 + UA18" for a connection. Each number already starts with its airline's code. */
function getFlightNumbers(flights: FlightBookingCardFlight[]): string {
    return flights.map((flight) => flight.flightNumber).join(' + ');
}

/** Names an itinerary by its flight numbers, after the first airline's name when the travel provider sent one, such as "Delta DL2721" */
function getFlightName(flights: FlightBookingCardFlight[]): string {
    const airlineName = flights.at(0)?.airlineName;
    const flightNumbers = getFlightNumbers(flights);
    return airlineName ? `${airlineName} ${flightNumbers}` : flightNumbers;
}

/** The airports an itinerary starts and ends at. Parsed flight lists are never empty. */
function getFlightRoute(flights: FlightBookingCardFlight[]): {origin: string; destination: string} {
    return {origin: flights.at(0)?.origin ?? '', destination: flights.at(-1)?.destination ?? ''};
}

/** Every airline that flies one of the itinerary's flights for another airline, once each */
function getOperatingAirlines(flights: FlightBookingCardFlight[]): string[] {
    return [...new Set(flights.flatMap((flight) => (flight.operatedBy ? [flight.operatedBy] : [])))];
}

/** Each connection where the traveler lands at one airport and leaves from another, such as landing at SNA and leaving from LAX */
function getAirportChanges(flights: FlightBookingCardFlight[]): Array<{arrival: string; departure: string}> {
    const changes: Array<{arrival: string; departure: string}> = [];
    for (const [index, flight] of flights.entries()) {
        const nextFlight = flights.at(index + 1);
        if (nextFlight && nextFlight.origin !== flight.destination) {
            changes.push({arrival: flight.destination, departure: nextFlight.origin});
        }
    }
    return changes;
}

/** Lists the bags a fare or leg includes, or says it includes none */
function getBagsDescription(rules: FlightBookingCardFareRules, translate: LocalizedTranslate): string {
    const bags = [...rules.carryOn, ...rules.checkedBags];
    return bags.length > 0 ? bags.join(` ${CONST.DOT_SEPARATOR} `) : translate('flightBookingCard.noBagsIncluded');
}

/** The airline's change and refund rules, leaving out any it did not state */
function getFareRulesDescription(rules: FlightBookingCardFareRules): string {
    return [rules.change, rules.refund].filter((rule) => !!rule).join(` ${CONST.DOT_SEPARATOR} `);
}

/** Whether every leg has the same bags, change rule and refund rule, so the card can state them once for the whole trip */
function doLegsShareRules(legs: FlightBookingCardLeg[]): boolean {
    const firstLeg = legs.at(0);
    if (!firstLeg) {
        return true;
    }
    const getRules = (leg: FlightBookingCardLeg) => JSON.stringify([leg.carryOn, leg.checkedBags, leg.change, leg.refund]);
    const firstLegRules = getRules(firstLeg);
    return legs.every((leg) => getRules(leg) === firstLegRules);
}

/** Names a leg of a trip: outbound or return on a round trip, else its number. A one-way trip's only leg has no name. */
function getFlightLegName(legIndex: number, legCount: number, translate: LocalizedTranslate): string | undefined {
    if (legCount === CONST.FLIGHT_BOOKING_CARD.ROUND_TRIP_LEG_COUNT) {
        return legIndex === 0 ? translate('flightBookingCard.outbound') : translate('flightBookingCard.return');
    }
    if (legCount > 1) {
        return translate('flightBookingCard.legOfTrip', {legNumber: legIndex + 1, legCount});
    }
    return undefined;
}

/** Says how many stops an itinerary makes and, when they are its connections, where */
function getStopsDescription(flights: FlightBookingCardFlight[], stops: number, translate: LocalizedTranslate): string {
    if (stops === 0) {
        return translate('flightBookingCard.nonstop');
    }

    // A stop the plane makes without the traveler changing flights is in no flight's data, so only connections can be named
    const connectionAirports = flights.slice(0, -1).map((flight) => flight.destination);
    if (connectionAirports.length !== stops) {
        return translate('flightBookingCard.stopCount', {count: stops});
    }
    return translate('flightBookingCard.stopsIn', {count: stops, airports: connectionAirports.join(', ')});
}

/** Describes an itinerary by its flights, how long it takes, and its stops */
function getFlightDescription(flights: FlightBookingCardFlight[], duration: string | undefined, stops: number, translate: LocalizedTranslate): string {
    const durationInSeconds = duration === undefined ? undefined : getDurationInSeconds(duration);

    // A connection has no total duration, so the description skips it rather than show a made-up one
    const formattedDuration = durationInSeconds === undefined ? undefined : DateUtils.getFormattedDuration(translate, durationInSeconds);
    return [getFlightName(flights), formattedDuration, getStopsDescription(flights, stops, translate)].filter((part) => !!part).join(` ${CONST.DOT_SEPARATOR} `);
}

type FlightTimes = {
    /** The departure day */
    date: string;
    departure: string;
    arrival: string;

    /** How many days after the departure day the itinerary lands, 0 when it lands the same day */
    arrivalDayOffset: number;
};

/** The departure day and the departure and arrival times of an itinerary, in each airport's local time */
function getFlightTimes(flights: FlightBookingCardFlight[], dateFnsLocale: DateFnsLocale | undefined): FlightTimes {
    const departure = parseLocalDateTime(flights.at(0)?.departureTime ?? '');
    const arrival = parseLocalDateTime(flights.at(-1)?.arrivalTime ?? '');
    if (!departure || !arrival) {
        return {date: '', departure: '', arrival: '', arrivalDayOffset: 0};
    }
    return {
        date: DateUtils.formatWithUTCTimeZone(departure.wallClock, CONST.FLIGHT_BOOKING_CARD.DATE_FORMAT, dateFnsLocale),
        departure: DateUtils.formatWithUTCTimeZone(departure.wallClock, CONST.DATE.LOCAL_TIME_FORMAT, dateFnsLocale),
        arrival: DateUtils.formatWithUTCTimeZone(arrival.wallClock, CONST.DATE.LOCAL_TIME_FORMAT, dateFnsLocale),
        arrivalDayOffset: arrival.dayNumber - departure.dayNumber,
    };
}

/**
 * Writes an itinerary's times, such as "9:30 PM → 3:05 PM +1" for a flight that lands the next day.
 * The "+1" is easy to miss when read aloud, so the accessibility label says it in words.
 */
function getFlightTimeRange(times: FlightTimes, translate: LocalizedTranslate): {text: string; accessibilityLabel: string} {
    const text = translate('flightBookingCard.times', {departure: times.departure, arrival: times.arrival});
    if (times.arrivalDayOffset <= 0) {
        return {text, accessibilityLabel: text};
    }
    // Non-breaking spaces keep the arrival time and its day marker together, so a narrow card never wraps "+1" onto a line of its own
    const arrivalWithDayOffset = `${times.arrival} ${translate('flightBookingCard.arrivalDayOffset', {count: times.arrivalDayOffset})}`.replaceAll(' ', NON_BREAKING_SPACE);
    return {
        text: translate('flightBookingCard.times', {departure: times.departure, arrival: arrivalWithDayOffset}),
        accessibilityLabel: `${text}, ${translate('flightBookingCard.arrivesDaysLater', {count: times.arrivalDayOffset})}`,
    };
}

export {
    doLegsShareRules,
    getAirportChanges,
    getBagsDescription,
    getDurationInSeconds,
    getFlightBookingCard,
    getFlightBookingCardData,
    getFlightDescription,
    getFlightLegName,
    getFlightName,
    getFlightNumbers,
    getFlightRoute,
    getFlightTimeRange,
    getFareRulesDescription,
    getFlightTimes,
    getOperatingAirlines,
    parseFlightBookingCard,
    parseLocalDateTime,
};
export type {FlightTimes};
