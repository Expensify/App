import {renderHook, waitFor} from '@testing-library/react-native';

import useUpcomingTravelReservations from '@pages/home/UpcomingTravelSection/useUpcomingTravelReservations';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportNameValuePairs} from '@src/types/onyx';
import type {Pnr, PnrData, PnrTraveler} from '@src/types/onyx/TripData';

import unset from 'lodash/unset';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

function daysFromNow(days: number, hours = 12): string {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hours, 0, 0, 0);
    return date.toISOString();
}

function makePnrTraveler(userId: string, family1: string, given: string, email: string): PnrTraveler {
    return {
        userId: {id: userId},
        personalInfo: {
            name: {family1, given, middle: '', family2: '', preferred: ''},
            email,
            addresses: [],
            phoneNumbers: [],
        },
        travelerInfo: {},
        loyalties: [],
        persona: '',
        businessInfo: {companySpecifiedAttributes: []},
        tier: '',
    };
}

const basePnrData: Omit<PnrData, 'airPnr' | 'hotelPnr' | 'carPnr' | 'railPnr' | 'limoPnr' | 'miscPnr' | 'pnrTravelers' | 'additionalMetadata'> = {
    version: 0,
    travelers: [],
    transactions: [],
    customFields: [],
    tripId: '',
    suspendReason: '',
    totalFareAmount: {
        base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: ''},
        tax: {amount: 0},
    },
};

