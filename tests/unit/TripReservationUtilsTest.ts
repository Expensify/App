/* cspell:disable */
import DateUtils from '@libs/DateUtils';
import {
    formatTransitLocationLabel,
    getAirReservations,
    getBookingDescription,
    getPNRReservationDataFromTripReport,
    getReservationDetailsFromSequence,
    getReservationsFromTripReport,
    isPnrCancelled,
} from '@libs/TripReservationUtils';
import type {ReservationData} from '@libs/TripReservationUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {ReportNameValuePairs} from '@src/types/onyx';
import type {Reservation} from '@src/types/onyx/Transaction';
import type {HotelPnr, Pnr, RailPnr, TripData} from '@src/types/onyx/TripData';

import cloneDeep from 'lodash/cloneDeep';
import unset from 'lodash/unset';

import {airReservationPnrData, airReservationTravelers} from '../data/TripAirReservationData';
import {createRandomReport} from '../utils/collections/reports';
import {translateLocal} from '../utils/TestHelper';

const basicTripData: TripData = {
    pnrs: [],
    tripPaymentInfo: {
        totalFare: {
            amount: 1000,
            currencyCode: 'USD',
        },
    },
};

// PNR data for all types
const airPnrDirect: Pnr = {
    pnrId: 'PNR_AIR_789',
    data: {
        airPnr: {
            legs: [
                {
                    flights: [
                        {
                            origin: 'ORD',
                            destination: 'SFO',
                            departureDateTime: {iso8601: '2023-10-02T07:00:00Z'},
                            arrivalDateTime: {iso8601: '2023-10-02T10:00:00Z'},
                            marketing: {airlineCode: 'UA', num: '456'},
                            vendorConfirmationNumber: 'CONF123',
                            cabin: 'Economy',
                            duration: {iso8601: 'PT3H'},
                            amenities: [],
                            arrivalGate: {
                                gate: 'A12',
                                terminal: '1',
                            },
                            bookingCode: '',
                            co2EmissionDetail: {
                                averageEmissionValue: 0,
                                emissionValue: 0,
                                flightDistanceKm: 0,
                                isApproximate: false,
                            },
                            departureGate: {
                                gate: 'B5',
                                terminal: '3',
                            },
                            distance: {
                                length: 0,
                                unit: '',
                            },
                            equipment: {
                                code: '',
                                name: '',
                                type: '',
                            },
                            flightId: '',
                            flightIndex: 0,
                            flightStatus: '',
                            flightWaiverCodes: [],
                            hiddenStops: [],
                            operating: {
                                airlineCode: '',
                                num: '',
                            },
                            operatingAirlineName: '',
                            otherStatuses: [],
                            restrictions: [],
                            sourceStatus: '',
                        },
                    ],
                    brandName: '',
                    fareOffers: [],
                    legId: '',
                    legIndex: 0,
                    legStatus: '',
                    preferences: [],
                    preferredTypes: [],
                    rateType: '',
                    sortingPriority: 0,
                    travelerRestrictions: [],
                    validatingAirlineCode: '',
                },
            ],
            airPnrRemarks: [],
            travelerInfos: [
                {
                    tickets: [
                        {
                            flightCoupons: [
                                {
                                    legIdx: 0,
                                    flightIdx: 0,
                                    status: 'CONFIRMED',
                                },
                            ],
                            amount: {
                                base: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                            },
                            ancillaries: [],
                            commission: {
                                amount: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                                percent: 0,
                            },
                            conjunctionTicketSuffix: [],
                            exchangePolicy: {
                                exchangePenalty: undefined,
                                isCat16: false,
                                isConditional: false,
                                isExchangeable: false,
                            },
                            fareCalculation: '',
                            iataNumber: '',
                            issuedDateTime: {
                                iso8601: '',
                            },
                            paymentDetails: [],
                            pcc: '',
                            publishedFare: {
                                base: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                            },
                            refundPolicy: {
                                isCat16: false,
                                isConditional: false,
                                isRefundable: false,
                                isRefundableByObt: false,
                            },
                            status: '',
                            taxBreakdown: {
                                tax: [],
                            },
                            ticketIncompleteReasons: [],
                            ticketNumber: '',
                            ticketSettlement: '',
                            ticketType: '',
                            validatingAirlineCode: '',
                            vendorCancellationId: '',
                        },
                    ],
                    booking: {
                        seats: [
                            {
                                legIdx: 0,
                                flightIdx: 0,
                                amount: 0,
                                number: '14C',
                            },
                        ],
                        itinerary: {
                            fareComponents: [],
                            flightFareBreakup: [],
                            otherAncillaryFares: [],
                            totalFare: {
                                base: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                            },
                            totalFlightsFare: {
                                base: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: '',
                                    currencyCode: '',
                                    otherCoinage: [],
                                },
                            },
                        },
                        luggageDetails: [],
                        otherAncillaries: [],
                        otherCharges: [],
                    },
                    userId: {id: 'user123'},
                    airVendorCancellationInfo: {
                        airVendorCancellationObjects: [],
                    },
                    appliedCredits: [],
                    boardingPass: [],
                    paxType: '',
                    specialServiceRequestInfos: [],
                    travelerIdx: 0,
                },
            ],
            automatedCancellationInfo: {
                supportedCancellations: [],
            },
            automatedExchangeInfo: {
                supportedExchanges: [],
            },
            bookingMetadata: {
                fareStatistics: {
                    statisticsItems: [],
                },
            },
            otherServiceInfos: [],
            holdDeadline: {
                holdDeadline: {},
            },
            airPriceOptimizationMetadata: {
                oldTickets: [],
                newTickets: [],
                oldPnrId: '',
                newPnrId: '',
                oldPrice: {
                    otherCoinage: [],
                },
                newPrice: {
                    otherCoinage: [],
                },
                priceDrop: {
                    otherCoinage: [],
                },
                penaltyPrice: {
                    otherCoinage: [],
                },
            },
            disruptedFlightDetails: [],
        },
        pnrTravelers: [
            {
                userId: {id: 'user123'},
                personalInfo: {
                    name: {family1: 'Doe', given: 'John', middle: '', family2: '', preferred: ''},
                    email: 'john.doe@example.com',
                    addresses: [],
                    phoneNumbers: [],
                },
                travelerInfo: {},
                loyalties: [],
                persona: '',
                businessInfo: {
                    companySpecifiedAttributes: [],
                },
                tier: '',
            },
        ],
        additionalMetadata: {
            airportInfo: [
                {
                    airportCode: 'ORD',
                    airportName: "O'Hare International Airport",
                    cityName: 'Chicago',
                    stateCode: 'IL',
                    countryName: 'USA',
                    countryCode: '',
                    zoneName: '',
                },
                {
                    airportCode: 'SFO',
                    airportName: 'San Francisco International Airport',
                    cityName: 'San Francisco',
                    stateCode: 'CA',
                    countryName: 'USA',
                    countryCode: '',
                    zoneName: '',
                },
            ],
            airlineInfo: [{airlineCode: 'UA', airlineName: 'United Airlines'}],
        },
        version: 0,
        travelers: [],
        transactions: [],
        customFields: [],
        tripId: '',
        suspendReason: '',
        totalFareAmount: {
            base: {
                amount: 50,
                convertedAmount: 0,
                convertedCurrency: 'USD',
                currencyCode: 'USD',
            },
            tax: {
                amount: 5,
            },
        },
    },
};

