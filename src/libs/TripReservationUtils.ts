import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';
import type ReportNameValuePairs from '@src/types/onyx/ReportNameValuePairs';
import type {Reservation, ReservationTimeDetails, ReservationType} from '@src/types/onyx/Transaction';
import type Transaction from '@src/types/onyx/Transaction';
import type {AirPnr, CarPnr, HotelPnr, Pnr, PnrData, PnrTraveler, RailPnr, TripData} from '@src/types/onyx/TripData';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ArrayValues} from 'type-fest';

import {differenceInCalendarDays} from 'date-fns';
import {SafeString, Str} from 'expensify-common';

import DateUtils from './DateUtils';
import {getMoneyRequestSpendBreakdown} from './ReportUtils';

type TripReservationIcons = Record<'Plane' | 'PlaneCircleSlash' | 'Bed' | 'BedCircleSlash' | 'CarWithKey' | 'CarCircleSlash' | 'Train' | 'TrainCircleSlash' | 'Luggage', IconAsset>;

function getTripReservationIcon(icons: TripReservationIcons, reservationType?: ReservationType, isCancelled?: boolean): IconAsset {
    switch (reservationType) {
        case CONST.RESERVATION_TYPE.FLIGHT:
            return isCancelled ? icons.PlaneCircleSlash : icons.Plane;
        case CONST.RESERVATION_TYPE.HOTEL:
            return isCancelled ? icons.BedCircleSlash : icons.Bed;
        case CONST.RESERVATION_TYPE.CAR:
            return isCancelled ? icons.CarCircleSlash : icons.CarWithKey;
        case CONST.RESERVATION_TYPE.TRAIN:
            return isCancelled ? icons.TrainCircleSlash : icons.Train;
        default:
            return icons.Luggage;
    }
}

type ReservationItem = {reservationIndex: number; reservation: Reservation; isCancelled?: boolean};
type ReservationData = {reservation: Reservation; transactionID: string; reportID: string | undefined; reservationIndex: number; sequenceIndex: number; isCancelled?: boolean};
type ReservationPNRData = {
    pnrID: string;
    totalFareAmount: number;
    currency: string;
    reservations: ReservationData[];
};

function getReservationsFromTripTransactions(transactions: Transaction[]): ReservationData[] {
    return transactions
        .flatMap(
            (item) =>
                item?.receipt?.reservationList?.map((reservation, reservationIndex) => ({
                    reservation,
                    transactionID: item.transactionID,
                    reportID: item.reportID,
                    reservationIndex,
                    sequenceIndex: reservationIndex,
                })) ?? [],
        )
        .sort((a, b) => new Date(a.reservation.start.date).getTime() - new Date(b.reservation.start.date).getTime());
}

function getTripEReceiptIcon(icons: Record<'Plane' | 'Bed', IconAsset>, transaction?: Transaction): IconAsset | undefined {
    const reservationType = transaction ? transaction.receipt?.reservationList?.[0]?.type : '';

    switch (reservationType) {
        case CONST.RESERVATION_TYPE.FLIGHT:
        case CONST.RESERVATION_TYPE.CAR:
            return icons.Plane;
        case CONST.RESERVATION_TYPE.HOTEL:
            return icons.Bed;
        default:
            return undefined;
    }
}

/**
 * Extracts the confirmation code from a reservation
 */
function getTripReservationCode(reservation: Reservation): string {
    return `${reservation.confirmations && reservation.confirmations?.length > 0 ? `${reservation.confirmations.at(0)?.value} • ` : ''}`;
}

