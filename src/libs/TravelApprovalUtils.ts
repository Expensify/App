import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {Color} from '@styles/theme/colors';
import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';
import type ReportNameValuePairs from '@src/types/onyx/ReportNameValuePairs';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {addDays, differenceInDays, differenceInHours} from 'date-fns';
import {fromZonedTime} from 'date-fns-tz';

import DateUtils from './DateUtils';

/** Helpers for Spotnana booking approvals in trip rooms: who can decide, the deadline line and the status badge */

type TripRoomData = ReportNameValuePairs['tripData'];

type BookingStatusBadge = {
    text: string;
    backgroundColor: Color;
    textColor: Color;
};

/** The booking's deadline as an instant, read from Spotnana's local time in the deadline's own time zone */
function getBookingDeadlineDate(booking: BookingApproval | undefined): Date | undefined {
    if (!booking?.deadline?.iso8601 || !booking.deadline.zoneId) {
        return undefined;
    }

    // Spotnana can send the time with its UTC offset (e.g. a trailing Z), which fromZonedTime ignores and would shift by the device's offset
    const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(booking.deadline.iso8601);
    const deadline = hasOffset ? new Date(booking.deadline.iso8601) : fromZonedTime(booking.deadline.iso8601, booking.deadline.zoneId);
    return Number.isNaN(deadline.getTime()) ? undefined : deadline;
}

/** Whether the booking's approval deadline has passed */
function isBookingDeadlinePassed(booking: BookingApproval | undefined, now: Date = new Date()): boolean {
    const deadline = getBookingDeadlineDate(booking);
    return !!deadline && deadline.getTime() <= now.getTime();
}

/** Whether the booking still waits for a decision: it's outstanding and its deadline, if any, hasn't passed */
function isAwaitingDecision(booking: BookingApproval | undefined, now: Date): booking is BookingApproval {
    return booking?.status === CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING && !isBookingDeadlinePassed(booking, now);
}

/** Whether the user can approve or reject this booking: it's outstanding, its deadline hasn't passed and they're one of its approvers */
function canDecideBooking(booking: BookingApproval | undefined, accountID: number | undefined, now: Date = new Date()): boolean {
    if (!accountID || !isAwaitingDecision(booking, now)) {
        return false;
    }

    return !!booking.approverAccountIDs?.includes(accountID);
}

/** Whether the user can approve or reject the trip's booking with this pnrID */
function canApproveBooking(tripData: TripRoomData, pnrID: string, accountID: number | undefined, now: Date = new Date()): boolean {
    return canDecideBooking(tripData?.bookingApprovalState?.[pnrID], accountID, now);
}

/** The bookings the user can approve or reject right now, which are exactly what Approve all sends */
function getApprovableBookingIDs(tripData: TripRoomData, accountID: number | undefined, now: Date = new Date()): string[] {
    return Object.keys(tripData?.bookingApprovalState ?? {}).filter((pnrID) => canApproveBooking(tripData, pnrID, accountID, now));
}

/** Whether the user can approve or reject at least one booking in the trip */
function canApproveAnyBooking(tripData: TripRoomData, accountID: number | undefined, now: Date = new Date()): boolean {
    return Object.keys(tripData?.bookingApprovalState ?? {}).some((pnrID) => canApproveBooking(tripData, pnrID, accountID, now));
}

/** The reportIDs of the trip rooms with a booking waiting on the user's approval */
function getTripRoomIDsWaitingOnApprover(allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>, accountID: number | undefined, now: Date = new Date()): string[] {
    const reportIDs: string[] = [];
    for (const [key, reportNameValuePairs] of Object.entries(allReportNameValuePairs ?? {})) {
        if (canApproveAnyBooking(reportNameValuePairs?.tripData, accountID, now)) {
            reportIDs.push(key.replace(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, ''));
        }
    }
    return reportIDs;
}

/**
 * The trip status Spend shows for a trip that isn't canceled, worked out from its bookings the way the backend does.
 * Approval decisions use it to update Spend rows before the backend sends the new status.
 */
function getTripStatusFromBookings(tripData: TripRoomData, now: Date = new Date()): ValueOf<typeof CONST.SEARCH.TRIP_STATUS> {
    const {STATUS, TYPE} = CONST.TRAVEL.BOOKING_APPROVAL;
    const bookings = Object.values(tripData?.bookingApprovalState ?? {});
    if (bookings.some((booking) => booking.status === STATUS.OUTSTANDING)) {
        return CONST.SEARCH.TRIP_STATUS.OUTSTANDING;
    }

    // Bookings that never needed approval don't stop a trip from being rejected
    const bookingsNeedingApproval = bookings.filter((booking) => booking.status !== STATUS.NOT_REQUIRED && booking.approvalType !== TYPE.PASSIVE);
    if (bookings.some((booking) => booking.status === STATUS.REJECTED) && bookingsNeedingApproval.every((booking) => booking.status === STATUS.REJECTED)) {
        return CONST.SEARCH.TRIP_STATUS.REJECTED;
    }

    // The backend compares UTC dates, so compare them here too rather than the user's local dates
    const hasEnded = !!tripData?.endDate && tripData.endDate.slice(0, 10) < now.toISOString().slice(0, 10);
    return hasEnded ? CONST.SEARCH.TRIP_STATUS.DONE : CONST.SEARCH.TRIP_STATUS.UPCOMING;
}