// airPnrConnecting
const airPnrConnecting: Pnr = {
    pnrId: 'PNR_AIR_CONNECTING_789',
    data: {
        additionalMetadata: {
            airlineInfo: [
                {
                    airlineCode: 'AS',
                    airlineName: 'Alaska Airlines, Inc.',
                },
                {
                    airlineCode: 'DL',
                    airlineName: 'Delta Air Lines',
                },
                {
                    airlineCode: 'HA',
                    airlineName: 'Hawaiian Airlines',
                },
            ],
            airportInfo: [
                {
                    airportCode: 'EWR',
                    airportName: 'Newark Liberty International Airport',
                    cityName: 'Newark',
                    countryCode: 'US',
                    countryName: 'United States',
                    stateCode: 'NJ',
                    zoneName: 'America/New_York',
                },
                {
                    airportCode: 'LAX',
                    airportName: 'Los Angeles International Airport',
                    cityName: 'Los Angeles',
                    countryCode: 'US',
                    countryName: 'United States',
                    stateCode: 'CA',
                    zoneName: 'America/Los_Angeles',
                },
                {
                    airportCode: 'MSP',
                    airportName: 'Minneapolis–Saint Paul International Airport',
                    cityName: 'Minneapolis / St Paul',
                    countryCode: 'US',
                    countryName: 'United States',
                    stateCode: 'MN',
                    zoneName: 'America/Chicago',
                },
            ],
        },
        airPnr: {
            airPnrRemarks: [
                {
                    remarkString: 'TRIPID 1668558857',
                },
                {
                    remarkString: '*VI4XXXXXXXXXXX1111¥06/28-XN',
                },
                {
                    remarkString: 'OBT-COMMISSION-SUCCESS-1749391712',
                },
                {
                    remarkString: 'OBT-COMMISSION-PROCESSED-1749391712',
                },
                {
                    remarkString: 'AUTH-FDCVI/VI1111/08JUN/01301749391725124825      ',
                },
                {
                    remarkString: 'LOCALITY US 94104',
                },
                {
                    remarkString: 'PNRTYPE AIR',
                },
                {
                    remarkString: 'XXTAW/',
                },
                {
                    remarkString: 'TRAVELERPID B582F8FB-F789-4C65-BED2-35DC5B5F1AB1',
                },
                {
                    remarkString: 'ENVIRONMENT SBOXMETA',
                },
                {
                    remarkString: 'ISPASSIVEPNR FALSE',
                },
                {
                    remarkString: 'PPT DOB-06/16/1995 THOMAS/HENRY -M',
                },
                {
                    remarkString: '548 MARKET STREET',
                },
                {
                    remarkString: 'XXAUTH/OK4712/VI4XXXXXXXXXXX1111/HA/USD399.30/08JUN/S',
                },
                {
                    remarkString: 'NO-COMMISSION-APPLIES-1749391712',
                },
                {
                    remarkString: 'S*UD78 IN POLICY',
                },
                {
                    remarkString: 'S*SA804',
                },
                {
                    remarkString: 'WORKFLOWID B75543BBCBB532E2',
                },
                {
                    remarkString: '2-SABREPROFILES¥TEST TRAVEL EXTERNAL  314C5F5ACA7EABBE',
                },
                {
                    remarkString: 'TRACEID 74315AECEB21304A',
                },
                {
                    remarkString: 'BOOKEDBYORGID 3C75046B-6956-4C7D-9FD5-E8C3A29EEFBD',
                },
                {
                    remarkString: 'TEST TRAVEL EXTERNAL - 314C5F5ACA7EABBE',
                },
                {
                    remarkString: 'PNRID 8946836323',
                },
                {
                    remarkString: '  AUTH-UNKNOWN CSC RESULT CODE/                   ',
                },
                {
                    remarkString: 'AUTH-FDCVI/VI1111/08JUN/01951749391730474609      ',
                },
                {
                    remarkString: 'NO EMAIL',
                },
                {
                    remarkString: 'S*UD166 SPOTNANA',
                },
                {
                    remarkString: 'S*UD212 TEST TRAVEL EXTERNAL  314C5F5ACA7EABBE',
                },
                {
                    remarkString: 'AIR-SEQ1',
                },
                {
                    remarkString: 'BOOKEDBYUSERID B582F8FB-F789-4C65-BED2-35DC5B5F1AB1',
                },
                {
                    remarkString: 'TRAVELERORGID 3C75046B-6956-4C7D-9FD5-E8C3A29EEFBD',
                },
                {
                    remarkString: 'S*UD3 1668558857',
                },
                {
                    remarkString: '  AUTH-APV/OK4712/000/USD399.30                   ',
                },
                {
                    remarkString: '  AUTH-APV/OK4752/000/USD409.18                   ',
                },
                {
                    remarkString: 'XXAUTH/OK4752/VI4XXXXXXXXXXX1111/DL/USD409.18/08JUN/S',
                },
                {
                    remarkString: '  AUTH-AVS NOT SUPPLIED BY MERCHANT/J             ',
                },
            ],
            automatedCancellationInfo: {
                supportedCancellations: [
                    {
                        cancelType: 'VOID',
                        maxCancellationDateTime: {
                            iso8601: '2025-06-08T22:59:00Z',
                        },
                        refund: {
                            amount: 808.48,
                            convertedAmount: 808.48,
                            convertedCurrency: 'USD',
                            currencyCode: 'USD',
                            otherCoinage: [],
                        },
                        totalFare: {
                            base: {
                                amount: 714.59,
                                convertedAmount: 714.59,
                                convertedCurrency: 'USD',
                                currencyCode: 'USD',
                                otherCoinage: [],
                            },
                            tax: {
                                amount: 93.89,
                                convertedAmount: 93.89,
                                convertedCurrency: 'USD',
                                currencyCode: 'USD',
                                otherCoinage: [],
                            },
                        },
                    },
                ],
            },
            automatedExchangeInfo: {
                supportedExchanges: [
                    {
                        legInfos: [
                            {
                                legIdx: 0,
                            },
                        ],
                    },
                ],
            },
            bookingMetadata: {
                fareStatistics: {
                    statisticsItems: [
                        {
                            statisticType: 'MINIMUM',
                            totalFare: {
                                base: {
                                    amount: 714.42,
                                    convertedAmount: 714.42,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                },
                                tax: {
                                    amount: 83.78,
                                    convertedAmount: 83.78,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                },
                            },
                        },
                        {
                            statisticType: 'MEDIAN',
                            totalFare: {
                                base: {
                                    amount: 723.89,
                                    convertedAmount: 723.89,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                },
                                tax: {
                                    amount: 94.59,
                                    convertedAmount: 94.59,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                },
                            },
                        },
                        {
                            statisticType: 'MAXIMUM',
                            totalFare: {
                                base: {
                                    amount: 913.66,
                                    convertedAmount: 913.66,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                },
                                tax: {
                                    amount: 108.82,
                                    convertedAmount: 108.82,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                },
                            },
                        },
                    ],
                },
            },
            disruptedFlightDetails: [
                {
                    arrivalDateTime: {
                        iso8601: '2025-06-09T05:04:00',
                    },
                    cabin: 'ECONOMY',
                    departureDateTime: {
                        iso8601: '2025-06-08T23:30:00',
                    },
                    destinationAirportCode: 'MSP',
                    marketing: {
                        num: '0430',
                    },
                    operating: {
                        num: '0430',
                    },
                    originAirportCode: 'LAX',
                },
                {
                    arrivalDateTime: {
                        iso8601: '2025-06-09T11:36:00',
                    },
                    cabin: 'ECONOMY',
                    departureDateTime: {
                        iso8601: '2025-06-09T07:58:00',
                    },
                    destinationAirportCode: 'EWR',
                    marketing: {
                        num: '2864',
                    },
                    operating: {
                        num: '2864',
                    },
                    originAirportCode: 'MSP',
                },
                {
                    arrivalDateTime: {
                        iso8601: '2025-06-08T22:59:00',
                    },
                    cabin: 'ECONOMY',
                    departureDateTime: {
                        iso8601: '2025-06-08T19:59:00',
                    },
                    destinationAirportCode: 'LAX',
                    marketing: {
                        num: '4895',
                    },
                    operating: {
                        num: '0287',
                    },
                    originAirportCode: 'EWR',
                },
            ],
            legs: [
                {
                    brandName: 'Delta Main',
                    fareOffers: [
                        {
                            baggagePolicy: {
                                carryOn: [
                                    {
                                        description: '1 carry-on bag',
                                    },
                                ],
                                checkedIn: [
                                    {
                                        description: '1 checked bag, 23 kgs (35 USD)',
                                    },
                                ],
                            },
                            userId: {
                                id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                            },
                        },
                        {
                            cancellationPolicy: {
                                description: 'Non-refundable',
                            },
                            userId: {
                                id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                            },
                        },
                        {
                            exchangePolicy: {
                                description: 'Change allowed for free',
                            },
                            userId: {
                                id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                            },
                        },
                    ],
                    flights: [
                        {
                            amenities: [[], [], [], [], [], [], [], []],
                            arrivalDateTime: {
                                iso8601: '2025-06-09T05:04:00',
                            },
                            arrivalGate: {
                                gate: '1',
                                terminal: 'TERMINAL 1 - LINDBERGH',
                            },
                            bookingCode: 'Q',
                            cabin: 'ECONOMY',
                            co2EmissionDetail: {
                                averageEmissionValue: 0.286,
                                emissionValue: 0.25168,
                                flightDistanceKm: 2566,
                                isApproximate: false,
                            },
                            departureDateTime: {
                                iso8601: '2025-06-08T23:30:00',
                            },
                            departureGate: {
                                gate: '',
                                terminal: 'TERMINAL 3',
                            },
                            destination: 'MSP',
                            distance: {
                                length: 1536,
                                unit: 'MILE',
                            },
                            duration: {
                                iso8601: 'PT3H45M',
                            },
                            equipment: {
                                code: '32Q',
                                name: 'Airbus A321neo',
                                type: '',
                            },
                            flightId: 'CgNMQVgSA01TUBoVChMyMDI1LTA2LTA4VDIzOjMwOjAwIhUKEzIwMjUtMDYtMDlUMDU6MDQ6MDA=',
                            flightIndex: 0,
                            flightStatus: 'CONFIRMED',
                            flightWaiverCodes: [],
                            hiddenStops: [],
                            marketing: {
                                airlineCode: 'DL',
                                num: '430',
                            },
                            operating: {
                                airlineCode: 'DL',
                                num: '430',
                            },
                            operatingAirlineName: '',
                            origin: 'LAX',
                            otherStatuses: [],
                            restrictions: [],
                            sourceStatus: 'HK',
                            vendorConfirmationNumber: 'G9Z6EX',
                        },
                        {
                            amenities: [],
                            arrivalDateTime: {
                                iso8601: '2025-06-09T11:36:00',
                            },
                            arrivalGate: {
                                gate: 'A',
                                terminal: 'TERMINAL A',
                            },
                            bookingCode: 'Q',
                            cabin: 'ECONOMY',
                            co2EmissionDetail: {
                                averageEmissionValue: 0.22792116816,
                                emissionValue: 0.22792116816,
                                flightDistanceKm: 1622.21472,
                                isApproximate: true,
                            },
                            departureDateTime: {
                                iso8601: '2025-06-09T07:58:00',
                            },
                            departureGate: {
                                gate: '',
                                terminal: 'TERMINAL 1 - LINDBERGH',
                            },
                            destination: 'EWR',
                            distance: {
                                length: 1004,
                                unit: 'MILE',
                            },
                            duration: {
                                iso8601: 'PT2H39M',
                            },
                            equipment: {
                                code: '319',
                                name: 'Airbus A319',
                                type: '',
                            },
                            flightId: 'CgNNU1ASA0VXUhoVChMyMDI1LTA2LTA5VDA3OjU4OjAwIhUKEzIwMjUtMDYtMDlUMTE6MzY6MDA=',
                            flightIndex: 1,
                            flightStatus: 'CONFIRMED',
                            flightWaiverCodes: [],
                            hiddenStops: [],
                            marketing: {
                                airlineCode: 'DL',
                                num: '2864',
                            },
                            operating: {
                                airlineCode: 'DL',
                                num: '2864',
                            },
                            operatingAirlineName: '',
                            origin: 'MSP',
                            otherStatuses: [],
                            restrictions: [],
                            sourceStatus: 'HK',
                            vendorConfirmationNumber: 'G9Z6EX',
                        },
                    ],
                    legId: 'CgNMQVgSA0VXUhoKODk0NjgzNjMyMw==',
                    legIndex: 0,
                    legStatus: 'CONFIRMED_STATUS',
                    preferences: [],
                    preferredTypes: [],
                    rateType: 'PUBLISHED',
                    sortingPriority: 1,
                    travelerRestrictions: [],
                    validatingAirlineCode: 'DL',
                },
                {
                    brandName: 'Main Cabin Basic',
                    fareOffers: [
                        {
                            baggagePolicy: {
                                carryOn: [
                                    {
                                        description: '1 carry-on bag',
                                    },
                                ],
                                checkedIn: [
                                    {
                                        description: '1 checked bag, 23 kgs (35 USD)',
                                    },
                                    {
                                        description: '+1 checked bag, 23 kgs (45 USD)',
                                    },
                                ],
                            },
                            userId: {
                                id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                            },
                        },
                        {
                            cancellationPolicy: {
                                description: 'Non-refundable',
                            },
                            userId: {
                                id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                            },
                        },
                        {
                            exchangePolicy: {
                                description: 'Changes not allowed',
                            },
                            userId: {
                                id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                            },
                        },
                    ],
                    flights: [
                        {
                            amenities: [[], [], [], [], [], [], [], []],
                            arrivalDateTime: {
                                iso8601: '2025-06-08T22:59:00',
                            },
                            arrivalGate: {
                                gate: '6',
                                terminal: 'TERMINAL 6',
                            },
                            bookingCode: 'U',
                            cabin: 'ECONOMY',
                            co2EmissionDetail: {
                                averageEmissionValue: 0.55487951058,
                                emissionValue: 0.55487951058,
                                flightDistanceKm: 3949.32036,
                                isApproximate: true,
                            },
                            departureDateTime: {
                                iso8601: '2025-06-08T19:59:00',
                            },
                            departureGate: {
                                gate: '',
                                terminal: 'TERMINAL B',
                            },
                            destination: 'LAX',
                            distance: {
                                length: 2453,
                                unit: 'MILE',
                            },
                            duration: {
                                iso8601: 'PT6H',
                            },
                            equipment: {
                                code: '737',
                                name: '',
                                type: '',
                            },
                            flightId: 'CgNFV1ISA0xBWBoVChMyMDI1LTA2LTA4VDE5OjU5OjAwIhUKEzIwMjUtMDYtMDhUMjI6NTk6MDA=',
                            flightIndex: 0,
                            flightStatus: 'CONFIRMED',
                            flightWaiverCodes: [],
                            hiddenStops: [],
                            marketing: {
                                airlineCode: 'HA',
                                num: '4895',
                            },
                            operating: {
                                airlineCode: 'AS',
                                num: '287',
                            },
                            operatingAirlineName: '',
                            origin: 'EWR',
                            otherStatuses: [],
                            restrictions: ['SEAT_BOOKING_NOT_ALLOWED_DUE_TO_CODESHARE'],
                            sourceStatus: 'HK',
                            vendorConfirmationNumber: 'AJ4ICZ',
                        },
                    ],
                    legId: 'CgNFV1ISA0xBWBoKODk0NjgzNjMyMw==',
                    legIndex: 1,
                    legStatus: 'CONFIRMED_STATUS',
                    preferences: [],
                    preferredTypes: [],
                    rateType: 'PUBLISHED',
                    sortingPriority: 0,
                    travelerRestrictions: [],
                    validatingAirlineCode: 'HA',
                },
            ],
            otherServiceInfos: [],
            travelerInfos: [
                {
                    airVendorCancellationInfo: {
                        airVendorCancellationObjects: [],
                    },
                    appliedCredits: [],
                    boardingPass: [],
                    booking: {
                        itinerary: {
                            fareComponents: [
                                {
                                    baseFare: {
                                        amount: 357.21,
                                        convertedAmount: 357.21,
                                        convertedCurrency: 'USD',
                                        currencyCode: 'USD',
                                        otherCoinage: [],
                                    },
                                    fareBasisCode: 'QA0NA0MQ',
                                    flightIds: [
                                        {
                                            flightIdx: 0,
                                            legIdx: 0,
                                        },
                                        {
                                            flightIdx: 1,
                                            legIdx: 0,
                                        },
                                    ],
                                    ticketDesignator: '',
                                    tourCode: '',
                                },
                                {
                                    baseFare: {
                                        amount: 357.21,
                                        convertedAmount: 357.21,
                                        convertedCurrency: 'USD',
                                        currencyCode: 'USD',
                                        otherCoinage: [],
                                    },
                                    fareBasisCode: 'MH0OAVBN',
                                    flightIds: [
                                        {
                                            flightIdx: 0,
                                            legIdx: 1,
                                        },
                                    ],
                                    ticketDesignator: '',
                                    tourCode: '',
                                },
                            ],
                            flightFareBreakup: [
                                {
                                    flightsFare: {
                                        base: {
                                            amount: 357.38,
                                            convertedAmount: 357.38,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        tax: {
                                            amount: 51.8,
                                            convertedAmount: 51.8,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                    },
                                    legIndices: [0],
                                },
                                {
                                    flightsFare: {
                                        base: {
                                            amount: 357.21,
                                            convertedAmount: 357.21,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        tax: {
                                            amount: 42.09,
                                            convertedAmount: 42.09,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                    },
                                    legIndices: [1],
                                },
                            ],
                            otherAncillaryFares: [],
                            totalFare: {
                                base: {
                                    amount: 714.59,
                                    convertedAmount: 714.59,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 93.89,
                                    convertedAmount: 93.89,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                            },
                            totalFlightsFare: {
                                base: {
                                    amount: 714.59,
                                    convertedAmount: 714.59,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 93.89,
                                    convertedAmount: 93.89,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                            },
                        },
                        luggageDetails: [],
                        otherAncillaries: [],
                        otherCharges: [],
                        seats: [],
                    },
                    paxType: 'ADULT',
                    specialServiceRequestInfos: [],
                    tickets: [
                        {
                            amount: {
                                base: {
                                    amount: 357.38,
                                    convertedAmount: 357.38,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 51.8,
                                    convertedAmount: 51.8,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                            },
                            ancillaries: [],
                            commission: {
                                amount: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                percent: 0,
                            },
                            conjunctionTicketSuffix: [],
                            exchangePolicy: {
                                exchangePenalty: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                isCat16: false,
                                isConditional: true,
                                isExchangeable: true,
                            },
                            fareCalculation: 'LAX DL X/MSP DL EWR Q LAXEWR0.17 357.21USD357.38END ZPLAXMSP XFLAX4.5MSP4.5',
                            flightCoupons: [
                                {
                                    flightIdx: 0,
                                    legIdx: 0,
                                    status: 'NOT_FLOWN',
                                },
                                {
                                    flightIdx: 1,
                                    legIdx: 0,
                                    status: 'NOT_FLOWN',
                                },
                            ],
                            iataNumber: '45526666',
                            issuedDateTime: {
                                iso8601: '2025-06-08T09:08:00',
                            },
                            paymentDetails: [
                                {
                                    amount: {
                                        base: {
                                            amount: 357.38,
                                            convertedAmount: 357.38,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        tax: {
                                            amount: 51.8,
                                            convertedAmount: 51.8,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                    },
                                    fop: {
                                        accessType: {
                                            accessType: 'PERSONAL',
                                            entities: [
                                                {
                                                    centralCardAccessLevel: 'UNKNOWN',
                                                    entityId: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                                                },
                                            ],
                                            entityIds: ['b582f8fb-f789-4c65-bed2-35dc5b5f1ab1'],
                                        },
                                        additionalInfo: '',
                                        card: {
                                            address: {
                                                addressLines: ['12222'],
                                                administrativeArea: '',
                                                administrativeAreaName: '',
                                                continentCode: '',
                                                description: '',
                                                isDefault: false,
                                                languageCode: '',
                                                locality: '',
                                                locationCode: '',
                                                organization: '',
                                                postalCode: '07008',
                                                recipients: [],
                                                regionCode: 'US',
                                                regionName: '',
                                                revision: 0,
                                                sortingCode: '',
                                                sublocality: '',
                                                timezone: '',
                                            },
                                            company: 'VISA',
                                            currency: '',
                                            cvv: '',
                                            expiryMonth: 6,
                                            expiryYear: 2028,
                                            externalId: '',
                                            id: 'cbe5defc-099a-4ed3-b42e-616138607289',
                                            label: 'AF',
                                            name: 'AF',
                                            number: '4XXXXXXXXXXX1111',
                                            type: 'CREDIT',
                                        },
                                        paymentMethod: 'CREDIT_CARD',
                                        type: 'CARD',
                                    },
                                    isRefunded: false,
                                },
                            ],
                            pcc: 'LA5K',
                            publishedFare: {
                                base: {
                                    amount: 357.38,
                                    convertedAmount: 357.38,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 51.8,
                                    convertedAmount: 51.8,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                            },
                            refundPolicy: {
                                isCat16: false,
                                isConditional: false,
                                isRefundable: false,
                                isRefundableByObt: false,
                            },
                            status: 'ISSUED',
                            taxBreakdown: {
                                tax: [
                                    {
                                        amount: {
                                            amount: 10.4,
                                            convertedAmount: 10.4,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'ZP',
                                    },
                                    {
                                        amount: {
                                            amount: 5.6,
                                            convertedAmount: 5.6,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'AY',
                                    },
                                    {
                                        amount: {
                                            amount: 26.8,
                                            convertedAmount: 26.8,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'US',
                                    },
                                    {
                                        amount: {
                                            amount: 9,
                                            convertedAmount: 9,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'XF',
                                    },
                                ],
                            },
                            ticketIncompleteReasons: [],
                            ticketNumber: '0067174822201',
                            ticketSettlement: 'ARC_TICKET',
                            ticketType: 'FLIGHT',
                            validatingAirlineCode: 'DL',
                            vendorCancellationId: '',
                        },
                        {
                            amount: {
                                base: {
                                    amount: 357.21,
                                    convertedAmount: 357.21,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 42.09,
                                    convertedAmount: 42.09,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                            },
                            ancillaries: [],
                            commission: {
                                amount: {
                                    amount: 0,
                                    convertedAmount: 0,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                percent: 0,
                            },
                            conjunctionTicketSuffix: [],
                            exchangePolicy: {
                                isCat16: false,
                                isConditional: false,
                                isExchangeable: false,
                            },
                            fareCalculation: 'EWR HA LAX357.21USD357.21END ZPEWR XFEWR4.5',
                            flightCoupons: [
                                {
                                    flightIdx: 0,
                                    legIdx: 1,
                                    status: 'NOT_FLOWN',
                                },
                            ],
                            iataNumber: '45526666',
                            issuedDateTime: {
                                iso8601: '2025-06-08T09:08:00',
                            },
                            paymentDetails: [
                                {
                                    amount: {
                                        base: {
                                            amount: 357.21,
                                            convertedAmount: 357.21,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        tax: {
                                            amount: 42.09,
                                            convertedAmount: 42.09,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                    },
                                    fop: {
                                        accessType: {
                                            accessType: 'PERSONAL',
                                            entities: [
                                                {
                                                    centralCardAccessLevel: 'UNKNOWN',
                                                    entityId: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                                                },
                                            ],
                                            entityIds: ['b582f8fb-f789-4c65-bed2-35dc5b5f1ab1'],
                                        },
                                        additionalInfo: '',
                                        card: {
                                            address: {
                                                addressLines: ['12222'],
                                                administrativeArea: '',
                                                administrativeAreaName: '',
                                                continentCode: '',
                                                description: '',
                                                isDefault: false,
                                                languageCode: '',
                                                locality: '',
                                                locationCode: '',
                                                organization: '',
                                                postalCode: '07008',
                                                recipients: [],
                                                regionCode: 'US',
                                                regionName: '',
                                                revision: 0,
                                                sortingCode: '',
                                                sublocality: '',
                                                timezone: '',
                                            },
                                            company: 'VISA',
                                            currency: '',
                                            cvv: '',
                                            expiryMonth: 6,
                                            expiryYear: 2028,
                                            externalId: '',
                                            id: 'cbe5defc-099a-4ed3-b42e-616138607289',
                                            label: 'AF',
                                            name: 'AF',
                                            number: '4XXXXXXXXXXX1111',
                                            type: 'CREDIT',
                                        },
                                        paymentMethod: 'CREDIT_CARD',
                                        type: 'CARD',
                                    },
                                    isRefunded: false,
                                },
                            ],
                            pcc: 'LA5K',
                            publishedFare: {
                                base: {
                                    amount: 357.21,
                                    convertedAmount: 357.21,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                                tax: {
                                    amount: 42.09,
                                    convertedAmount: 42.09,
                                    convertedCurrency: 'USD',
                                    currencyCode: 'USD',
                                    otherCoinage: [],
                                },
                            },
                            refundPolicy: {
                                isCat16: false,
                                isConditional: false,
                                isRefundable: false,
                                isRefundableByObt: false,
                            },
                            status: 'ISSUED',
                            taxBreakdown: {
                                tax: [
                                    {
                                        amount: {
                                            amount: 5.2,
                                            convertedAmount: 5.2,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'ZP',
                                    },
                                    {
                                        amount: {
                                            amount: 5.6,
                                            convertedAmount: 5.6,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'AY',
                                    },
                                    {
                                        amount: {
                                            amount: 26.79,
                                            convertedAmount: 26.79,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'US',
                                    },
                                    {
                                        amount: {
                                            amount: 4.5,
                                            convertedAmount: 4.5,
                                            convertedCurrency: 'USD',
                                            currencyCode: 'USD',
                                            otherCoinage: [],
                                        },
                                        taxCode: 'XF',
                                    },
                                ],
                            },
                            ticketIncompleteReasons: [],
                            ticketNumber: '1737174822200',
                            ticketSettlement: 'ARC_TICKET',
                            ticketType: 'FLIGHT',
                            validatingAirlineCode: 'HA',
                            vendorCancellationId: '',
                        },
                    ],
                    travelerIdx: 0,
                    userId: {
                        id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                    },
                },
            ],
            airPriceOptimizationMetadata: {
                oldTickets: [],
                newTickets: [],
                oldPnrId: '',
                newPnrId: '',
                oldPrice: {
                    otherCoinage: [],
                },
                newPrice: {
                    otherCoinage: [],
                },
                priceDrop: {
                    otherCoinage: [],
                },
                penaltyPrice: {
                    otherCoinage: [],
                },
            },
            holdDeadline: {
                holdDeadline: {},
            },
        },
        customFields: [],
        pnrTravelers: [
            {
                loyalties: [],
                persona: 'EMPLOYEE',
                personalInfo: {
                    email: 'toiyeucuocsong99+50@gmail.com',
                    name: {
                        family1: 'Thomas',
                        family2: '',
                        given: 'Henry',
                        middle: '',
                        preferred: '',
                    },
                    phoneNumbers: [
                        {
                            countryCode: 1,
                            countryCodeSource: 'UNSPECIFIED',
                            extension: '',
                            isoCountryCode: 'US',
                            italianLeadingZero: false,
                            nationalNumber: 0,
                            numberOfLeadingZeros: 0,
                            preferredDomesticCarrierCode: '',
                            rawInput: '5615557689',
                            type: 'MOBILE',
                        },
                    ],
                    addresses: [],
                },
                tier: 'BASIC',
                travelerInfo: {
                    adhocTravelerInfo: [],
                    userId: {
                        id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                    },
                },
                userId: {
                    id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                },
                businessInfo: {
                    companySpecifiedAttributes: [],
                },
            },
        ],
        totalFareAmount: {
            base: {
                amount: 714.59,
                convertedAmount: 714.59,
                convertedCurrency: 'USD',
                currencyCode: 'USD',
            },
            tax: {
                amount: 93.89,
            },
        },
        travelers: [
            {
                isActive: true,
                persona: 'EMPLOYEE',
                tier: 'BASIC',
                user: {
                    paymentInfos: [
                        {
                            access: {
                                accessType: 'PERSONAL',
                                entities: [
                                    {
                                        centralCardAccessLevel: 'UNKNOWN',
                                        entityId: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                                    },
                                ],
                                entityIds: ['b582f8fb-f789-4c65-bed2-35dc5b5f1ab1'],
                            },
                            accessType: 'PERSONAL',
                            applicableTo: [],
                            card: {
                                address: {
                                    addressLines: ['12222'],
                                    postalCode: '07008',
                                    regionCode: 'US',
                                },
                                company: 'VISA',
                                cvv: '',
                                expiryMonth: 6,
                                expiryYear: 2028,
                                id: 'cbe5defc-099a-4ed3-b42e-616138607289',
                                label: 'AF',
                                name: 'AF',
                                number: '4XXXXXXXXXXX1111',
                                type: 'CREDIT',
                            },
                        },
                    ],
                    phoneNumbers: [
                        {
                            countryCode: 1,
                            countryCodeSource: 'UNSPECIFIED',
                            extension: '',
                            isoCountryCode: 'US',
                            italianLeadingZero: false,
                            nationalNumber: 0,
                            numberOfLeadingZeros: 0,
                            preferredDomesticCarrierCode: '',
                            rawInput: '5615557689',
                            type: 'MOBILE',
                        },
                    ],
                    addresses: [],
                    identityDocs: [],
                },
                userOrgId: {
                    organizationAgencyId: {
                        id: '7a290c6e-5328-4107-aff6-e48765845b81',
                    },
                    organizationId: {
                        id: '3c75046b-6956-4c7d-9fd5-e8c3a29eefbd',
                    },
                    tmcBasicInfo: {
                        bookingTmc: {
                            id: {
                                id: '90a73426-82dc-4f37-bf5e-19b25b62e61e',
                            },
                        },
                        contractingTmc: {
                            id: {
                                id: '7a290c6e-5328-4107-aff6-e48765845b81',
                            },
                            logo: {
                                data: '',
                                dimensions: {
                                    height: 0,
                                    width: 0,
                                },
                                url: '',
                            },
                            name: 'Expensify',
                        },
                    },
                    tmcInfo: {
                        id: {
                            id: '90a73426-82dc-4f37-bf5e-19b25b62e61e',
                        },
                        partnerTmcId: {
                            id: '7a290c6e-5328-4107-aff6-e48765845b81',
                        },
                        primaryServiceProviderTmc: {
                            tmcId: {
                                id: '90a73426-82dc-4f37-bf5e-19b25b62e61e',
                            },
                        },
                        secondaryServiceProviderTmcs: [],
                    },
                    userId: {
                        id: 'b582f8fb-f789-4c65-bed2-35dc5b5f1ab1',
                    },
                },
                travelerPersonalInfo: {
                    loyaltyInfos: [],
                },
                userBusinessInfo: {
                    phoneNumbers: [],
                    designatedApproverInfos: [],
                    designatedApproverUserIds: [],
                },
                externalId: '',
                adhocUserInfo: {},
            },
        ],
        tripId: '1668558857',
        version: 10,
        transactions: [],
        suspendReason: '',
    },
};

const railPnr: Pnr = {
    pnrId: 'PNR_RAIL_789',
    data: {
        railPnr: {
            legInfos: [
                {
                    originInfo: {
                        name: 'Station X',
                        cityName: 'City X',
                        code: 'STX',
                        cityCode: '',
                        continentCode: '',
                        countryCode: '',
                        latLong: {
                            latitude: 0,
                            longitude: 0,
                        },
                        localCode: '',
                        sourceRefInfos: [],
                        stateCode: '',
                        stationType: '',
                        timeZone: '',
                    },
                    destinationInfo: {
                        name: 'Station Y',
                        cityName: 'City Y',
                        code: 'STY',
                        cityCode: '',
                        continentCode: '',
                        countryCode: '',
                        latLong: {
                            latitude: 0,
                            longitude: 0,
                        },
                        localCode: '',
                        sourceRefInfos: [],
                        stateCode: '',
                        stationType: '',
                        timeZone: '',
                    },
                    departAt: {iso8601: '2023-10-03T09:00:00Z'},
                    arriveAt: {iso8601: '2023-10-03T13:00:00Z'},
                    duration: {iso8601: 'PT4H'},
                    allocatedSpaces: [{seatNumber: '12A', coachNumber: 'C1'}],
                    vendorName: 'Amtrak',
                    vehicle: {
                        carrierName: 'Amtrak',
                        timetableId: '12345',
                        transportName: 'Train 123',
                        type: 'Train',
                    },
                    ticketNumber: 'RAIL12345',
                    amenities: [],
                    arriveAtLocal: {
                        iso8601: '',
                    },
                    carrierConfirmationNumber: '',
                    co2EmissionGramsPerPassenger: 0,
                    departAtLocal: {
                        iso8601: '',
                    },
                    destination: '',
                    distance: {
                        length: 0,
                        unit: '',
                    },
                    fareType: '',
                    legId: '',
                    origin: '',
                    railFareType: {
                        description: '',
                        fareDetails: [],
                        fareSummary: '',
                    },
                    seatPreferenceSelection: {
                        carriageType: '',
                        deckType: '',
                        direction: '',
                        facilities: [],
                        positionType: '',
                        seatLocationType: '',
                        seatType: '',
                    },
                    travelClass: '',
                    travelerRailInfo: [],
                },
            ],
            tickets: [
                {
                    passengerRefs: [0],
                    legs: [0],
                },
            ],
            passengerInfos: [
                {
                    userOrgId: {
                        userId: {id: 'user456'},
                        organizationId: {
                            id: '',
                        },
                    },
                    passengerType: '',
                },
            ],
            inwardJourney: {
                journeyStatus: '',
                legs: [],
                co2EmissionDetails: {},
                sortingPriority: 0,
                fareComposition: '',
                userFacingStatus: '',
            },
            outwardJourney: {
                journeyStatus: '',
                legs: [],
                co2EmissionDetails: {},
                sortingPriority: 0,
                fareComposition: '',
                userFacingStatus: '',
            },
            rate: {
                base: {
                    otherCoinage: [],
                },
                extras: [],
                refund: {
                    otherCoinage: [],
                },
                tax: {
                    otherCoinage: [],
                },
                commission: {},
                includesCommission: false,
                taxBreakdown: {
                    tax: [],
                },
                transactionDate: {},
                refundInfo: {},
            },
            rateMetadata: {
                negotiatedRateType: '',
                publishedRate: {},
                tmcNegotiatedRate: {},
                corporateNegotiatedRate: {},
            },
            paymentMode: '',
            sections: [],
            ticketDetails: [],
            type: '',
            vendorConfirmationNumber: '',
            itineraryId: '',
            ancillaries: [],
            termsAndConditions: {
                conditions: [],
            },
            exchangeInfo: {
                exchangeType: '',
                relatedSectionInfo: {
                    newSectionIndexes: [],
                    oldSectionIndexes: [],
                },
            },
            previousItinerary: {
                type: '',
                outwardJourney: {
                    legs: [],
                },
                inwardJourney: {
                    legs: [],
                },
                legInfos: [],
                sections: [],
                deliveryOption: '',
                sourceReference: '',
                rate: {
                    extras: [],
                    commission: {},
                    taxBreakdown: {},
                    refundInfo: {},
                },
            },
        },
        pnrTravelers: [
            {
                userId: {id: 'user456'},
                personalInfo: {
                    name: {family1: 'Smith', given: 'Alice', middle: '', family2: '', preferred: ''},
                    email: 'alice.smith@example.com',
                    addresses: [],
                    phoneNumbers: [],
                },
                travelerInfo: {},
                loyalties: [],
                persona: '',
                businessInfo: {
                    companySpecifiedAttributes: [],
                },
                tier: '',
            },
        ],
        version: 0,
        travelers: [],
        transactions: [],
        additionalMetadata: {
            airportInfo: [],
            airlineInfo: [],
        },
        customFields: [],
        tripId: '',
        suspendReason: '',
        totalFareAmount: {
            base: {
                amount: 100,
                convertedAmount: 0,
                convertedCurrency: '',
                currencyCode: 'USD',
            },
            tax: {
                amount: 10,
            },
        },
    },
};

const carPnr: Pnr = {
    pnrId: 'PNR_CAR_789',
    data: {
        carPnr: {
            pickupDateTime: {iso8601: '2023-10-04T09:00:00Z'},
            dropOffDateTime: {iso8601: '2023-10-06T09:00:00Z'},
            carInfo: {
                vendor: {
                    name: 'Avis',
                    code: '',
                },
                carSpec: {displayName: 'SUV', engineType: 'Electric'},
                pickupLocation: {
                    address: {
                        addressLines: ['City Center'],
                        locality: 'Chicago',
                        administrativeArea: '',
                        administrativeAreaName: '',
                        continentCode: '',
                        description: '',
                        isDefault: false,
                        languageCode: '',
                        locationCode: '',
                        organization: '',
                        postalCode: '',
                        recipients: [],
                        regionCode: '',
                        regionName: '',
                        revision: 0,
                        sortingCode: '',
                        sublocality: '',
                        timezone: '',
                    },
                },
                dropOffLocation: {
                    address: {
                        addressLines: ['Airport'],
                        locality: 'Chicago',
                        administrativeArea: '',
                        administrativeAreaName: '',
                        continentCode: '',
                        description: '',
                        isDefault: false,
                        languageCode: '',
                        locationCode: '',
                        organization: '',
                        postalCode: '',
                        recipients: [],
                        regionCode: '',
                        regionName: '',
                        revision: 0,
                        sortingCode: '',
                        sublocality: '',
                        timezone: '',
                    },
                },
                mileageAllowance: {},
                carTypeCode: '',
                extraMileageCharge: {
                    otherCoinage: [],
                },
                preferredType: [],
                preferences: [],
                co2EmissionDetail: {},
            },
            vendorConfirmationNumber: 'CARCONF123',
            cancellationPolicy: {policy: 'Free cancellation up to 24 hours before pickup', deadline: {iso8601: '2023-10-03T09:00:00Z'}},
            paymentType: '',
            pnrStatus: '',
            rate: {
                base: {
                    otherCoinage: [],
                },
                extras: [],
                refund: {
                    otherCoinage: [],
                },
                tax: {
                    otherCoinage: [],
                },
                commission: {},
                includesCommission: false,
                taxBreakdown: {
                    tax: [],
                },
                transactionDate: {},
                refundInfo: {},
            },
            sortingPriority: 0,
            corporateId: '',
            rateType: '',
            sourceStatus: '',
            vendorCancellationId: '',
            originalCarSearchInfo: {
                pickup: {},
                dropOff: {},
            },
            rateMetadata: {
                negotiatedRateType: '',
                publishedRate: {},
                tmcNegotiatedRate: {},
                corporateNegotiatedRate: {},
            },
            rebookReference: {
                cancelledPnrIds: [],
                rebookedPnrId: '',
            },
            dailyRates: [],
        },
        pnrTravelers: [
            {
                personalInfo: {
                    name: {family1: 'Brown', given: 'Charlie', middle: '', family2: '', preferred: ''},
                    email: 'charlie.brown@example.com',
                    addresses: [],
                    phoneNumbers: [],
                },
                userId: {
                    id: '',
                },
                travelerInfo: {},
                loyalties: [],
                persona: '',
                businessInfo: {
                    companySpecifiedAttributes: [],
                },
                tier: '',
            },
        ],
        version: 0,
        travelers: [],
        transactions: [],
        additionalMetadata: {
            airportInfo: [],
            airlineInfo: [],
        },
        customFields: [],
        tripId: '',
        suspendReason: '',
        totalFareAmount: {
            base: {
                amount: 150,
                convertedAmount: 0,
                convertedCurrency: '',
                currencyCode: 'USD',
            },
            tax: {
                amount: 15,
            },
        },
    },
};

const hotelPnr: Pnr = {
    pnrId: 'PNR_HOTEL_789',
    data: {
        hotelPnr: {
            checkInDateTime: {iso8601: '2023-10-05T15:00:00Z'},
            checkOutDateTime: {iso8601: '2023-10-07T11:00:00Z'},
            hotelInfo: {
                name: 'Grand Hotel',
                address: {
                    addressLines: ['456 Elm St'],
                    locality: 'New York',
                    administrativeArea: '',
                    administrativeAreaName: '',
                    continentCode: '',
                    description: '',
                    isDefault: false,
                    languageCode: '',
                    locationCode: '',
                    organization: '',
                    postalCode: '',
                    recipients: [],
                    regionCode: '',
                    regionName: '',
                    revision: 0,
                    sortingCode: '',
                    sublocality: '',
                    timezone: '',
                },
                chainName: 'Premium Hotels',
                chainCode: 'PH',
                additionalAmenities: [],
                amenities: [],
                brandName: '',
                coordinates: {
                    latitude: 0,
                    longitude: 0,
                },
                descriptions: [],
                email: '',
                fax: [],
                hotelId: '',
                imageSets: [],
                masterChainCode: '',
                phone: {
                    countryCode: 0,
                    countryCodeSource: '',
                    extension: '',
                    isoCountryCode: '',
                    italianLeadingZero: false,
                    nationalNumber: 0,
                    numberOfLeadingZeros: 0,
                    preferredDomesticCarrierCode: '',
                    rawInput: '',
                    type: '',
                },
                starRating: 0,
                thirdPartyHotelCodes: [],
            },
            numberOfRooms: 2,
            room: {
                roomName: 'Deluxe Suite',
                cancellationPolicy: {
                    policy: CONST.CANCELLATION_POLICY.FREE_CANCELLATION_UNTIL,
                    deadline: {iso8601: '2023-10-04T15:00:00Z'},
                    deadlineUtc: {
                        iso8601: '',
                    },
                },
                additionalAmenities: [],
                additionalDetails: [],
                amenities: [],
                bedCount: 0,
                bedType: '',
                guaranteeType: '',
                imageSets: [],
                meals: {
                    mealPlan: '',
                    mealsIncluded: [],
                },
                rateInfo: {
                    isFopModifiable: false,
                    isModifiable: false,
                    nightlyRate: {
                        amount: 0,
                        convertedAmount: 0,
                        convertedCurrency: '',
                        currencyCode: '',
                        otherCoinage: [],
                    },
                    nightlyRates: [],
                    postpaidRate: {
                        base: {
                            amount: 0,
                            convertedAmount: 0,
                            convertedCurrency: '',
                            currencyCode: '',
                            otherCoinage: [],
                        },
                        extras: [],
                        includesCommission: false,
                        tax: {
                            amount: 0,
                            convertedAmount: 0,
                            convertedCurrency: '',
                            currencyCode: '',
                            otherCoinage: [],
                        },
                    },
                    prepaidRate: {
                        base: {
                            amount: 0,
                            convertedAmount: 0,
                            convertedCurrency: '',
                            currencyCode: '',
                            otherCoinage: [],
                        },
                        extras: [],
                        includesCommission: false,
                        tax: {
                            amount: 0,
                            convertedAmount: 0,
                            convertedCurrency: '',
                            currencyCode: '',
                            otherCoinage: [],
                        },
                    },
                    rateCode: '',
                    rateType: '',
                    totalRate: {
                        base: {
                            amount: 0,
                            convertedAmount: 0,
                            convertedCurrency: '',
                            currencyCode: '',
                            otherCoinage: [],
                        },
                        commission: {
                            amount: {
                                amount: 0,
                                convertedAmount: 0,
                                convertedCurrency: '',
                                currencyCode: '',
                                otherCoinage: [],
                            },
                            percent: 0,
                        },
                        extras: [],
                        includesCommission: false,
                        tax: {
                            amount: 0,
                            convertedAmount: 0,
                            convertedCurrency: '',
                            currencyCode: '',
                            otherCoinage: [],
                        },
                        taxBreakdown: {
                            tax: [],
                        },
                        transactionDate: {
                            iso8601: '',
                        },
                    },
                },
                roomInfo: {
                    roomType: '',
                    roomTypeCode: '',
                    typeClassDescription: '',
                },
            },
            vendorConfirmationNumber: 'HOTELCONF123',
            hotelSpecialRequests: {
                accessibleFeatures: [],
                additionalNote: '',
                flightNumber: '',
                roomFeatures: [],
                roomLocations: [],
            },
            occupancy: [],
            payment: {
                description: '',
                paymentType: '',
            },
            pnrStatus: '',
            preferences: [],
            preferredType: [],
            sortingPriority: 0,
            sourceStatus: '',
            travelerInfos: [],
            vendorCancellationId: '',
            vendorReferenceId: '',
        },
        pnrTravelers: [
            {
                personalInfo: {
                    name: {family1: 'Johnson', given: 'Emily', middle: '', family2: '', preferred: ''},
                    email: 'emily.johnson@example.com',
                    addresses: [],
                    phoneNumbers: [],
                },
                userId: {
                    id: '',
                },
                travelerInfo: {},
                loyalties: [],
                persona: '',
                businessInfo: {
                    companySpecifiedAttributes: [],
                },
                tier: '',
            },
        ],
        version: 0,
        travelers: [],
        transactions: [],
        additionalMetadata: {
            airportInfo: [],
            airlineInfo: [],
        },
        customFields: [],
        tripId: '',
        suspendReason: '',
        totalFareAmount: {
            base: {
                amount: 200,
                convertedAmount: 0,
                convertedCurrency: '',
                currencyCode: 'USD',
            },
            tax: {
                amount: 20,
            },
        },
    },
};

// Trip containing all types of reservations
const tripWithAllReservations: TripData = {
    ...basicTripData,
    pnrs: [airPnrDirect, airPnrConnecting, railPnr, carPnr, hotelPnr],
};

function asDefined<T>(value: T | undefined | null): T {
    if (value == null) {
        throw new Error('Expected value to be defined');
    }
    return value;
}

const directAirPnrData = asDefined(airPnrDirect.data.airPnr);
const connectingAirPnrData = asDefined(airPnrConnecting.data.airPnr);
const hotelPnrData = asDefined(hotelPnr.data.hotelPnr);
const carPnrData = asDefined(carPnr.data.carPnr);
const railPnrData = asDefined(railPnr.data.railPnr);
const railInwardJourney = asDefined(railPnrData.inwardJourney);
const hotelPnrWithTraveler: Pnr = {
    ...hotelPnr,
    data: {
        ...hotelPnr.data,
        hotelPnr: {
            ...hotelPnrData,
            travelerInfos: [{loyaltyInfos: [], travelerIdx: 0, userId: asDefined(hotelPnr.data.pnrTravelers.at(0)).userId}],
        },
    },
};

describe('TripReservationUtils', () => {
    describe('getAirReservations', () => {
        it('should return air reservations in the correct order', () => {
            const result = getAirReservations(airReservationPnrData, airReservationTravelers);
            expect(result).toHaveLength(2);
            // We sort the values based on legIdx, so we expect the first value to have legId 0
            // and the second value to have legId 1
            // This check will fail if the values are not sorted correctly in getAirReservations
            expect(result.at(0)?.reservation.legId).toBe(0);
            expect(result.at(1)?.reservation.legId).toBe(1);
        });

        it('should build the flights from the booked legs when the booking is not ticketed yet', () => {
            // Given a flight waiting for approval, which Spotnana books without tickets
            const pnr = cloneDeep(airReservationPnrData);
            for (const traveler of asDefined(pnr.data.airPnr).travelerInfos) {
                Reflect.deleteProperty(traveler, 'tickets');
                Reflect.deleteProperty(traveler, 'lastConfirmedTickets');
            }

            // When the reservations are extracted for a booking that waits for approval
            const result = getAirReservations(pnr, airReservationTravelers, true);

            // Then each leg still gets its flight, the same as once the booking is ticketed
            expect(result).toEqual(getAirReservations(airReservationPnrData, airReservationTravelers));
        });

        it('should not build flights from the legs when the booking without tickets is not waiting for approval', () => {
            // Given a flight with no tickets that isn't waiting for approval, like one whose payment was declined
            const pnr = cloneDeep(airReservationPnrData);
            for (const traveler of asDefined(pnr.data.airPnr).travelerInfos) {
                Reflect.deleteProperty(traveler, 'tickets');
                Reflect.deleteProperty(traveler, 'lastConfirmedTickets');
            }

            // When the reservations are extracted
            const result = getAirReservations(pnr, airReservationTravelers);

            // Then it gets no flight card, since it will never be ticketed
            expect(result).toHaveLength(0);
        });

        it('should correctly extract the seat number from the seats array', () => {
            const result = getAirReservations(airReservationPnrData, airReservationTravelers);

            // The first leg has a seat assigned ("12A")
            expect(result.at(0)?.reservation.seatNumber).toBe('12A');

            // The second leg has no seat assigned (empty string)
            expect(result.at(1)?.reservation.seatNumber).toBe('');
        });

        it('should not serialize the entire seat object as the seat number', () => {
            const result = getAirReservations(airReservationPnrData, airReservationTravelers);

            // Verify the seat number is just the value, not a JSON object
            const seatNumber = result.at(0)?.reservation.seatNumber;
            expect(seatNumber).not.toContain('{');
            expect(seatNumber).not.toContain('amount');
            expect(seatNumber).not.toContain('legIdx');
        });

        it('should include flights with cancelled leg status (CANCELLED_STATUS) and mark them as cancelled', () => {
            const firstLeg = asDefined(directAirPnrData.legs.at(0));
            const cancelledLegPnr: Pnr = {
                ...airPnrDirect,
                data: {
                    ...airPnrDirect.data,
                    airPnr: {
                        ...directAirPnrData,
                        legs: [
                            {
                                ...firstLeg,
                                legStatus: CONST.LEG_STATUS.CANCELLED,
                            },
                        ],
                    },
                },
            };
            const result = getAirReservations(cancelledLegPnr, cancelledLegPnr.data.pnrTravelers);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.isCancelled).toBe(true);
        });

        it('should include flights with CANCELLED flight status and mark them as cancelled', () => {
            const firstLeg = asDefined(directAirPnrData.legs.at(0));
            const firstFlight = asDefined(firstLeg.flights.at(0));
            const cancelledFlightPnr: Pnr = {
                ...airPnrDirect,
                data: {
                    ...airPnrDirect.data,
                    airPnr: {
                        ...directAirPnrData,
                        legs: [
                            {
                                ...firstLeg,
                                flights: [
                                    {
                                        ...firstFlight,
                                        flightStatus: CONST.PNR_STATUS.CANCELLED,
                                    },
                                ],
                            },
                        ],
                    },
                },
            };
            const result = getAirReservations(cancelledFlightPnr, cancelledFlightPnr.data.pnrTravelers);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.isCancelled).toBe(true);
        });

        it('should include flights with VOIDED flight status and mark them as cancelled', () => {
            const firstLeg = asDefined(directAirPnrData.legs.at(0));
            const firstFlight = asDefined(firstLeg.flights.at(0));
            const voidedFlightPnr: Pnr = {
                ...airPnrDirect,
                data: {
                    ...airPnrDirect.data,
                    airPnr: {
                        ...directAirPnrData,
                        legs: [
                            {
                                ...firstLeg,
                                flights: [
                                    {
                                        ...firstFlight,
                                        flightStatus: CONST.PNR_STATUS.VOIDED,
                                    },
                                ],
                            },
                        ],
                    },
                },
            };
            const result = getAirReservations(voidedFlightPnr, voidedFlightPnr.data.pnrTravelers);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.isCancelled).toBe(true);
        });

        it('should return all flights when only some legs are cancelled, marking cancelled ones', () => {
            const firstLeg = asDefined(connectingAirPnrData.legs.at(0));
            const secondLeg = connectingAirPnrData.legs.at(1);
            const partiallyCancelledPnr: Pnr = {
                ...airPnrConnecting,
                data: {
                    ...airPnrConnecting.data,
                    airPnr: {
                        ...connectingAirPnrData,
                        legs: [
                            {
                                ...firstLeg,
                                legStatus: CONST.LEG_STATUS.CANCELLED,
                            },
                            ...(secondLeg ? [secondLeg] : []),
                        ],
                    },
                },
            };
            const result = getAirReservations(partiallyCancelledPnr, partiallyCancelledPnr.data.pnrTravelers);
            expect(result).toHaveLength(3);
            const cancelledFlights = result.filter((r) => r.isCancelled);
            expect(cancelledFlights).toHaveLength(2);
            const activeFlights = result.filter((r) => !r.isCancelled);
            expect(activeFlights).toHaveLength(1);
            expect(activeFlights.at(0)?.reservation.start?.shortName).toBe('EWR');
        });

        it('should return all flights when only some flights in a leg have cancelled status, marking cancelled ones', () => {
            const firstLeg = asDefined(connectingAirPnrData.legs.at(0));
            const firstFlight = asDefined(firstLeg.flights.at(0));
            const secondFlight = firstLeg.flights.at(1);
            const secondLeg = connectingAirPnrData.legs.at(1);
            const partialFlightCancelPnr: Pnr = {
                ...airPnrConnecting,
                data: {
                    ...airPnrConnecting.data,
                    airPnr: {
                        ...connectingAirPnrData,
                        legs: [
                            {
                                ...firstLeg,
                                flights: [
                                    {
                                        ...firstFlight,
                                        flightStatus: CONST.PNR_STATUS.CANCELLED,
                                    },
                                    ...(secondFlight ? [secondFlight] : []),
                                ],
                            },
                            ...(secondLeg ? [secondLeg] : []),
                        ],
                    },
                },
            };
            const result = getAirReservations(partialFlightCancelPnr, partialFlightCancelPnr.data.pnrTravelers);
            expect(result).toHaveLength(3);
            const cancelledFlight = result.find((r) => r.isCancelled);
            expect(cancelledFlight).toBeDefined();
            const activeFights = result.filter((r) => !r.isCancelled);
            expect(activeFights).toHaveLength(2);
        });
    });
    describe('getReservationsFromTripReport', () => {
        it('should return an empty array when there are no transactions and trip payload', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toEqual([]);
        });

        it.each([
            {case: 'travel approval is on and the flight waits for approval', isTravelApprovalEnabled: true, status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, flightCount: 1},
            {case: 'travel approval is on and the flight was just approved', isTravelApprovalEnabled: true, status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED, flightCount: 1},
            {case: 'travel approval is on and the flight was rejected', isTravelApprovalEnabled: true, status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.REJECTED, flightCount: 1},
            {case: 'travel approval is on and the flight never went through approval', isTravelApprovalEnabled: true, status: undefined, flightCount: 0},
            {case: 'travel approval is off', isTravelApprovalEnabled: false, status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, flightCount: 0},
        ])('should list a flight without tickets when $case', ({isTravelApprovalEnabled, status, flightCount}) => {
            // Given a direct flight that has no tickets yet
            const flightPnr = cloneDeep(airPnrDirect);
            for (const traveler of asDefined(flightPnr.data.airPnr).travelerInfos) {
                Reflect.deleteProperty(traveler, 'tickets');
                Reflect.deleteProperty(traveler, 'lastConfirmedTickets');
            }
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {
                tripData: {
                    tripID: 'trip123',
                    payload: {...basicTripData, pnrs: [flightPnr]},
                    bookingApprovalState: status
                        ? {[flightPnr.pnrId]: {status, approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.SOFT, approvalID: 'approval', approverAccountIDs: [1]}}
                        : undefined,
                },
            };

            // When the trip's reservations are read
            const result = getReservationsFromTripReport(report, reportNameValuePairs, [], isTravelApprovalEnabled);

            // Then with the beta on, a flight that went through approval is built from its legs, so its card stays while the decision is pending and until it's ticketed,
            // while a flight with no approval, like one whose payment was declined, stays hidden
            expect(result).toHaveLength(flightCount);
        });

        it('should return reservations from tripPayload', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: tripWithAllReservations,
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(7);
            expect(result.at(0)?.reservation.reservationID).toEqual('PNR_AIR_789');
            expect(result.at(1)?.reservation.reservationID).toEqual('PNR_RAIL_789');
            expect(result.at(2)?.reservation.reservationID).toEqual('PNR_CAR_789');
            expect(result.at(3)?.reservation.reservationID).toEqual('PNR_HOTEL_789');
            expect(result.at(4)?.reservation.reservationID).toEqual('PNR_AIR_CONNECTING_789');
            expect(result.at(5)?.reservation.reservationID).toEqual('PNR_AIR_CONNECTING_789');
            expect(result.at(6)?.reservation.reservationID).toEqual('PNR_AIR_CONNECTING_789');

            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [hotelPnr],
                },
            };
            const resultWithSingleReservation = getReservationsFromTripReport(report, reportNameValuePairs, []);

            expect(resultWithSingleReservation).toHaveLength(1);
            expect(resultWithSingleReservation.at(0)?.reservation.reservationID).toEqual('PNR_HOTEL_789');
            expect(resultWithSingleReservation.at(0)?.reservation.type).toEqual(CONST.RESERVATION_TYPE.HOTEL);
        });

        it('should include cancelled PNRs and mark them with isCancelled', () => {
            const cancelledHotelPnr: Pnr = {
                ...hotelPnr,
                pnrId: 'PNR_HOTEL_CANCELLED',
                data: {
                    ...hotelPnr.data,
                    hotelPnr: {
                        ...hotelPnrData,
                        pnrStatus: CONST.PNR_STATUS.CANCELLED,
                    },
                },
            };

            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [airPnrDirect, cancelledHotelPnr, carPnr],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(3);
            const cancelledReservation = result.find((r) => r.reservation.reservationID === 'PNR_HOTEL_CANCELLED');
            expect(cancelledReservation?.isCancelled).toBe(true);
            const activeReservations = result.filter((r) => !r.isCancelled);
            expect(activeReservations).toHaveLength(2);
            expect(activeReservations.some((r) => r.reservation.reservationID === 'PNR_AIR_789')).toBe(true);
            expect(activeReservations.some((r) => r.reservation.reservationID === 'PNR_CAR_789')).toBe(true);
        });

        it('should include PNRs with cancelled bookingStatus and mark them with isCancelled', () => {
            const cancelledByBookingStatus: Pnr = {
                ...carPnr,
                pnrId: 'PNR_CAR_CANCELLED',
                data: {
                    ...carPnr.data,
                    bookingStatus: CONST.PNR_STATUS.VOIDED,
                },
            };

            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [airPnrDirect, cancelledByBookingStatus, hotelPnr],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(3);
            const cancelledReservation = result.find((r) => r.reservation.reservationID === 'PNR_CAR_CANCELLED');
            expect(cancelledReservation?.isCancelled).toBe(true);
            const activeReservations = result.filter((r) => !r.isCancelled);
            expect(activeReservations).toHaveLength(2);
            expect(activeReservations.some((r) => r.reservation.reservationID === 'PNR_AIR_789')).toBe(true);
            expect(activeReservations.some((r) => r.reservation.reservationID === 'PNR_HOTEL_789')).toBe(true);
        });

        it('should include all reservations when all PNRs are cancelled, marking them with isCancelled', () => {
            const cancelledHotelPnr: Pnr = {
                ...hotelPnr,
                data: {
                    ...hotelPnr.data,
                    bookingStatus: CONST.PNR_STATUS.CANCELLED,
                },
            };
            const cancelledCarPnr: Pnr = {
                ...carPnr,
                data: {
                    ...carPnr.data,
                    carPnr: {
                        ...carPnrData,
                        pnrStatus: CONST.PNR_STATUS.VOIDED,
                    },
                },
            };

            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [cancelledHotelPnr, cancelledCarPnr],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(2);
            expect(result.every((r) => r.isCancelled)).toBe(true);
        });
    });

    describe('cityName mapping', () => {
        it('should set hotel cityName to address.locality, not chainName', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [hotelPnr],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(1);

            const hotelReservation = result.at(0)?.reservation;
            expect(hotelReservation?.type).toEqual(CONST.RESERVATION_TYPE.HOTEL);
            expect(hotelReservation?.start?.cityName).toEqual('New York');
            expect(hotelReservation?.end?.cityName).toEqual('New York');
            expect(hotelReservation?.start?.cityName).not.toEqual('Premium Hotels');
        });

        it('should set car cityName to pickup and dropoff location locality', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [carPnr],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(1);

            const carReservation = result.at(0)?.reservation;
            expect(carReservation?.type).toEqual(CONST.RESERVATION_TYPE.CAR);
            expect(carReservation?.start?.cityName).toEqual('Chicago');
            expect(carReservation?.end?.cityName).toEqual('Chicago');
        });

        it('should preserve flight cityName in "CityName, StateCode, CountryName" format', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [airPnrDirect],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(1);

            const flightReservation = result.at(0)?.reservation;
            expect(flightReservation?.type).toEqual(CONST.RESERVATION_TYPE.FLIGHT);
            expect(flightReservation?.start?.cityName).toEqual('Chicago, IL, USA');
            expect(flightReservation?.end?.cityName).toEqual('San Francisco, CA, USA');
        });

        it('should preserve train cityName as clean city name', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [railPnr],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(1);

            const trainReservation = result.at(0)?.reservation;
            expect(trainReservation?.type).toEqual(CONST.RESERVATION_TYPE.TRAIN);
            expect(trainReservation?.start?.cityName).toEqual('City X');
            expect(trainReservation?.end?.cityName).toEqual('City Y');
        });

        it('should set correct cityName for all reservation types in a mixed trip', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: tripWithAllReservations,
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);

            const hotelReservation = result.find((r) => r.reservation.type === CONST.RESERVATION_TYPE.HOTEL);
            expect(hotelReservation?.reservation.start?.cityName).toEqual('New York');

            const carReservation = result.find((r) => r.reservation.type === CONST.RESERVATION_TYPE.CAR);
            expect(carReservation?.reservation.start?.cityName).toEqual('Chicago');
            expect(carReservation?.reservation.end?.cityName).toEqual('Chicago');

            const flightReservations = result.filter((r) => r.reservation.type === CONST.RESERVATION_TYPE.FLIGHT);
            expect(flightReservations.length).toBeGreaterThan(0);
            for (const flight of flightReservations) {
                expect(flight.reservation.start?.cityName).toMatch(/,/);
            }

            const trainReservation = result.find((r) => r.reservation.type === CONST.RESERVATION_TYPE.TRAIN);
            expect(trainReservation?.reservation.start?.cityName).toEqual('City X');
            expect(trainReservation?.reservation.end?.cityName).toEqual('City Y');
        });
    });

    describe('missing booking dates and durations', () => {
        it.each(['departAt', 'arriveAt', 'duration'] as const)('should preserve mixed-trip reservations when rail %s is missing', (field) => {
            // Given a mixed trip with one rail date or duration omitted by the travel provider
            const report = createRandomReport(1, undefined);
            const payload = cloneDeep(tripWithAllReservations);
            const railData = asDefined(payload.pnrs.find((pnr) => pnr.data.railPnr)?.data.railPnr);
            Reflect.deleteProperty(asDefined(railData.legInfos.at(0)), field);

            // When the Home page extracts all reservations from the trip
            const result = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload}});

            // Then other bookings are unchanged and the rail reservation keeps its available details
            const expected = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload: tripWithAllReservations}});
            expect(result).toHaveLength(7);
            expect(result.filter((item) => item.reservation.type !== CONST.RESERVATION_TYPE.TRAIN)).toEqual(
                expected.filter((item) => item.reservation.type !== CONST.RESERVATION_TYPE.TRAIN),
            );
            const railReservation = asDefined(result.find((item) => item.reservation.type === CONST.RESERVATION_TYPE.TRAIN)?.reservation);
            const expectedRail = asDefined(expected.find((item) => item.reservation.type === CONST.RESERVATION_TYPE.TRAIN)?.reservation);
            expect(railReservation).toEqual({
                ...expectedRail,
                start: {...expectedRail.start, date: field === 'departAt' ? '' : expectedRail.start.date},
                end: {...expectedRail.end, date: field === 'arriveAt' ? '' : expectedRail.end.date},
                duration: field === 'duration' ? 0 : expectedRail.duration,
            });
        });

        it('should preserve mixed-trip reservations when a flight duration is missing', () => {
            // Given a mixed trip containing a flight without duration metadata
            const report = createRandomReport(1, undefined);
            const payload = cloneDeep(tripWithAllReservations);
            const airData = asDefined(payload.pnrs.at(0)?.data.airPnr);
            Reflect.deleteProperty(asDefined(asDefined(airData.legs.at(0)).flights.at(0)), 'duration');

            // When the Home page extracts the reservations
            const result = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload}});

            // Then only the missing duration defaults to zero and every booking remains available
            const expected = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload: tripWithAllReservations}});
            expect(result).toEqual(expected.map((item) => (item.reservation.reservationID === airPnrDirect.pnrId ? {...item, reservation: {...item.reservation, duration: 0}} : item)));
        });

        it('should preserve mixed-trip reservations when a car cancellation deadline is missing', () => {
            // Given a car cancellation policy that has text but no deadline
            const report = createRandomReport(1, undefined);
            const payload = cloneDeep(tripWithAllReservations);
            const carData = asDefined(payload.pnrs.find((pnr) => pnr.data.carPnr)?.data.carPnr);
            Reflect.deleteProperty(asDefined(carData.cancellationPolicy), 'deadline');

            // When the Home page extracts the reservations
            const result = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload}});

            // Then the policy text and other bookings are retained without inventing a deadline
            const expected = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload: tripWithAllReservations}});
            expect(result).toEqual(
                expected.map((item) => (item.reservation.type === CONST.RESERVATION_TYPE.CAR ? {...item, reservation: {...item.reservation, cancellationDeadline: null}} : item)),
            );
        });
    });

    describe('optional booking information', () => {
        it.each<{pnr: Pnr; field: string; reservationCount: number; expectedDetails: Record<string, unknown>}>([
            {pnr: airPnrDirect, field: 'airPnr.travelerInfos.0.userId', reservationCount: 7, expectedDetails: {travelerPersonalInfo: {name: '', email: ''}}},
            {pnr: airPnrDirect, field: 'airPnr.travelerInfos.0.tickets', reservationCount: 6, expectedDetails: {}},
            {pnr: airPnrDirect, field: 'airPnr.travelerInfos.0.tickets.0.flightCoupons', reservationCount: 6, expectedDetails: {}},
            {pnr: airPnrDirect, field: 'airPnr.legs.0.flights.0.duration.iso8601', reservationCount: 7, expectedDetails: {duration: 0}},
            {pnr: hotelPnrWithTraveler, field: 'hotelPnr.travelerInfos', reservationCount: 7, expectedDetails: {travelerPersonalInfo: {name: '', email: ''}}},
            {pnr: hotelPnrWithTraveler, field: 'hotelPnr.travelerInfos.0.userId', reservationCount: 7, expectedDetails: {travelerPersonalInfo: {name: '', email: ''}}},
            {pnr: hotelPnr, field: 'hotelPnr.room.cancellationPolicy.deadlineUtc', reservationCount: 7, expectedDetails: {cancellationDeadline: '2023-10-04T15:00:00Z'}},
            {pnr: airPnrDirect, field: 'pnrTravelers.0.personalInfo', reservationCount: 7, expectedDetails: {travelerPersonalInfo: {name: '', email: ''}}},
            {pnr: airPnrDirect, field: 'pnrTravelers.0.personalInfo.name', reservationCount: 7, expectedDetails: {travelerPersonalInfo: {name: '', email: 'john.doe@example.com'}}},
            {pnr: carPnr, field: 'carPnr.cancellationPolicy', reservationCount: 7, expectedDetails: {cancellationPolicy: null, cancellationDeadline: null}},
            {pnr: railPnr, field: 'railPnr.legInfos.0.originInfo', reservationCount: 7, expectedDetails: {start: {longName: undefined, shortName: '', cityName: undefined}}},
            {pnr: railPnr, field: 'railPnr.legInfos.0.destinationInfo', reservationCount: 7, expectedDetails: {end: {longName: undefined, shortName: '', cityName: undefined}}},
            {pnr: railPnr, field: 'railPnr.legInfos.0.duration.iso8601', reservationCount: 7, expectedDetails: {duration: 0}},
            {pnr: railPnr, field: 'railPnr.passengerInfos', reservationCount: 7, expectedDetails: {travelerPersonalInfo: {name: '', email: ''}}},
            {pnr: railPnr, field: 'railPnr.tickets.0.passengerRefs.0', reservationCount: 7, expectedDetails: {travelerPersonalInfo: {name: '', email: ''}}},
            {pnr: railPnr, field: 'railPnr.legInfos.0', reservationCount: 6, expectedDetails: {}},
            {pnr: railPnr, field: 'railPnr.tickets', reservationCount: 6, expectedDetails: {}},
        ])('should preserve available bookings when $field is missing', ({pnr, field, reservationCount, expectedDetails}) => {
            // Given a mixed trip with one optional field omitted from a booking
            const report = createRandomReport(1, undefined);
            const incompletePnr = cloneDeep(pnr);
            unset(incompletePnr.data, field);
            const payload = {...tripWithAllReservations, pnrs: tripWithAllReservations.pnrs.map((item) => (item.pnrId === pnr.pnrId ? incompletePnr : item))};

            // When the Home page and trip room parse the reservations
            const result = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload}});

            // Then only unavailable details are omitted and unrelated reservations stay unchanged
            const expected = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload: tripWithAllReservations}});
            expect(result).toHaveLength(reservationCount);
            expect(result.filter((item) => item.reservation.reservationID !== pnr.pnrId).map((item) => item.reservation)).toEqual(
                expected.filter((item) => item.reservation.reservationID !== pnr.pnrId).map((item) => item.reservation),
            );
            if (reservationCount === 7) {
                expect(result.find((item) => item.reservation.reservationID === pnr.pnrId)?.reservation).toMatchObject(expectedDetails);
            }
        });

        it('should use last confirmed tickets when the current air tickets are missing', () => {
            // Given a cancelled flight whose coupons are available only on its last confirmed tickets
            const report = createRandomReport(1, undefined);
            const pnr = cloneDeep(airPnrDirect);
            const traveler = asDefined(asDefined(pnr.data.airPnr).travelerInfos.at(0));
            traveler.lastConfirmedTickets = traveler.tickets;
            Reflect.deleteProperty(traveler, 'tickets');

            // When the reservations are extracted
            const result = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload: {...basicTripData, pnrs: [pnr]}}});

            // Then the last known flight remains available without changing its details
            expect(result).toEqual(getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload: {...basicTripData, pnrs: [airPnrDirect]}}}));
        });
    });

    describe('getBookingDescription', () => {
        beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

        const toReservationData = (reservations: ReturnType<typeof getAirReservations>): ReservationData[] =>
            reservations.map(({reservation, reservationIndex}, sequenceIndex) => ({reservation, transactionID: '0', reportID: undefined, reservationIndex, sequenceIndex}));

        it('labels a flight that flies back to where it started as a round trip, counting the booking once', () => {
            // Given a booking flying DEN → SFO and back
            const reservations = toReservationData(getAirReservations(airReservationPnrData, airReservationTravelers));

            // When the card describes it, Then it's one round trip rather than two trips
            expect(getBookingDescription(translateLocal, reservations)).toBe('Round trip');
        });

        it('labels a single-leg flight as one way', () => {
            // Given a booking with only the outbound leg
            const reservations = toReservationData(getAirReservations(airReservationPnrData, airReservationTravelers)).filter(({reservation}) => reservation.legId === 0);

            // When the card describes it, Then it's one way
            expect(getBookingDescription(translateLocal, reservations)).toBe('One way');
        });
    });

    describe('rail traveler information', () => {
        it.each<{description: string; passengerInfos: RailPnr['passengerInfos']}>([
            {description: 'passenger entry', passengerInfos: []},
            {description: 'userOrgId', passengerInfos: [{passengerType: ''}]},
            {description: 'userId', passengerInfos: [{passengerType: '', userOrgId: {organizationId: {id: ''}}}]},
        ])('should preserve reservations when the rail $description is missing', ({passengerInfos}) => {
            // Given a mixed trip with incomplete rail passenger data that must not prevent access to other bookings
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {
                tripData: {
                    tripID: 'trip123',
                    payload: {
                        ...tripWithAllReservations,
                        pnrs: [
                            airPnrDirect,
                            airPnrConnecting,
                            {
                                ...railPnr,
                                data: {
                                    ...railPnr.data,
                                    railPnr: {...railPnrData, passengerInfos},
                                },
                            },
                            carPnr,
                            hotelPnr,
                        ],
                    },
                },
            };

            // When the trip reservations are extracted for the Home page
            const result = getReservationsFromTripReport(report, reportNameValuePairs);

            // Then all bookings remain available and only the rail traveler details are omitted
            const expectedReservations = getReservationsFromTripReport(report, {tripData: {tripID: 'trip123', payload: tripWithAllReservations}});
            expect(result).toHaveLength(7);
            expect(result).toEqual(
                expectedReservations.map((reservationData) =>
                    reservationData.reservation.type === CONST.RESERVATION_TYPE.TRAIN
                        ? {...reservationData, reservation: {...reservationData.reservation, travelerPersonalInfo: {name: '', email: ''}}}
                        : reservationData,
                ),
            );
        });

        it('should preserve traveler details when the rail passenger has a matching user ID', () => {
            // Given a rail booking with complete passenger data linked to a known traveler
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {
                tripData: {tripID: 'trip123', payload: {...basicTripData, pnrs: [railPnr]}},
            };

            // When the trip reservations are extracted for the Home page
            const result = getReservationsFromTripReport(report, reportNameValuePairs);

            // Then valid traveler details remain visible alongside the rail reservation
            expect(result).toHaveLength(1);
            expect(result.at(0)?.reservation.travelerPersonalInfo).toEqual({name: 'Smith Alice', email: 'alice.smith@example.com'});
        });
    });

    describe('rail shortName sanitization', () => {
        it('should drop a URN-formatted code from rail shortName', () => {
            const firstLeg = asDefined(railPnrData.legInfos.at(0));
            const railPnrWithUrnCodes: Pnr = {
                ...railPnr,
                data: {
                    ...railPnr.data,
                    railPnr: {
                        ...railPnrData,
                        legInfos: [
                            {
                                ...firstLeg,
                                originInfo: {...asDefined(firstLeg.originInfo), code: 'urn:trainline:public:nloc:at000408'},
                                destinationInfo: {...asDefined(firstLeg.destinationInfo), code: 'urn:trainline:public:nloc:at001685'},
                            },
                            ...railPnrData.legInfos.slice(1),
                        ],
                    },
                },
            };

            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [railPnrWithUrnCodes],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(1);

            const trainReservation = result.at(0)?.reservation;
            expect(trainReservation?.type).toEqual(CONST.RESERVATION_TYPE.TRAIN);
            expect(trainReservation?.start?.shortName).toEqual('');
            expect(trainReservation?.end?.shortName).toEqual('');
        });

        it('should render only longName when shortName is empty (no trailing space, no empty parens)', () => {
            expect(formatTransitLocationLabel({date: '', longName: 'Brockenhurst', shortName: '', cityName: ''})).toEqual('Brockenhurst');
        });

        it('should render longName with parenthesized shortName when both are present', () => {
            expect(formatTransitLocationLabel({date: '', longName: 'Solana Beach station', shortName: 'SOL', cityName: ''})).toEqual('Solana Beach station (SOL)');
        });

        it('should preserve a clean station code in rail shortName', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [railPnr],
                },
            };

            const result = getReservationsFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(1);

            const trainReservation = result.at(0)?.reservation;
            expect(trainReservation?.type).toEqual(CONST.RESERVATION_TYPE.TRAIN);
            expect(trainReservation?.start?.shortName).toEqual('STX');
            expect(trainReservation?.end?.shortName).toEqual('STY');
        });
    });

    describe('hotel cancellation deadline', () => {
        function getHotelCancellationDeadline(cancellationPolicy: HotelPnr['room']['cancellationPolicy'], checkIn: string) {
            const pnr: Pnr = {
                ...hotelPnr,
                data: {
                    ...hotelPnr.data,
                    hotelPnr: {...hotelPnrData, checkInDateTime: {iso8601: checkIn}, room: {...hotelPnrData.room, cancellationPolicy}},
                },
            };
            const result = getReservationsFromTripReport(createRandomReport(1, undefined), {tripData: {tripID: 'trip123', payload: {...basicTripData, pnrs: [pnr]}}});
            return result.at(0)?.reservation.cancellationDeadline;
        }

        afterEach(() => {
            jest.useRealTimers();
        });

        it('should show the deadline Spotnana returns instead of check-in minus the duration', () => {
            // Given a London booking whose deadline is 23:59 two days before check-in, while check-in minus `P1D` would give Oct 20 3:00 PM
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2026-10-01T00:00:00Z'));
            const cancellationDeadline = getHotelCancellationDeadline(
                {
                    policy: 'Free cancellation',
                    deadline: {iso8601: '2026-10-19T23:59:00'},
                    deadlineUtc: {iso8601: '2026-10-19T23:59:00+01:00'},
                    durationBeforeArrivalDeadline: {iso8601: 'P1D'},
                },
                '2026-10-21T15:00:00',
            );

            // When the deadline is formatted for the hotel details page
            const formattedDeadline = DateUtils.getFormattedCancellationDate(cancellationDeadline ?? '', undefined);

            // Then it matches the deadline Spotnana shows, in the hotel's timezone
            expect(cancellationDeadline).toBe('2026-10-19T23:59:00+01:00');
            expect(formattedDeadline).toBe('Monday, Oct 19 11:59 PM, GMT+1');
        });

        it('should fall back to the hotel-local deadline when deadlineUtc has no offset', () => {
            // Given a booking whose deadlineUtc is empty but whose hotel-local deadline is set
            // When the hotel reservation is parsed
            const cancellationDeadline = getHotelCancellationDeadline(
                {
                    policy: 'Free cancellation',
                    deadline: {iso8601: '2026-10-19T23:59:00'},
                    deadlineUtc: {iso8601: ''},
                },
                '2026-10-21T15:00:00',
            );

            // Then the hotel-local deadline is used instead of dropping to the generic policy text
            expect(cancellationDeadline).toBe('2026-10-19T23:59:00');
        });

        it('should prefer the hotel-local deadline when deadlineUtc ends in Z', () => {
            // Given a deadlineUtc normalized to UTC and a hotel-local deadline
            // When the hotel reservation is parsed
            const cancellationDeadline = getHotelCancellationDeadline(
                {
                    policy: 'Free cancellation',
                    deadline: {iso8601: '2026-10-19T23:59:00'},
                    deadlineUtc: {iso8601: '2026-10-19T22:59:00Z'},
                },
                '2026-10-21T15:00:00',
            );

            // Then the hotel-local time is used so it matches what Spotnana shows, not the UTC time
            expect(cancellationDeadline).toBe('2026-10-19T23:59:00');
        });

        it('should fall back to deadlineUtc ending in Z when there is no hotel-local deadline', () => {
            // Given a deadlineUtc normalized to UTC and no hotel-local deadline
            // When the hotel reservation is parsed
            const cancellationDeadline = getHotelCancellationDeadline(
                {
                    policy: 'Free cancellation',
                    deadlineUtc: {iso8601: '2026-10-19T22:59:00Z'},
                },
                '2026-10-21T15:00:00',
            );

            // Then the UTC deadline is still shown rather than dropping to the generic policy text
            expect(cancellationDeadline).toBe('2026-10-19T22:59:00Z');
        });

        it('should not return a deadline for a non-refundable room', () => {
            // Given a non-refundable room that still has deadlines set
            // When the hotel reservation is parsed
            const cancellationDeadline = getHotelCancellationDeadline(
                {
                    policy: CONST.CANCELLATION_POLICY.NON_REFUNDABLE,
                    deadline: {iso8601: '2026-10-19T23:59:00'},
                    deadlineUtc: {iso8601: '2026-10-19T23:59:00+01:00'},
                },
                '2026-10-21T15:00:00',
            );

            // Then no deadline is returned, so the page shows "Non-refundable" instead of "Free cancellation until …"
            expect(cancellationDeadline).toBeUndefined();
        });
    });

    describe('getPNRReservationDataFromTripReport', () => {
        it('should return an empty array when there are no transactions and trip payload', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            const result = getPNRReservationDataFromTripReport(report, reportNameValuePairs, []);
            expect(result).toEqual([]);
        });

        it('should return PNR reservation data from tripPayload', () => {
            const report = createRandomReport(1, undefined);
            const reportNameValuePairs: ReportNameValuePairs = {};
            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: tripWithAllReservations,
            };

            const result = getPNRReservationDataFromTripReport(report, reportNameValuePairs, []);
            expect(result).toHaveLength(5);
            expect(result.at(0)?.pnrID).toEqual('PNR_AIR_789');
            expect(result.at(1)?.pnrID).toEqual('PNR_RAIL_789');
            expect(result.at(2)?.pnrID).toEqual('PNR_CAR_789');
            expect(result.at(3)?.pnrID).toEqual('PNR_HOTEL_789');
            expect(result.at(4)?.pnrID).toEqual('PNR_AIR_CONNECTING_789');

            reportNameValuePairs.tripData = {
                tripID: 'trip123',
                payload: {
                    ...basicTripData,
                    pnrs: [airPnrConnecting],
                },
            };
            const resultWithSingleReservation = getPNRReservationDataFromTripReport(report, reportNameValuePairs, []);

            expect(resultWithSingleReservation).toHaveLength(1);
            expect(resultWithSingleReservation.at(0)?.pnrID).toEqual('PNR_AIR_CONNECTING_789');
            expect(resultWithSingleReservation.at(0)?.reservations).toHaveLength(3);

            const pnrReservation = resultWithSingleReservation.at(0);

            // Test the order of reservations
            expect(pnrReservation?.reservations.at(0)?.reservation?.start?.shortName).toEqual('EWR');
            expect(pnrReservation?.reservations.at(0)?.reservation?.end?.shortName).toEqual('LAX');
            expect(pnrReservation?.reservations.at(1)?.reservation?.start?.shortName).toEqual('LAX');
            expect(pnrReservation?.reservations.at(1)?.reservation?.end?.shortName).toEqual('MSP');
            expect(pnrReservation?.reservations.at(2)?.reservation?.start?.shortName).toEqual('MSP');
            expect(pnrReservation?.reservations.at(2)?.reservation?.end?.shortName).toEqual('EWR');
        });
    });

    describe('isPnrCancelled', () => {
        it('should return true for hotel PNR with CANCELLED pnrStatus', () => {
            const cancelledHotel: Pnr = {
                ...hotelPnr,
                data: {
                    ...hotelPnr.data,
                    hotelPnr: {
                        ...hotelPnrData,
                        pnrStatus: CONST.PNR_STATUS.CANCELLED,
                    },
                },
            };
            expect(isPnrCancelled(cancelledHotel)).toBe(true);
        });

        it('should return true for hotel PNR with VOIDED pnrStatus', () => {
            const voidedHotel: Pnr = {
                ...hotelPnr,
                data: {
                    ...hotelPnr.data,
                    hotelPnr: {
                        ...hotelPnrData,
                        pnrStatus: CONST.PNR_STATUS.VOIDED,
                    },
                },
            };
            expect(isPnrCancelled(voidedHotel)).toBe(true);
        });

        it('should return false for hotel PNR with active status', () => {
            const activeHotel: Pnr = {
                ...hotelPnr,
                data: {
                    ...hotelPnr.data,
                    hotelPnr: {
                        ...hotelPnrData,
                        pnrStatus: 'CONFIRMED',
                    },
                },
            };
            expect(isPnrCancelled(activeHotel)).toBe(false);
        });

        it('should return true for car PNR with CANCELLED pnrStatus', () => {
            const cancelledCar: Pnr = {
                ...carPnr,
                data: {
                    ...carPnr.data,
                    carPnr: {
                        ...carPnrData,
                        pnrStatus: CONST.PNR_STATUS.CANCELLED,
                    },
                },
            };
            expect(isPnrCancelled(cancelledCar)).toBe(true);
        });

        it('should return true for air PNR where all legs are cancelled', () => {
            const cancelledAir: Pnr = {
                ...airPnrDirect,
                data: {
                    ...airPnrDirect.data,
                    airPnr: {
                        ...directAirPnrData,
                        legs: directAirPnrData.legs.map((leg) => ({
                            ...leg,
                            legStatus: CONST.LEG_STATUS.CANCELLED,
                        })),
                    },
                },
            };
            expect(isPnrCancelled(cancelledAir)).toBe(true);
        });

        it('should return false for air PNR where only some legs are cancelled', () => {
            const partiallyCancelledAir: Pnr = {
                ...airPnrConnecting,
                data: {
                    ...airPnrConnecting.data,
                    airPnr: {
                        ...connectingAirPnrData,
                        legs: connectingAirPnrData.legs.map((leg, index) => ({
                            ...leg,
                            legStatus: index === 0 ? CONST.LEG_STATUS.CANCELLED : 'CONFIRMED_STATUS',
                        })),
                    },
                },
            };
            expect(isPnrCancelled(partiallyCancelledAir)).toBe(false);
        });

        it('should return true for rail PNR with both journeys cancelled', () => {
            const cancelledRail: Pnr = {
                ...railPnr,
                data: {
                    ...railPnr.data,
                    railPnr: {
                        ...railPnrData,
                        outwardJourney: {
                            ...railPnrData.outwardJourney,
                            journeyStatus: CONST.PNR_STATUS.CANCELLED,
                        },
                        inwardJourney: {
                            ...railInwardJourney,
                            journeyStatus: CONST.PNR_STATUS.CANCELLED,
                        },
                    },
                },
            };
            expect(isPnrCancelled(cancelledRail)).toBe(true);
        });

        it('should return false for rail PNR with only one journey cancelled', () => {
            const partialRail: Pnr = {
                ...railPnr,
                data: {
                    ...railPnr.data,
                    railPnr: {
                        ...railPnrData,
                        outwardJourney: {
                            ...railPnrData.outwardJourney,
                            journeyStatus: CONST.PNR_STATUS.CANCELLED,
                        },
                        inwardJourney: {
                            ...railInwardJourney,
                            journeyStatus: 'CONFIRMED',
                        },
                    },
                },
            };
            expect(isPnrCancelled(partialRail)).toBe(false);
        });

        it('should return true when top-level bookingStatus is CANCELLED', () => {
            const cancelledByBookingStatus: Pnr = {
                ...hotelPnr,
                data: {
                    ...hotelPnr.data,
                    bookingStatus: CONST.PNR_STATUS.CANCELLED,
                    hotelPnr: {
                        ...hotelPnrData,
                        pnrStatus: 'CONFIRMED',
                    },
                },
            };
            expect(isPnrCancelled(cancelledByBookingStatus)).toBe(true);
        });

        it('should return true when top-level bookingStatus is VOIDED', () => {
            const voidedByBookingStatus: Pnr = {
                ...carPnr,
                data: {
                    ...carPnr.data,
                    bookingStatus: CONST.PNR_STATUS.VOIDED,
                },
            };
            expect(isPnrCancelled(voidedByBookingStatus)).toBe(true);
        });

        it('should return false for PNR with no cancellation indicators', () => {
            expect(isPnrCancelled(hotelPnr)).toBe(false);
            expect(isPnrCancelled(carPnr)).toBe(false);
            expect(isPnrCancelled(airPnrDirect)).toBe(false);
            expect(isPnrCancelled(railPnr)).toBe(false);
        });

        it('should not crash when rail PNR has undefined inwardJourney (one-way trip)', () => {
            const oneWayRail: Pnr = {
                ...railPnr,
                data: {
                    ...railPnr.data,
                    railPnr: {
                        ...railPnrData,
                        inwardJourney: undefined,
                    },
                },
            };
            expect(isPnrCancelled(oneWayRail)).toBe(false);
        });

        it('should return true when rail PNR has undefined inwardJourney and outwardJourney is cancelled', () => {
            const cancelledOneWayRail: Pnr = {
                ...railPnr,
                data: {
                    ...railPnr.data,
                    railPnr: {
                        ...railPnrData,
                        inwardJourney: undefined,
                        outwardJourney: {
                            ...railPnrData.outwardJourney,
                            journeyStatus: CONST.PNR_STATUS.CANCELLED,
                        },
                    },
                },
            };
            expect(isPnrCancelled(cancelledOneWayRail)).toBe(true);
        });
    });

    describe('getReservationDetailsFromSequence', () => {
        // Icons don't affect the layover logic under test, so each one is a placeholder image source.
        const icons: Parameters<typeof getReservationDetailsFromSequence>[0] = {
            Plane: 1,
            PlaneCircleSlash: 1,
            Bed: 1,
            BedCircleSlash: 1,
            CarWithKey: 1,
            CarCircleSlash: 1,
            Train: 1,
            TrainCircleSlash: 1,
            Luggage: 1,
        };

        const buildFlight = (reservationID: string, legId: number, startDate: string, endDate: string): Reservation => ({
            type: CONST.RESERVATION_TYPE.FLIGHT,
            reservationID,
            legId,
            start: {date: startDate},
            end: {date: endDate},
        });

        // Mirrors a round trip with a hotel stay in between: outbound flight, hotel, then a direct return flight.
        const outboundFlight = buildFlight('2333585128', 0, '2026-11-17T14:10:00', '2026-11-17T17:25:00');
        const hotel: Reservation = {
            type: CONST.RESERVATION_TYPE.HOTEL,
            reservationID: '5453124981',
            start: {date: '2026-11-17T15:00:00'},
            end: {date: '2026-11-20T12:00:00'},
        };
        const returnFlight = buildFlight('2333585128', 1, '2026-11-20T18:10:00', '2026-11-20T19:55:00');

        const toReservationData = (reservations: Reservation[]): ReservationData[] =>
            reservations.map((reservation, index) => ({
                reservation,
                transactionID: '1',
                reportID: '1',
                reservationIndex: index,
                sequenceIndex: index,
            }));

        it('does not treat a hotel stay before a flight as a layover', () => {
            // Given a round trip where the reservation right before the return flight is a hotel stay, not a flight
            const tripReservations = toReservationData([outboundFlight, hotel, returnFlight]);

            // When the details of the return flight are computed
            const {reservation, previousConnectingFlight} = getReservationDetailsFromSequence(icons, tripReservations, 2);

            // Then no layover is shown, because a hotel stay is not a connecting flight
            expect(reservation).toBe(returnFlight);
            expect(previousConnectingFlight).toBeUndefined();
        });

        it('does not treat the flight from a previous leg as a layover', () => {
            // Given the outbound (leg 0) and return (leg 1) flights of the same booking placed next to each other
            const tripReservations = toReservationData([outboundFlight, returnFlight]);

            // When the details of the return flight are computed
            const {previousConnectingFlight} = getReservationDetailsFromSequence(icons, tripReservations, 1);

            // Then no layover is shown, because the time between two legs is a stay at the destination, not a connection
            expect(previousConnectingFlight).toBeUndefined();
        });

        it('does not treat a flight from a different PNR with the same leg index as a layover', () => {
            // Given a flight from another booking that shares leg index 0 and departs just before the outbound flight
            const otherBookingFlight = buildFlight('9999999999', 0, '2026-11-17T08:00:00', '2026-11-17T10:00:00');
            const tripReservations = toReservationData([otherBookingFlight, outboundFlight]);

            // When the details of the outbound flight are computed
            const {previousConnectingFlight} = getReservationDetailsFromSequence(icons, tripReservations, 1);

            // Then no layover is shown, because flights from separate bookings are not connections of the same leg
            expect(previousConnectingFlight).toBeUndefined();
        });

        it('returns the previous flight when it is a connection in the same leg', () => {
            // Given two segments of the same booking and the same leg, with a two-hour gap between them
            const firstSegment = buildFlight('2333585128', 0, '2026-11-17T08:00:00', '2026-11-17T10:00:00');
            const connectingSegment = buildFlight('2333585128', 0, '2026-11-17T12:00:00', '2026-11-17T14:00:00');
            const tripReservations = toReservationData([firstSegment, connectingSegment]);

            // When the details of the second segment are computed
            const {previousConnectingFlight} = getReservationDetailsFromSequence(icons, tripReservations, 1);

            // Then the first segment is returned so the layover between them can be shown
            expect(previousConnectingFlight).toBe(firstSegment);
        });

        it('returns the closest earlier flight of the same leg when other reservations sit in between', () => {
            // Given three segments of the same leg, with an overnight hotel between the second and third segments
            const firstSegment = buildFlight('2333585128', 0, '2026-11-17T08:00:00', '2026-11-17T10:00:00');
            const secondSegment = buildFlight('2333585128', 0, '2026-11-17T12:00:00', '2026-11-17T20:00:00');
            const overnightHotel: Reservation = {
                type: CONST.RESERVATION_TYPE.HOTEL,
                reservationID: '5453124981',
                start: {date: '2026-11-17T21:00:00'},
                end: {date: '2026-11-18T06:00:00'},
            };
            const thirdSegment = buildFlight('2333585128', 0, '2026-11-18T09:00:00', '2026-11-18T11:00:00');
            const tripReservations = toReservationData([firstSegment, secondSegment, overnightHotel, thirdSegment]);

            // When the details of the third segment are computed
            const {previousConnectingFlight} = getReservationDetailsFromSequence(icons, tripReservations, 3);

            // Then the second segment is returned, because it is the closest earlier flight in the same leg, even with the hotel in between
            expect(previousConnectingFlight).toBe(secondSegment);
        });
    });
});