function parseDurationToSeconds(duration: string): number {
    const regex = /P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/;
    const matches = duration.match(regex);
    if (!matches) {
        return 0;
    }
    const days = parseInt(matches[1] || '0', 10);
    const hours = parseInt(matches[2] || '0', 10);
    const minutes = parseInt(matches[3] || '0', 10);
    const seconds = parseInt(matches[4] || '0', 10);
    return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

function getSeatByLegAndFlight(travelerInfo: ArrayValues<AirPnr['travelerInfos']>, legIdx: number, flightIdx: number): string | undefined {
    const seats = travelerInfo.booking?.seats?.filter((seat) => seat.legIdx === legIdx && seat.flightIdx === flightIdx);
    if (seats && seats.length > 0) {
        return seats.map((seat) => SafeString(seat.number)).join(', ');
    }
    return '';
}
function getTravelerName(traveler: ArrayValues<PnrData['pnrTravelers']>['personalInfo'] | undefined): string {
    if (!traveler?.name) {
        return '';
    }
    let name = traveler.name.family1;

    if (traveler.name.family2) {
        name += ` ${traveler.name.family2}`;
    }
    if (traveler.name.middle) {
        name += ` ${traveler.name.middle}`;
    }
    if (traveler.name.given) {
        name += ` ${traveler.name.given}`;
    }

    return name?.trim();
}

function getAddressFromLocation(
    location: {addressLines?: string[]; postalCode?: string; locality?: string; administrativeArea?: string; regionCode?: string},
    type?: ReservationType,
): string {
    let address = '';
    if (location.addressLines) {
        address += location.addressLines.join(', ');
    }

    if (type === CONST.RESERVATION_TYPE.CAR) {
        return address.trim();
    }

    if (location.postalCode) {
        address += ` ${location.postalCode}`;
    }
    if (location.locality) {
        address += `, ${location.locality}`;
    }
    if (location.administrativeArea) {
        address += `, ${location.administrativeArea}`;
    }
    if (location.regionCode) {
        address += `, ${location.regionCode}`;
    }

    return address.trim();
}

function findTravelerInfo(travelers: PnrTraveler[], userId: string | undefined) {
    return travelers.find((travelerData) => travelerData.userId.id === userId)?.personalInfo;
}

function getAirReservations(pnr: Pnr, travelers: PnrTraveler[], shouldBuildFromLegs = false): ReservationItem[] {
    const reservationList: ReservationItem[] = [];

    if (!pnr.data.airPnr) {
        return [];
    }

    const pnrData: AirPnr = pnr.data.airPnr;
    const airlineInfo = pnr.data.additionalMetadata?.airlineInfo ?? [];
    const airports = pnr.data.additionalMetadata?.airportInfo ?? [];

    // A flight waiting for approval isn't ticketed yet, so its card comes from the booked legs instead
    const bookedFlights = shouldBuildFromLegs ? (pnrData.legs ?? []).flatMap((leg, legIdx) => leg.flights.map((_, flightIdx) => ({legIdx, flightIdx}))) : [];

    for (const travelerInfo of pnrData.travelerInfos) {
        const tickets = travelerInfo.tickets ?? [];
        const ticketSource = tickets.some((t) => (t.flightCoupons?.length ?? 0) > 0) ? tickets : (travelerInfo.lastConfirmedTickets ?? tickets);
        const ticketFlights = ticketSource.map((ticket) => ticket.flightCoupons ?? []).filter((flightCoupons) => flightCoupons.length > 0);
        for (const flightCoupons of ticketFlights.length > 0 || bookedFlights.length === 0 ? ticketFlights : [bookedFlights]) {
            for (const [index, flightDetails] of [...flightCoupons].sort((a, b) => a.legIdx - b.legIdx).entries()) {
                const legIdx = flightDetails.legIdx;
                const flightIdx = flightDetails.flightIdx;
                const leg = pnrData.legs?.at(legIdx);
                const flightObject = leg?.flights.at(flightIdx);

                const isFlightCancelled = leg?.legStatus === CONST.LEG_STATUS.CANCELLED || isCancelledPnrStatus(flightObject?.flightStatus ?? '');

                const airlineCode = flightObject?.marketing.airlineCode;
                const longAirlineName = airlineInfo.find((info) => info.airlineCode === airlineCode)?.airlineName ?? airlineCode;

                const company = {
                    shortName: airlineCode ?? '',
                    phone: '',
                    longName: longAirlineName ?? '',
                };

                const origin = flightObject?.origin;
                const originAirport = airports.find((airport) => airport.airportCode === origin);
                const start = {
                    date: flightObject?.departureDateTime?.iso8601 ?? '',
                    timezoneOffset: '',
                    shortName: origin,
                    longName: originAirport?.airportName ?? origin,
                    cityName: `${originAirport?.cityName}, ${originAirport?.stateCode}, ${originAirport?.countryName}`,
                };

                const dest = flightObject?.destination;
                const destAirport = airports.find((airport) => airport.airportCode === dest);
                const end = {
                    date: flightObject?.arrivalDateTime?.iso8601 ?? '',
                    timezoneOffset: '',
                    shortName: dest,
                    longName: destAirport?.airportName ?? dest,
                    cityName: `${destAirport?.cityName}, ${destAirport?.stateCode}, ${destAirport?.countryName}`,
                };

                const route = {
                    number: flightObject?.marketing.num ?? '',
                    airlineCode: `${flightObject?.marketing.airlineCode}${flightObject?.marketing.num}`,
                    class: flightObject?.cabin,
                };

                const confirmations = [
                    {
                        name: 'Confirmation Number',
                        value: flightObject?.vendorConfirmationNumber ?? '',
                    },
                ];
                const traveler = findTravelerInfo(travelers, travelerInfo.userId?.id);
                const reservationObject: Reservation = {
                    company,
                    start,
                    end,
                    route,
                    legId: legIdx,
                    confirmations,
                    arrivalGate: flightObject?.arrivalGate,
                    seatNumber: getSeatByLegAndFlight(travelerInfo, legIdx, flightIdx),
                    type: CONST.RESERVATION_TYPE.FLIGHT,
                    duration: parseDurationToSeconds(flightObject?.duration?.iso8601 ?? ''),
                    reservationID: pnr.pnrId,
                    travelerPersonalInfo: {
                        name: getTravelerName(traveler),
                        email: traveler?.email ?? '',
                    },
                };

                reservationList.push({reservation: reservationObject, reservationIndex: index, isCancelled: isFlightCancelled || undefined});
            }
        }
    }

    return reservationList;
}

function getCancellationDeadline(pnrData: HotelPnr): string | undefined {
    // A deadline would show "Free cancellation until …", which is wrong for a non-refundable room.
    if (pnrData.room.cancellationPolicy?.policy === CONST.CANCELLATION_POLICY.NON_REFUNDABLE) {
        return undefined;
    }
    const deadlineUtc = pnrData.room.cancellationPolicy?.deadlineUtc?.iso8601;
    // `deadlineUtc` with an offset is the exact deadline Spotnana shows, in the hotel's timezone.
    if (deadlineUtc && CONST.REGEX.ISO_8601_UTC_OFFSET_SUFFIX.test(deadlineUtc)) {
        return deadlineUtc;
    }
    // `deadline` is usually the hotel's wall-clock time with no offset.
    const deadline = pnrData.room.cancellationPolicy?.deadline?.iso8601;
    if (deadline) {
        return deadline;
    }
    return deadlineUtc;
}

function getHotelReservations(pnr: Pnr, travelers: PnrTraveler[]): ReservationItem[] {
    const reservationList: ReservationItem[] = [];

    if (!pnr.data.hotelPnr) {
        return [];
    }

    const pnrData: HotelPnr = pnr.data.hotelPnr;

    const confirmations = [
        {
            name: 'Confirmation Number',
            value: pnrData.vendorConfirmationNumber,
        },
    ];
    const travelerInfo = pnrData.travelerInfos?.at(0);
    const traveler = findTravelerInfo(travelers, travelerInfo?.userId?.id);

    reservationList.push({
        reservationIndex: 0,
        reservation: {
            reservationID: pnr.pnrId,
            start: {
                date: pnrData.checkInDateTime?.iso8601 ?? '',
                address: getAddressFromLocation(pnrData.hotelInfo.address),
                longName: pnrData.hotelInfo.name,
                shortName: pnrData.hotelInfo.chainCode,
                cityName: pnrData.hotelInfo.address.locality,
            },
            end: {
                date: pnrData.checkOutDateTime?.iso8601 ?? '',
                address: getAddressFromLocation(pnrData.hotelInfo.address),
                longName: pnrData.hotelInfo.name,
                shortName: pnrData.hotelInfo.chainCode,
                cityName: pnrData.hotelInfo.address.locality,
            },
            type: CONST.RESERVATION_TYPE.HOTEL,
            company: {longName: pnrData.hotelInfo.chainName},
            duration: 0,
            numberOfRooms: pnrData.numberOfRooms,
            roomClass: pnrData.room.roomName,
            cancellationPolicy: pnrData.room.cancellationPolicy?.policy ?? null,
            cancellationDeadline: getCancellationDeadline(pnrData),
            confirmations,
            travelerPersonalInfo: {
                name: getTravelerName(traveler),
                email: traveler?.email ?? '',
            },
        },
    });

    return reservationList;
}

function getCarReservations(pnr: Pnr, travelers: PnrTraveler[]): ReservationItem[] {
    const reservationList: ReservationItem[] = [];

    if (!pnr.data.carPnr) {
        return [];
    }

    const pnrData: CarPnr = pnr.data.carPnr;

    const confirmations = [
        {
            name: 'Confirmation Number',
            value: pnrData.vendorConfirmationNumber,
        },
    ];
    const traveler = travelers.at(0)?.personalInfo;
    const pickupLocation = pnrData.carInfo.pickupLocation.address;
    const dropLocation = pnrData.carInfo.dropOffLocation.address;

    reservationList.push({
        reservationIndex: 0,
        reservation: {
            reservationID: pnr.pnrId,
            start: {
                date: pnrData.pickupDateTime?.iso8601 ?? '',
                location: getAddressFromLocation(pickupLocation, CONST.RESERVATION_TYPE.CAR),
                cityName: pickupLocation.locality,
            },
            end: {
                date: pnrData.dropOffDateTime?.iso8601 ?? '',
                location: getAddressFromLocation(dropLocation, CONST.RESERVATION_TYPE.CAR),
                cityName: dropLocation.locality,
            },
            type: CONST.RESERVATION_TYPE.CAR,
            confirmations,
            vendor: pnrData.carInfo.vendor.name,
            carInfo: {name: pnrData.carInfo.carSpec.displayName, engine: pnrData.carInfo.carSpec.engineType},
            cancellationPolicy: pnrData.cancellationPolicy?.policy ?? null,
            cancellationDeadline: pnrData.cancellationPolicy?.deadline?.iso8601 ?? null,
            duration: 0,
            travelerPersonalInfo: {
                name: getTravelerName(traveler),
                email: traveler?.email ?? '',
            },
        },
    });

    return reservationList;
}

// Drop Trainline URN-style codes so the trip UI doesn't render them as station labels.
const getRailStationShortName = (code: string | undefined) => (code && !code.startsWith('urn:') ? code : '');

function getRailReservations(pnr: Pnr, travelers: PnrTraveler[]): ReservationItem[] {
    const reservationList: ReservationItem[] = [];

    if (!pnr.data.railPnr) {
        return [];
    }
    const pnrData: RailPnr = pnr.data.railPnr;

    for (const ticket of pnrData.tickets ?? []) {
        for (const [legIndex, legIdx] of ticket.legs.entries()) {
            const leg = pnrData.legInfos.at(legIdx);
            if (!leg) {
                continue;
            }
            const travelerIdx = ticket.passengerRefs.at(legIndex);
            const travelerInfo = travelerIdx === undefined ? undefined : pnrData.passengerInfos?.at(travelerIdx);

            const traveler = findTravelerInfo(travelers, travelerInfo?.userOrgId?.userId?.id);

            reservationList.push({
                reservationIndex: legIndex,
                reservation: {
                    legId: legIdx,
                    reservationID: pnr.pnrId,
                    start: {
                        date: leg.departAt?.iso8601 ?? '',
                        longName: leg.originInfo?.name,
                        shortName: getRailStationShortName(leg.originInfo?.code),
                        cityName: leg.originInfo?.cityName,
                    },
                    end: {
                        date: leg.arriveAt?.iso8601 ?? '',
                        longName: leg.destinationInfo?.name,
                        shortName: getRailStationShortName(leg.destinationInfo?.code),
                        cityName: leg.destinationInfo?.cityName,
                    },
                    route: {
                        name: `${leg.vehicle.carrierName} ${leg.vehicle.timetableId}`,
                        airlineCode: leg.vehicle.carrierName,
                        number: leg.vehicle.timetableId,
                    },
                    duration: parseDurationToSeconds(leg.duration?.iso8601 ?? ''),
                    type: CONST.RESERVATION_TYPE.TRAIN,
                    confirmations: [
                        {
                            name: 'Confirmation Number',
                            value: leg.ticketNumber ?? '',
                        },
                    ],
                    vendor: leg.vendorName,
                    coachNumber: leg.allocatedSpaces?.at(0)?.coachNumber,
                    seatNumber: leg.allocatedSpaces?.at(0)?.seatNumber,
                    travelerPersonalInfo: {
                        name: getTravelerName(traveler),
                        email: traveler?.email ?? '',
                    },
                },
            });
        }
    }

    return reservationList;
}

function isCancelledPnrStatus(status: string): boolean {
    return status === CONST.PNR_STATUS.CANCELLED || status === CONST.PNR_STATUS.CANCELLED_STATUS || status === CONST.PNR_STATUS.VOIDED;
}

function isPnrCancelled(pnr: Pnr): boolean {
    const {data} = pnr;

    if (data.bookingStatus && isCancelledPnrStatus(data.bookingStatus)) {
        return true;
    }

    if (data.hotelPnr) {
        return isCancelledPnrStatus(data.hotelPnr.pnrStatus);
    }
    if (data.carPnr) {
        return isCancelledPnrStatus(data.carPnr.pnrStatus);
    }
    if (data.airPnr) {
        return data.airPnr.legs.length > 0 && data.airPnr.legs.every((leg) => leg.legStatus === CONST.LEG_STATUS.CANCELLED);
    }
    if (data.railPnr) {
        const {outwardJourney, inwardJourney} = data.railPnr;
        const isOutwardCancelled = outwardJourney ? isCancelledPnrStatus(outwardJourney.journeyStatus) : true;
        const isInwardCancelled = inwardJourney ? isCancelledPnrStatus(inwardJourney.journeyStatus) : true;
        return isOutwardCancelled && isInwardCancelled;
    }

    return false;
}

function getReservationsFromSpotnanaPayload(reportID: string, tripData?: TripData, outstandingPnrIDs: string[] = []): ReservationData[] {
    if (!tripData?.pnrs) {
        return [];
    }

    const reservations: ReservationData[] = tripData.pnrs
        .flatMap((pnr) => {
            const travelers = pnr.data.pnrTravelers ?? [];
            const pnrCancelled = isPnrCancelled(pnr);

            const reservationList: ReservationItem[] = [
                ...getAirReservations(pnr, travelers, outstandingPnrIDs.includes(pnr.pnrId)),
                ...getHotelReservations(pnr, travelers),
                ...getCarReservations(pnr, travelers),
                ...getRailReservations(pnr, travelers),
            ];

            return reservationList.map((reservationData) => ({
                reservation: reservationData.reservation,
                reportID,
                transactionID: '0',
                sequenceIndex: 0,
                reservationIndex: reservationData.reservationIndex,
                // using || intentionally: pnrCancelled is boolean, ?? would not fall through on false
                isCancelled: pnrCancelled || reservationData.isCancelled || undefined,
            }));
        })
        .map((reservationData, index) => ({...reservationData, sequenceIndex: index}));

    return reservations.sort((a, b) => new Date(a.reservation.start.date).getTime() - new Date(b.reservation.start.date).getTime());
}

/**
 * With travel approval on, flights still waiting for approval are listed too, built from their legs since they have no tickets yet.
 * Other flights without tickets, like a declined payment, stay hidden.
 */
function getReservationsFromTripReport(tripReport?: Report, reportNameValuePairs?: ReportNameValuePairs, transactions?: Transaction[], isTravelApprovalEnabled = false): ReservationData[] {
    if (tripReport && reportNameValuePairs?.tripData?.payload) {
        const bookingApprovalState = reportNameValuePairs.tripData.bookingApprovalState ?? {};
        const outstandingPnrIDs = isTravelApprovalEnabled
            ? Object.keys(bookingApprovalState).filter((pnrID) => bookingApprovalState[pnrID]?.status === CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING)
            : [];
        return getReservationsFromSpotnanaPayload(tripReport.reportID, reportNameValuePairs.tripData.payload, outstandingPnrIDs);
    }
    if (transactions) {
        return getReservationsFromTripTransactions(transactions);
    }
    return [];
}

function formatTransitLocationLabel(reservationTimeDetails: ReservationTimeDetails, hideShortCode = false): string {
    const longName = reservationTimeDetails?.longName ?? '';
    const shortName = reservationTimeDetails?.shortName ?? '';
    if (hideShortCode || !shortName) {
        return longName;
    }
    return longName ? `${longName} (${shortName})` : `(${shortName})`;
}

function getPNRReservationDataFromTripReport(
    tripReport?: Report,
    reportNameValuePairs?: ReportNameValuePairs,
    transactions?: Transaction[],
    isTravelApprovalEnabled = false,
): ReservationPNRData[] {
    const reservations = getReservationsFromTripReport(tripReport, reportNameValuePairs, transactions, isTravelApprovalEnabled);
    if (reservations.length === 0) {
        return [];
    }

    const pnrMap = new Map<string, ReservationPNRData>();

    for (const reservation of reservations) {
        // eslint-disable-next-line rulesdir/no-default-id-values
        const pnrID = reservation.reservation.reservationID ?? '';
        if (!pnrMap.has(pnrID)) {
            pnrMap.set(pnrID, {
                pnrID,
                totalFareAmount: 0,
                currency: '',
                reservations: [],
            });
        }
        const reservationData = pnrMap.get(pnrID);
        if (reservationData) {
            reservationData.reservations.push(reservation);
        }
    }

    return Array.from(pnrMap.values()).map((pnrData) => {
        const pnrPayloadData = reportNameValuePairs?.tripData?.payload?.pnrs?.find((pnr) => pnrData.pnrID === pnr.pnrId);
        return {
            ...pnrData,
            totalFareAmount: ((pnrPayloadData?.data?.totalFareAmount?.base?.amount ?? 0) + (pnrPayloadData?.data?.totalFareAmount?.tax?.amount ?? 0)) * 100,
            currency: pnrPayloadData?.data?.totalFareAmount?.base?.currencyCode ?? '',
        };
    });
}

function getTripTotal(
    tripReport: Report,
    reportNameValuePairs?: ReportNameValuePairs,
): {
    totalDisplaySpend: number;
    currency?: string;
} {
    if (reportNameValuePairs?.tripData?.payload) {
        return {
            totalDisplaySpend: (reportNameValuePairs.tripData.payload.tripPaymentInfo?.totalFare?.amount ?? 0) * 100,
            currency: reportNameValuePairs.tripData.payload.tripPaymentInfo?.totalFare?.currencyCode,
        };
    }

    return getMoneyRequestSpendBreakdown(tripReport);
}

/**
 * Whether `previousReservation` is a flight in the same leg of the same PNR as `reservation`, i.e. part of the same connecting journey.
 * Separate legs (e.g. the outbound and return of a round trip) and non-flight reservations (e.g. a hotel stay) are not connections.
 */
function isConnectingFlight(reservation: Reservation | undefined, previousReservation: Reservation | undefined): boolean {
    return (
        reservation?.type === CONST.RESERVATION_TYPE.FLIGHT &&
        previousReservation?.type === CONST.RESERVATION_TYPE.FLIGHT &&
        previousReservation.reservationID === reservation.reservationID &&
        previousReservation.legId === reservation.legId
    );
}

function getReservationDetailsFromSequence(icons: TripReservationIcons, tripReservations: ReservationData[], sequenceIndex: number) {
    const reservationDataIndex = tripReservations?.findIndex((reservation) => reservation.sequenceIndex === sequenceIndex);
    const reservationData = tripReservations.at(reservationDataIndex);
    const reservation = reservationData?.reservation;

    // Other reservations (e.g. an overnight hotel during a connection) can sit between two flights of the same leg in the start-date order,
    // so search back for the closest earlier flight of that leg.
    const previousConnectingFlight =
        Number(reservationData?.reservationIndex) > 0
            ? tripReservations.slice(0, reservationDataIndex).findLast((previousReservationData) => isConnectingFlight(reservation, previousReservationData.reservation))?.reservation
            : undefined;
    const reservationType = reservation?.type;
    const reservationIcon = getTripReservationIcon(icons, reservation?.type, reservationData?.isCancelled);
    return {
        reservation,
        previousConnectingFlight,
        reservationType,
        reservationIcon,
        isCancelled: reservationData?.isCancelled,
    };
}

function formatCancelledDescription(cancelledLabel: string, description: string, isCancelled?: boolean): string {
    if (!isCancelled) {
        return description;
    }
    return `${cancelledLabel} ${CONST.DOT_SEPARATOR} ${description}`;
}

/** The title of a booking, as its section in the trip room shows it: "Flight to Oslo", "2 nights in Hanoi" */
function getBookingTitle(translate: LocalizedTranslate, reservations: ReservationData[]): string {
    if (reservations.length === 0) {
        return '';
    }

    const firstReservation = reservations.at(0)?.reservation;
    const lastReservation = reservations.at(reservations.length - 1)?.reservation;

    if (!lastReservation || !firstReservation) {
        return '';
    }

    switch (firstReservation?.type) {
        case CONST.RESERVATION_TYPE.FLIGHT: {
            const destinationReservation = reservations.findLast((reservation) => reservation.reservation.legId === firstReservation.legId);
            if (!destinationReservation) {
                return '';
            }
            return `${translate('travel.flightTo')} ${formatTransitLocationLabel(destinationReservation.reservation.end, true)}`;
        }
        case CONST.RESERVATION_TYPE.TRAIN:
            if (reservations.length === 2 && firstReservation.start.shortName === lastReservation.end.shortName) {
                return `${translate('travel.trainTo')} ${Str.recapitalize(lastReservation.start.longName ?? '')}`;
            }
            return `${translate('travel.trainTo')} ${Str.recapitalize(lastReservation.end.longName ?? '')}`;
        case CONST.RESERVATION_TYPE.HOTEL: {
            const nights = differenceInCalendarDays(new Date(lastReservation?.end.date), new Date(firstReservation.start.date));
            return `${nights} ${nights > 1 ? translate('travel.nightsIn') : translate('travel.nightIn')} ${Str.recapitalize(firstReservation.start.longName ?? '')}`;
        }
        case CONST.RESERVATION_TYPE.CAR: {
            const days = differenceInCalendarDays(new Date(lastReservation.end.date), new Date(firstReservation.start.date));

            if (days > 0) {
                return `${days} ${days > 1 ? translate('common.days') : translate('common.day')}${translate('travel.carRental')}`;
            }

            return `${DateUtils.getFormattedDurationBetweenDates(translate, new Date(firstReservation.start.date), new Date(lastReservation.end.date))}${translate('travel.carRental')}`;
        }
        default:
            return '';
    }
}

/** What kind of booking it is, for the booking card's subtitle. A booking counts once, so a round-trip flight is "Round trip" rather than two trips */
function getBookingDescription(translate: LocalizedTranslate, reservations: ReservationData[]): string {
    const firstReservation = reservations.at(0)?.reservation;
    const lastReservation = reservations.at(-1)?.reservation;
    if (!firstReservation || !lastReservation) {
        return '';
    }

    switch (firstReservation.type) {
        case CONST.RESERVATION_TYPE.FLIGHT: {
            const legCount = new Set(reservations.map(({reservation}) => reservation.legId)).size;
            if (legCount === 1) {
                return translate('travel.flightBooking.oneWay');
            }
            const returnsToOrigin = legCount === 2 && lastReservation.end.shortName === firstReservation.start.shortName;
            return returnsToOrigin ? translate('travel.flightBooking.roundTrip') : translate('travel.flightBooking.multiCity');
        }
        case CONST.RESERVATION_TYPE.HOTEL:
            return translate('travel.hotel');
        case CONST.RESERVATION_TYPE.CAR:
            return translate('travel.car');
        case CONST.RESERVATION_TYPE.TRAIN:
            return translate('travel.train');
        default:
            return '';
    }
}

export {
    getBookingDescription,
    getTripReservationIcon,
    getTripEReceiptIcon,
    getTripReservationCode,
    getReservationsFromTripReport,
    getTripTotal,
    getReservationDetailsFromSequence,
    formatTransitLocationLabel,
    getBookingTitle,
    getPNRReservationDataFromTripReport,
    getAirReservations,
    isPnrCancelled,
    formatCancelledDescription,
};
export type {ReservationData, ReservationPNRData};