/** Whether any booking in the trip still waits for a decision, so deadline lines need to count down */
function hasOutstandingBooking(tripData: TripRoomData): boolean {
    return Object.values(tripData?.bookingApprovalState ?? {}).some((booking) => booking.status === CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
}

/** The outstanding booking whose deadline comes first, which is the one trip-level places show */
function getEarliestOutstandingBooking(tripData: TripRoomData, now: Date = new Date()): BookingApproval | undefined {
    let earliestBooking: BookingApproval | undefined;
    let earliestDeadline: Date | undefined;

    for (const booking of Object.values(tripData?.bookingApprovalState ?? {})) {
        const deadline = getBookingDeadlineDate(booking);
        if (!isAwaitingDecision(booking, now) || !deadline) {
            continue;
        }

        if (!earliestDeadline || deadline.getTime() < earliestDeadline.getTime()) {
            earliestBooking = booking;
            earliestDeadline = deadline;
        }
    }

    return earliestBooking;
}

/** The approver Spend shows for a trip: who its next outstanding booking waits on, else who decided, else who was asked */
function getTripApproverAccountID(tripData: TripRoomData, currentAccountID: number | undefined, now: Date = new Date()): number | undefined {
    // A booking can wait on several approvers, so show the user when one waits on them, the same check that gives them Review
    if (currentAccountID && canApproveAnyBooking(tripData, currentAccountID, now)) {
        return currentAccountID;
    }

    const bookings = Object.values(tripData?.bookingApprovalState ?? {});

    // A booking without a deadline still waits on its approver, so it comes before the ones already decided
    const outstandingBooking = getEarliestOutstandingBooking(tripData, now) ?? bookings.find((booking) => isAwaitingDecision(booking, now));
    const outstandingApproverAccountID = outstandingBooking?.approverAccountIDs?.at(0);
    if (outstandingApproverAccountID) {
        return outstandingApproverAccountID;
    }

    return bookings.find((booking) => !!booking.decidedByAccountID)?.decidedByAccountID ?? bookings.find((booking) => !!booking.approverAccountIDs?.length)?.approverAccountIDs?.at(0);
}

/** The time left until a deadline: days and hours when it's a day or more away, since minutes don't matter then, otherwise hours and minutes */
function getTimeLeftText(translate: LocalizedTranslate, deadline: Date, now: Date): string {
    const days = differenceInDays(deadline, now);
    if (days < 1) {
        return DateUtils.getFormattedDuration(translate, Math.floor((deadline.getTime() - now.getTime()) / 1000));
    }

    const hours = differenceInHours(deadline, addDays(now, days));
    const daysText = translate('common.durationDays', {count: days});
    return hours ? `${daysText} ${translate('common.durationHours', {count: hours})}` : daysText;
}

/** The deadline line for an outstanding booking, or undefined when it has none to show */
function getBookingDeadlineText(translate: LocalizedTranslate, booking: BookingApproval | undefined, now: Date = new Date()): string | undefined {
    const deadline = getBookingDeadlineDate(booking);
    if (!isAwaitingDecision(booking, now) || !deadline) {
        return undefined;
    }

    const timeLeft = getTimeLeftText(translate, deadline, now);

    if (booking.approvalType === CONST.TRAVEL.BOOKING_APPROVAL.TYPE.SOFT) {
        return translate('travel.approval.deadline.softApproval', timeLeft);
    }
    if (booking.approvalType === CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD) {
        return translate('travel.approval.deadline.hardApproval', timeLeft);
    }
    return undefined;
}

/** The trip's deadline line, from the outstanding booking whose deadline comes first */
function getTripDeadlineText(translate: LocalizedTranslate, tripData: TripRoomData, now: Date = new Date()): string | undefined {
    return getBookingDeadlineText(translate, getEarliestOutstandingBooking(tripData, now), now);
}

/** The status badge for a booking, or undefined for bookings that show none (notRequired and passive approvals) */
function getBookingStatusBadge(translate: LocalizedTranslate, badgeColors: ThemeColors['reportStatusBadge'], booking: BookingApproval | undefined): BookingStatusBadge | undefined {
    if (!booking || booking.approvalType === CONST.TRAVEL.BOOKING_APPROVAL.TYPE.PASSIVE) {
        return undefined;
    }

    const {STATUS} = CONST.TRAVEL.BOOKING_APPROVAL;
    const colorsByStatus = {
        [STATUS.OUTSTANDING]: badgeColors.outstanding,
        [STATUS.APPROVED]: badgeColors.approved,
        [STATUS.REJECTED]: badgeColors.closed,
        [STATUS.CANCELED]: badgeColors.canceled,
    };

    if (booking.status === STATUS.NOT_REQUIRED) {
        return undefined;
    }

    const colors = colorsByStatus[booking.status];
    if (!colors) {
        return undefined;
    }

    return {text: translate(`travel.approval.status.${booking.status}`), backgroundColor: colors.backgroundColor, textColor: colors.textColor};
}

export {
    canApproveAnyBooking,
    canApproveBooking,
    canDecideBooking,
    getApprovableBookingIDs,
    getBookingDeadlineDate,
    getBookingDeadlineText,
    getBookingStatusBadge,
    getEarliestOutstandingBooking,
    getTripApproverAccountID,
    getTripDeadlineText,
    getTripRoomIDsWaitingOnApprover,
    getTripStatusFromBookings,
    hasOutstandingBooking,
    isBookingDeadlinePassed,
};
export type {TripRoomData};