function makeAirPnr(pnrId: string, departureISO: string, arrivalISO: string, origin = 'ORD', destination = 'SFO'): Pnr {
    return {
        pnrId,
        data: {
            ...basePnrData,
            airPnr: {
                legs: [
                    {
                        flights: [
                            {
                                origin,
                                destination,
                                departureDateTime: {iso8601: departureISO},
                                arrivalDateTime: {iso8601: arrivalISO},
                                marketing: {airlineCode: 'UA', num: '456'},
                                operating: {airlineCode: 'UA', num: '456'},
                                operatingAirlineName: 'United Airlines',
                                vendorConfirmationNumber: 'CONF123',
                                cabin: 'Economy',
                                duration: {iso8601: 'PT3H'},
                                amenities: [],
                                arrivalGate: {gate: '', terminal: ''},
                                bookingCode: '',
                                co2EmissionDetail: {averageEmissionValue: 0, emissionValue: 0, flightDistanceKm: 0, isApproximate: false},
                                departureGate: {gate: '', terminal: ''},
                                distance: {length: 0, unit: ''},
                                equipment: {code: '', name: '', type: ''},
                                flightId: '',
                                flightIndex: 0,
                                flightStatus: '',
                                flightWaiverCodes: [],
                                hiddenStops: [],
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
                travelerInfos: [
                    {
                        tickets: [
                            {
                                flightCoupons: [{legIdx: 0, flightIdx: 0, status: 'CONFIRMED'}],
                                amount: {
                                    base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                    tax: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                },
                                ancillaries: [],
                                commission: {amount: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []}, percent: 0},
                                conjunctionTicketSuffix: [],
                                exchangePolicy: {isCat16: false, isConditional: false, isExchangeable: false},
                                fareCalculation: '',
                                iataNumber: '',
                                issuedDateTime: {iso8601: ''},
                                paymentDetails: [],
                                pcc: '',
                                publishedFare: {
                                    base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                    tax: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                },
                                refundPolicy: {isCat16: false, isConditional: false, isRefundable: false, isRefundableByObt: false},
                                status: '',
                                taxBreakdown: {tax: []},
                                ticketIncompleteReasons: [],
                                ticketNumber: '',
                                ticketSettlement: '',
                                ticketType: '',
                                validatingAirlineCode: '',
                                vendorCancellationId: '',
                            },
                        ],
                        userId: {id: 'user123'},
                        airVendorCancellationInfo: {airVendorCancellationObjects: []},
                        appliedCredits: [],
                        boardingPass: [],
                        booking: {
                            itinerary: {
                                fareComponents: [],
                                flightFareBreakup: [],
                                otherAncillaryFares: [],
                                totalFare: {
                                    base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                    tax: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                },
                                totalFlightsFare: {
                                    base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                    tax: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                                },
                            },
                            luggageDetails: [],
                            otherAncillaries: [],
                            otherCharges: [],
                            seats: [],
                        },
                        paxType: '',
                        specialServiceRequestInfos: [],
                        travelerIdx: 0,
                    },
                ],
                airPnrRemarks: [],
                automatedCancellationInfo: {supportedCancellations: []},
                automatedExchangeInfo: {supportedExchanges: []},
                bookingMetadata: {fareStatistics: {statisticsItems: []}},
                otherServiceInfos: [],
                holdDeadline: {holdDeadline: {}},
                airPriceOptimizationMetadata: {
                    oldTickets: [],
                    newTickets: [],
                    oldPnrId: '',
                    newPnrId: '',
                    oldPrice: {otherCoinage: []},
                    newPrice: {otherCoinage: []},
                    priceDrop: {otherCoinage: []},
                    penaltyPrice: {otherCoinage: []},
                },
                disruptedFlightDetails: [],
            },
            pnrTravelers: [makePnrTraveler('user123', 'Doe', 'John', 'john@example.com')],
            additionalMetadata: {
                airportInfo: [
                    {
                        airportCode: origin,
                        airportName: `${origin} Airport`,
                        cityName: origin === 'ORD' ? 'Chicago' : origin,
                        stateCode: 'IL',
                        countryName: 'USA',
                        countryCode: '',
                        zoneName: '',
                    },
                    {
                        airportCode: destination,
                        airportName: `${destination} Airport`,
                        cityName: destination === 'SFO' ? 'San Francisco' : destination,
                        stateCode: 'CA',
                        countryName: 'USA',
                        countryCode: '',
                        zoneName: '',
                    },
                ],
                airlineInfo: [{airlineCode: 'UA', airlineName: 'United Airlines'}],
            },
        },
    };
}

function makeHotelPnr(pnrId: string, checkInISO: string, checkOutISO: string): Pnr {
    return {
        pnrId,
        data: {
            ...basePnrData,
            hotelPnr: {
                checkInDateTime: {iso8601: checkInISO},
                checkOutDateTime: {iso8601: checkOutISO},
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
                    coordinates: {latitude: 0, longitude: 0},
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
                numberOfRooms: 1,
                room: {
                    roomName: 'Deluxe Suite',
                    cancellationPolicy: {policy: 'Non-refundable', deadline: {iso8601: checkInISO}, deadlineUtc: {iso8601: ''}},
                    additionalAmenities: [],
                    additionalDetails: [],
                    amenities: [],
                    bedCount: 0,
                    bedType: '',
                    guaranteeType: '',
                    imageSets: [],
                    meals: {mealPlan: '', mealsIncluded: []},
                    rateInfo: {
                        isFopModifiable: false,
                        isModifiable: false,
                        nightlyRate: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                        nightlyRates: [],
                        postpaidRate: {
                            base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                            extras: [],
                            includesCommission: false,
                            tax: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                        },
                        prepaidRate: {
                            base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                            extras: [],
                            includesCommission: false,
                            tax: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                        },
                        rateCode: '',
                        rateType: '',
                        totalRate: {
                            base: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                            commission: {amount: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []}, percent: 0},
                            extras: [],
                            includesCommission: false,
                            tax: {amount: 0, convertedAmount: 0, convertedCurrency: '', currencyCode: '', otherCoinage: []},
                            taxBreakdown: {tax: []},
                            transactionDate: {iso8601: ''},
                        },
                    },
                    roomInfo: {roomType: '', roomTypeCode: '', typeClassDescription: ''},
                },
                vendorConfirmationNumber: 'HOTEL123',
                hotelSpecialRequests: {accessibleFeatures: [], additionalNote: '', flightNumber: '', roomFeatures: [], roomLocations: []},
                occupancy: [],
                payment: {description: '', paymentType: ''},
                pnrStatus: '',
                preferences: [],
                preferredType: [],
                sortingPriority: 0,
                sourceStatus: '',
                travelerInfos: [],
                vendorCancellationId: '',
                vendorReferenceId: '',
            },
            pnrTravelers: [makePnrTraveler('user200', 'Johnson', 'Emily', 'emily@example.com')],
            additionalMetadata: {airportInfo: [], airlineInfo: []},
        },
    };
}

function makeRailPnr(pnrId: string, departISO: string, arriveISO: string): Pnr {
    const emptyStationInfo = {
        cityCode: '',
        continentCode: '',
        countryCode: '',
        latLong: {latitude: 0, longitude: 0},
        localCode: '',
        sourceRefInfos: [],
        stateCode: '',
        stationType: '',
        timeZone: '',
    };
    return {
        pnrId,
        data: {
            ...basePnrData,
            railPnr: {
                legInfos: [
                    {
                        originInfo: {name: 'Station X', cityName: 'City X', code: 'STX', ...emptyStationInfo},
                        destinationInfo: {name: 'Station Y', cityName: 'City Y', code: 'STY', ...emptyStationInfo},
                        departAt: {iso8601: departISO},
                        arriveAt: {iso8601: arriveISO},
                        duration: {iso8601: 'PT4H'},
                        allocatedSpaces: [{seatNumber: '12A', coachNumber: 'C1'}],
                        vendorName: 'Amtrak',
                        vehicle: {carrierName: 'Amtrak', timetableId: '12345', transportName: '', type: ''},
                        ticketNumber: 'RAIL12345',
                        amenities: [],
                        arriveAtLocal: {iso8601: ''},
                        carrierConfirmationNumber: '',
                        co2EmissionGramsPerPassenger: 0,
                        departAtLocal: {iso8601: ''},
                        destination: '',
                        distance: {length: 0, unit: ''},
                        fareType: '',
                        legId: '',
                        origin: '',
                        railFareType: {description: '', fareDetails: [], fareSummary: ''},
                        seatPreferenceSelection: {carriageType: '', deckType: '', direction: '', facilities: [], positionType: '', seatLocationType: '', seatType: ''},
                        travelClass: '',
                        travelerRailInfo: [],
                    },
                ],
                tickets: [{passengerRefs: [0], legs: [0]}],
                passengerInfos: [{userOrgId: {userId: {id: 'user456'}, organizationId: {id: ''}}, passengerType: ''}],
                inwardJourney: {journeyStatus: '', legs: [], co2EmissionDetails: {}, sortingPriority: 0, fareComposition: '', userFacingStatus: ''},
                outwardJourney: {journeyStatus: '', legs: [], co2EmissionDetails: {}, sortingPriority: 0, fareComposition: '', userFacingStatus: ''},
                rate: {
                    base: {otherCoinage: []},
                    extras: [],
                    refund: {otherCoinage: []},
                    tax: {otherCoinage: []},
                    commission: {},
                    includesCommission: false,
                    taxBreakdown: {tax: []},
                    transactionDate: {},
                    refundInfo: {},
                },
                rateMetadata: {negotiatedRateType: '', publishedRate: {}, tmcNegotiatedRate: {}, corporateNegotiatedRate: {}},
                paymentMode: '',
                sections: [],
                ticketDetails: [],
                type: '',
                vendorConfirmationNumber: '',
                itineraryId: '',
                ancillaries: [],
                termsAndConditions: {conditions: []},
                exchangeInfo: {exchangeType: '', relatedSectionInfo: {newSectionIndexes: [], oldSectionIndexes: []}},
                previousItinerary: {
                    type: '',
                    outwardJourney: {legs: []},
                    inwardJourney: {legs: []},
                    legInfos: [],
                    sections: [],
                    deliveryOption: '',
                    sourceReference: '',
                    rate: {extras: [], commission: {}, taxBreakdown: {}, refundInfo: {}},
                },
            },
            pnrTravelers: [makePnrTraveler('user456', 'Smith', 'Alice', 'alice@example.com')],
            additionalMetadata: {airportInfo: [], airlineInfo: []},
        },
    };
}

const TEST_ACCOUNT_ID = 12345;
const TEST_USER_EMAIL = 'test@example.com';
const OTHER_USER_EMAIL = 'other@example.com';

function makeTripRoomReport(reportID: string, ownerAccountID: number = TEST_ACCOUNT_ID): Report {
    return {
        reportID,
        ownerAccountID,
        type: CONST.REPORT.TYPE.CHAT,
        chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
        reportName: `Trip ${reportID}`,
        policyID: 'policy1',
    } as Report;
}

function makeTraveler(email?: string): NonNullable<PnrData['travelers']>[number] {
    return {
        travelerPersonalInfo: {loyaltyInfos: []},
        user: email ? {email, addresses: [], identityDocs: [], paymentInfos: [], phoneNumbers: []} : undefined,
        userBusinessInfo: {phoneNumbers: [], designatedApproverInfos: [], designatedApproverUserIds: []},
        userOrgId: {},
        persona: '',
        isActive: true,
        tier: '',
        adhocUserInfo: {},
        externalId: '',
    };
}

function makeTripRoomReportNameValuePairs(reportID: string, pnrs: Pnr[], travelerEmail = TEST_USER_EMAIL): ReportNameValuePairs {
    return {
        tripData: {
            tripID: `trip-${reportID}`,
            payload: {
                pnrs: pnrs.map((pnr) => ({
                    ...pnr,
                    data: {
                        ...pnr.data,
                        travelers: [makeTraveler(travelerEmail)],
                    },
                })),
            },
        },
    };
}

describe('useUpcomingTravelReservations', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: TEST_USER_EMAIL});
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('should return empty array when no reports exist', async () => {
        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should return empty array when all reservations are in the past', async () => {
        const pastFlight = makeAirPnr('PNR_PAST', daysFromNow(-3), daysFromNow(-3, 15));
        const tripRoom = makeTripRoomReport('100');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}100`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}100`, makeTripRoomReportNameValuePairs('100', [pastFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should return empty array when all reservations are more than 7 days away', async () => {
        const farFlight = makeAirPnr('PNR_FAR', daysFromNow(10), daysFromNow(10, 15));
        const tripRoom = makeTripRoomReport('101');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}101`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}101`, makeTripRoomReportNameValuePairs('101', [farFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should return reservation departing within 7 days', async () => {
        const upcomingFlight = makeAirPnr('PNR_UPCOMING', daysFromNow(3), daysFromNow(3, 15));
        const tripRoom = makeTripRoomReport('102');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}102`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}102`, makeTripRoomReportNameValuePairs('102', [upcomingFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(1);
        });
        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_UPCOMING');
        expect(result.current.at(0)?.reservation.type).toBe(CONST.RESERVATION_TYPE.FLIGHT);
        expect(result.current.at(0)?.reportID).toBe('102');
    });

    it('should exclude cancelled reservations', async () => {
        const cancelledFlight = makeAirPnr('PNR_CANCELLED', daysFromNow(3), daysFromNow(3, 15));
        const firstLeg = cancelledFlight.data.airPnr?.legs.at(0);
        if (firstLeg) {
            firstLeg.legStatus = CONST.LEG_STATUS.CANCELLED;
        }
        const tripRoom = makeTripRoomReport('103');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}103`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}103`, makeTripRoomReportNameValuePairs('103', [cancelledFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should exclude reservation that departed yesterday', async () => {
        const pastFlight = makeAirPnr('PNR_JUST_PASSED', daysFromNow(-1, 22), daysFromNow(-1, 23));
        const upcomingFlight = makeAirPnr('PNR_LATER_TODAY', daysFromNow(1), daysFromNow(1, 15));
        const tripRoom = makeTripRoomReport('105');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}105`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}105`, makeTripRoomReportNameValuePairs('105', [pastFlight, upcomingFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(1);
        });
        expect(result.current.find((r) => r.reservation.reservationID === 'PNR_JUST_PASSED')).toBeUndefined();
        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_LATER_TODAY');
    });

    it('should sort reservations by start date ascending', async () => {
        const flight1 = makeAirPnr('PNR_DAY5', daysFromNow(5), daysFromNow(5, 15));
        const flight2 = makeAirPnr('PNR_DAY1', daysFromNow(1), daysFromNow(1, 15));
        const flight3 = makeAirPnr('PNR_DAY3', daysFromNow(3), daysFromNow(3, 15));

        const tripRoom1 = makeTripRoomReport('200');
        const tripRoom2 = makeTripRoomReport('201');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}200`, tripRoom1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}201`, tripRoom2);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}200`, makeTripRoomReportNameValuePairs('200', [flight1, flight3]));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}201`, makeTripRoomReportNameValuePairs('201', [flight2]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(3);
        });
        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_DAY1');
        expect(result.current.at(1)?.reservation.reservationID).toBe('PNR_DAY3');
        expect(result.current.at(2)?.reservation.reservationID).toBe('PNR_DAY5');
    });

    it('should handle mixed reservation types (flight, hotel, rail)', async () => {
        const flight = makeAirPnr('PNR_FLIGHT_MIX', daysFromNow(2), daysFromNow(2, 15));
        const hotel = makeHotelPnr('PNR_HOTEL_MIX', daysFromNow(4), daysFromNow(6));
        const rail = makeRailPnr('PNR_RAIL_MIX', daysFromNow(1), daysFromNow(1, 16));

        const tripRoom = makeTripRoomReport('400');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}400`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}400`, makeTripRoomReportNameValuePairs('400', [flight, hotel, rail]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(3);
        });

        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_RAIL_MIX');
        expect(result.current.at(0)?.reservation.type).toBe(CONST.RESERVATION_TYPE.TRAIN);

        expect(result.current.at(1)?.reservation.reservationID).toBe('PNR_FLIGHT_MIX');
        expect(result.current.at(1)?.reservation.type).toBe(CONST.RESERVATION_TYPE.FLIGHT);

        expect(result.current.at(2)?.reservation.reservationID).toBe('PNR_HOTEL_MIX');
        expect(result.current.at(2)?.reservation.type).toBe(CONST.RESERVATION_TYPE.HOTEL);
    });

    it('should aggregate reservations across multiple trip rooms', async () => {
        const flight1 = makeAirPnr('PNR_TRIP1', daysFromNow(4), daysFromNow(4, 15));
        const flight2 = makeAirPnr('PNR_TRIP2', daysFromNow(2), daysFromNow(2, 15));

        const tripRoom1 = makeTripRoomReport('500');
        const tripRoom2 = makeTripRoomReport('501');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}500`, tripRoom1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}501`, tripRoom2);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}500`, makeTripRoomReportNameValuePairs('500', [flight1]));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}501`, makeTripRoomReportNameValuePairs('501', [flight2]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(2);
        });
        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_TRIP2');
        expect(result.current.at(0)?.reportID).toBe('501');
        expect(result.current.at(1)?.reservation.reservationID).toBe('PNR_TRIP1');
        expect(result.current.at(1)?.reportID).toBe('500');
    });

    it('should exclude trips owned by other users', async () => {
        const flight = makeAirPnr('PNR_OTHER', daysFromNow(2), daysFromNow(2, 15));
        const tripRoom = makeTripRoomReport('600', 99999);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}600`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}600`, makeTripRoomReportNameValuePairs('600', [flight], OTHER_USER_EMAIL));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should show only the current user trips when mixed with other users trips', async () => {
        const ownFlight = makeAirPnr('PNR_OWN', daysFromNow(3), daysFromNow(3, 15));
        const otherFlight = makeAirPnr('PNR_OTHER_MIX', daysFromNow(2), daysFromNow(2, 15));

        const ownTripRoom = makeTripRoomReport('700', TEST_ACCOUNT_ID);
        const otherTripRoom = makeTripRoomReport('701', 88888);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}700`, ownTripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}701`, otherTripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}700`, makeTripRoomReportNameValuePairs('700', [ownFlight]));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}701`, makeTripRoomReportNameValuePairs('701', [otherFlight], OTHER_USER_EMAIL));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(1);
        });
        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_OWN');
        expect(result.current.at(0)?.reportID).toBe('700');
    });

    it('should exclude trips without the current user as a traveler', async () => {
        const flight = makeAirPnr('PNR_NO_OWNER', daysFromNow(2), daysFromNow(2, 15));
        const tripRoom = {
            reportID: '800',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
            reportName: 'Trip 800',
            policyID: 'policy1',
        } as Report;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}800`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}800`, makeTripRoomReportNameValuePairs('800', [flight], OTHER_USER_EMAIL));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should exclude trips with travelers missing user details', async () => {
        const flight = makeAirPnr('PNR_MISSING_USER', daysFromNow(2), daysFromNow(2, 15));
        const tripRoom = makeTripRoomReport('850');
        const tripReportNameValuePairs = makeTripRoomReportNameValuePairs('850', [flight]);
        const firstPnr = tripReportNameValuePairs.tripData?.payload?.pnrs.at(0);

        if (firstPnr) {
            firstPnr.data.travelers = [makeTraveler()];
        }

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}850`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}850`, tripReportNameValuePairs);
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it.each(['travelers', 'travelers.0.user', 'airPnr.legs.0.flights.0.departureDateTime', 'airPnr.legs.0.flights.0.duration'])('should tolerate missing %s', async (field) => {
        // Given an incomplete booking and a valid upcoming booking in separate trip rooms
        const validPnr = makeAirPnr('PNR_VALID', daysFromNow(2), daysFromNow(2, 15));
        const incompletePnr = makeAirPnr('PNR_INCOMPLETE', daysFromNow(1), daysFromNow(1, 15));
        const incompleteTrip = makeTripRoomReportNameValuePairs('851', [incompletePnr]);
        const incompleteData = incompleteTrip.tripData?.payload?.pnrs.at(0)?.data;
        expect(incompleteData).toBeDefined();
        unset(incompleteData, field);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}851`, makeTripRoomReport('851'));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}852`, makeTripRoomReport('852'));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}851`, incompleteTrip);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}852`, makeTripRoomReportNameValuePairs('852', [validPnr]));
        await waitForBatchedUpdates();

        // When the Home page selects upcoming travel using the actual Onyx data and reservation parser
        const {result} = renderHook(() => useUpcomingTravelReservations());

        // Then the valid booking stays visible, and missing durations do not hide otherwise valid bookings
        await waitFor(() => {
            expect(result.current).toHaveLength(field.endsWith('duration') ? 2 : 1);
        });
        expect(result.current.find((item) => item.reservation.reservationID === validPnr.pnrId)).toBeDefined();
        const incompleteBooking = result.current.find((item) => item.reservation.reservationID === incompletePnr.pnrId);
        if (field.endsWith('duration')) {
            expect(incompleteBooking?.reservation.duration).toBe(0);
        } else {
            expect(incompleteBooking).toBeUndefined();
        }
    });

    it('should return empty when all trips belong to other users', async () => {
        const flight1 = makeAirPnr('PNR_OTHER_A', daysFromNow(1), daysFromNow(1, 15));
        const flight2 = makeAirPnr('PNR_OTHER_B', daysFromNow(3), daysFromNow(3, 15));
        const flight3 = makeAirPnr('PNR_OTHER_C', daysFromNow(5), daysFromNow(5, 15));

        const tripRoom1 = makeTripRoomReport('900', 11111);
        const tripRoom2 = makeTripRoomReport('901', 22222);
        const tripRoom3 = makeTripRoomReport('902', 33333);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}900`, tripRoom1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}901`, tripRoom2);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}902`, tripRoom3);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}900`, makeTripRoomReportNameValuePairs('900', [flight1], OTHER_USER_EMAIL));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}901`, makeTripRoomReportNameValuePairs('901', [flight2], OTHER_USER_EMAIL));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}902`, makeTripRoomReportNameValuePairs('902', [flight3], OTHER_USER_EMAIL));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should skip reservations with invalid start date and keep valid ones', async () => {
        const invalidFlight = makeAirPnr('PNR_INVALID', 'not-a-date', 'not-a-date');
        const validFlight = makeAirPnr('PNR_VALID', daysFromNow(2), daysFromNow(2, 15));
        const tripRoom = makeTripRoomReport('1000');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1000`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1000`, makeTripRoomReportNameValuePairs('1000', [invalidFlight, validFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(1);
        });
        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_VALID');
    });

    it('should return empty array when all reservations have invalid start dates', async () => {
        const invalidFlight = makeAirPnr('PNR_INVALID_ALL', '', '');
        const tripRoom = makeTripRoomReport('1001');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1001`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1001`, makeTripRoomReportNameValuePairs('1001', [invalidFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should include reservation at the exact 7-day boundary', async () => {
        const boundaryFlight = makeAirPnr('PNR_BOUNDARY', daysFromNow(CONST.UPCOMING_TRAVEL_WINDOW_DAYS, 0), daysFromNow(CONST.UPCOMING_TRAVEL_WINDOW_DAYS, 3));
        const tripRoom = makeTripRoomReport('1002');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1002`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1002`, makeTripRoomReportNameValuePairs('1002', [boundaryFlight]));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toHaveLength(1);
        });
        expect(result.current.at(0)?.reservation.reservationID).toBe('PNR_BOUNDARY');
    });

    it('should return empty array for trip room without report name-value-pair tripData', async () => {
        const tripRoom = {
            reportID: '1003',
            ownerAccountID: TEST_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
            reportName: 'Trip 1003',
            policyID: 'policy1',
        } as Report;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1003`, tripRoom);
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should return empty array for trip room with empty pnrs array', async () => {
        const tripRoom = makeTripRoomReport('1004');

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1004`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1004`, makeTripRoomReportNameValuePairs('1004', []));
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('should ignore non-trip-room reports', async () => {
        const flight = makeAirPnr('PNR_NON_TRIP', daysFromNow(2), daysFromNow(2, 15));
        const nonTripReport = {
            reportID: '1005',
            ownerAccountID: TEST_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
            reportName: 'Policy Room',
            policyID: 'policy1',
        } as Report;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1005`, nonTripReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1005`, {tripData: {tripID: 'trip-1005', payload: {pnrs: [flight]}}});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useUpcomingTravelReservations());

        await waitFor(() => {
            expect(result.current).toEqual([]);
        });
    });

    it('does not re-render when the name-value pairs of a report that is not a trip room change', async () => {
        // Given a trip room with an upcoming flight
        const tripRoom = makeTripRoomReport('1006');
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1006`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1006`, makeTripRoomReportNameValuePairs('1006', [makeAirPnr('PNR_1006', daysFromNow(2), daysFromNow(2, 15))]));
        await waitForBatchedUpdates();
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useUpcomingTravelReservations();
        });
        await waitFor(() => {
            expect(result.current).toHaveLength(1);
        });
        const renderCountAfterLoad = renderCount;

        // When the user opens another chat, which writes that chat's name-value pairs
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}2000`, {private_isArchived: ''});
        await waitForBatchedUpdates();

        // Then Home's travel section does not re-render, because it reads only the trip data of trip rooms
        expect(renderCount).toBe(renderCountAfterLoad);
        expect(result.current).toHaveLength(1);
    });

    it('shows a reservation added to a trip room after Home loaded', async () => {
        // Given a trip room with one upcoming flight
        const tripRoom = makeTripRoomReport('1007');
        const firstFlight = makeAirPnr('PNR_1007_A', daysFromNow(2), daysFromNow(2, 15));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1007`, tripRoom);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1007`, makeTripRoomReportNameValuePairs('1007', [firstFlight]));
        await waitForBatchedUpdates();
        const {result} = renderHook(() => useUpcomingTravelReservations());
        await waitFor(() => {
            expect(result.current).toHaveLength(1);
        });

        // When a second flight is booked on the same trip
        const secondFlight = makeAirPnr('PNR_1007_B', daysFromNow(4), daysFromNow(4, 15));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1007`, makeTripRoomReportNameValuePairs('1007', [firstFlight, secondFlight]));
        await waitForBatchedUpdates();

        // Then both flights show, because a change to a trip room's trip data still reaches Home
        await waitFor(() => {
            expect(result.current.map((reservation) => reservation.reservation.reservationID)).toEqual(['PNR_1007_A', 'PNR_1007_B']);
        });
    });
});
