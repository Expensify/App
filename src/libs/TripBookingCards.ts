/**
 * Keeps track of the booking cards a trip room shows at its top, so a booking decision message can scroll to its booking's card.
 */
import type {ComponentRef} from 'react';
import type {View} from 'react-native';

type BookingCard = ComponentRef<typeof View>;

const bookingCards = new Map<string, BookingCard>();

function getBookingCardKey(tripRoomReportID: string, pnrID: string) {
    return `${tripRoomReportID}_${pnrID}`;
}

/** Call with the mounted card. The returned cleanup forgets it, unless another card for the booking has replaced it since */
function registerTripBookingCard(tripRoomReportID: string, pnrID: string, card: BookingCard) {
    const key = getBookingCardKey(tripRoomReportID, pnrID);
    bookingCards.set(key, card);
    return () => {
        if (bookingCards.get(key) !== card) {
            return;
        }
        bookingCards.delete(key);
    };
}

function getTripBookingCard(tripRoomReportID: string, pnrID: string): BookingCard | undefined {
    return bookingCards.get(getBookingCardKey(tripRoomReportID, pnrID));
}

export {getTripBookingCard, registerTripBookingCard};
