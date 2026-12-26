import {
    canApproveAnyBooking,
    canApproveBooking,
    getApprovableBookingIDs,
    getBookingDeadlineDate,
    getBookingStatusBadge,
    getEarliestOutstandingBooking,
    getTripApproverAccountID,
    getTripDeadlineText,
    getTripStatusFromBookings,
    hasOutstandingBooking,
} from '@libs/TravelApprovalUtils';

import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';
import type ReportNameValuePairs from '@src/types/onyx/ReportNameValuePairs';

import {translateLocal} from '../utils/TestHelper';

const APPROVER_ACCOUNT_ID = 24680;
const OTHER_ACCOUNT_ID = 13579;
const HOTEL_PNR_ID = 'pnr-hotel-oslo-001';
const FLIGHT_PNR_ID = 'pnr-flight-oslo-2661';
const APPROVED_PNR_ID = 'pnr-approved';
const OTHER_APPROVER_PNR_ID = 'pnr-other-approver';
const PASSED_PNR_ID = 'pnr-passed';

// 10:00 in Oslo (UTC+1 in December)
const NOW = new Date('2026-12-10T09:00:00Z');

// One distinct color pair per status, so each assertion can tell which pair a badge got
const BADGE_COLORS: ThemeColors['reportStatusBadge'] = {
    draft: {backgroundColor: '#d1', textColor: '#d2'},
    outstanding: {backgroundColor: '#o1', textColor: '#o2'},
    approved: {backgroundColor: '#a1', textColor: '#a2'},
    paid: {backgroundColor: '#p1', textColor: '#p2'},
    closed: {backgroundColor: '#c1', textColor: '#c2'},
    deleted: {backgroundColor: '#x1', textColor: '#x2'},
    unreported: {backgroundColor: '#u1', textColor: '#u2'},
    canceled: {backgroundColor: '#k1', textColor: '#k2'},
};

function buildBooking(overrides: Partial<BookingApproval> = {}): BookingApproval {
    return {
        status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING,
        approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.SOFT,
        approvalID: 'approval-id',
        approverAccountIDs: [APPROVER_ACCOUNT_ID],
        deadline: {iso8601: '2026-12-10T12:00:00', zoneId: 'Europe/Oslo'},
        ...overrides,
    };
}

function buildTripData(bookings: Record<string, BookingApproval>): ReportNameValuePairs['tripData'] {
    return {tripID: 'trip-oslo-react-meetup', bookingApprovalState: bookings};
}

describe('TravelApprovalUtils', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

    describe('canApproveBooking', () => {
        it('lets an approver act on an outstanding booking before its deadline', () => {
            // Given an outstanding booking the user approves, with its deadline still ahead
            const tripData = buildTripData({[HOTEL_PNR_ID]: buildBooking()});

            // When we check whether the approver can act on it
            // Then they can, since every condition for a decision holds
            expect(canApproveBooking(tripData, HOTEL_PNR_ID, APPROVER_ACCOUNT_ID, NOW)).toBe(true);
        });

        it('stops approvers once the deadline has passed', () => {
            // Given an outstanding booking whose deadline was an hour ago in its own time zone
            const tripData = buildTripData({[HOTEL_PNR_ID]: buildBooking({deadline: {iso8601: '2026-12-10T09:00:00', zoneId: 'Europe/Oslo'}})});

            // When we check whether the approver can act on it
            // Then they can't, because Spotnana has already approved or canceled it
            expect(canApproveBooking(tripData, HOTEL_PNR_ID, APPROVER_ACCOUNT_ID, NOW)).toBe(false);
        });

        it('stops users who are not approvers of the booking', () => {
            // Given an outstanding booking approved by someone else
            const tripData = buildTripData({[HOTEL_PNR_ID]: buildBooking()});

            // When another user checks whether they can act on it
            // Then they can't, since only the booking's approvers decide
            expect(canApproveBooking(tripData, HOTEL_PNR_ID, OTHER_ACCOUNT_ID, NOW)).toBe(false);
            expect(canApproveBooking(tripData, HOTEL_PNR_ID, undefined, NOW)).toBe(false);
        });

        it('stops approvers on bookings that are not outstanding', () => {
            // Given bookings that were already decided or never needed approval
            const decidedStatuses = [
                CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED,
                CONST.TRAVEL.BOOKING_APPROVAL.STATUS.REJECTED,
                CONST.TRAVEL.BOOKING_APPROVAL.STATUS.CANCELED,
                CONST.TRAVEL.BOOKING_APPROVAL.STATUS.NOT_REQUIRED,
            ];

            // When the approver checks each of them
            // Then none can be acted on, since there's no decision left to make
            for (const status of decidedStatuses) {
                expect(canApproveBooking(buildTripData({[HOTEL_PNR_ID]: buildBooking({status})}), HOTEL_PNR_ID, APPROVER_ACCOUNT_ID, NOW)).toBe(false);
            }
        });

        it('stops approvers when the trip has no approval state for the booking', () => {
            // Given a trip room without approval data for this booking
            const tripData = buildTripData({[FLIGHT_PNR_ID]: buildBooking()});

            // When the approver checks the other booking
            // Then they can't act, since there's nothing to decide on
            expect(canApproveBooking(tripData, HOTEL_PNR_ID, APPROVER_ACCOUNT_ID, NOW)).toBe(false);
            expect(canApproveBooking(undefined, HOTEL_PNR_ID, APPROVER_ACCOUNT_ID, NOW)).toBe(false);
        });
    });

    describe('hasOutstandingBooking', () => {
        it('is true only while a booking in the trip still waits for a decision', () => {
            // Given a trip with an outstanding booking, one where every booking is decided, and one without approval data
            const waitingTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED}), [FLIGHT_PNR_ID]: buildBooking()});
            const decidedTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED})});

            // When we check whether deadline lines need to count down
            // Then only the trip with a booking still waiting does
            expect(hasOutstandingBooking(waitingTrip)).toBe(true);
            expect(hasOutstandingBooking(decidedTrip)).toBe(false);
            expect(hasOutstandingBooking(undefined)).toBe(false);
        });
    });

    describe('getApprovableBookingIDs', () => {
        it('returns only the bookings the user can decide right now, which is what Approve all sends', () => {
            // Given a trip with two outstanding bookings for the approver, one already approved, one for someone else and one past its deadline
            const tripData = buildTripData({
                [HOTEL_PNR_ID]: buildBooking(),
                [FLIGHT_PNR_ID]: buildBooking(),
                [APPROVED_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED}),
                [OTHER_APPROVER_PNR_ID]: buildBooking({approverAccountIDs: [OTHER_ACCOUNT_ID]}),
                [PASSED_PNR_ID]: buildBooking({deadline: {iso8601: '2026-12-10T09:00:00', zoneId: 'Europe/Oslo'}}),
            });

            // When we work out what Approve all would approve
            // Then it's exactly the two bookings waiting on the approver, so nothing decided, someone else's or too late is sent
            expect(getApprovableBookingIDs(tripData, APPROVER_ACCOUNT_ID, NOW)).toEqual([HOTEL_PNR_ID, FLIGHT_PNR_ID]);
            expect(getApprovableBookingIDs(tripData, OTHER_ACCOUNT_ID, NOW)).toEqual([OTHER_APPROVER_PNR_ID]);
            expect(getApprovableBookingIDs(undefined, APPROVER_ACCOUNT_ID, NOW)).toEqual([]);
        });
    });

    describe('canApproveAnyBooking', () => {
        it('is true when any booking in the trip waits on the user', () => {
            // Given a trip with an approved hotel and an outstanding flight the user approves
            const tripData = buildTripData({
                [HOTEL_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED}),
                [FLIGHT_PNR_ID]: buildBooking(),
            });

            // When we check whether the user has something to decide in the trip
            // Then they do for the approver, which is when the trip preview asks them to review, and not for anyone else
            expect(canApproveAnyBooking(tripData, APPROVER_ACCOUNT_ID, NOW)).toBe(true);
            expect(canApproveAnyBooking(tripData, OTHER_ACCOUNT_ID, NOW)).toBe(false);
        });

        it('is false once nothing in the trip is left to decide', () => {
            // Given a trip whose only outstanding booking is past its deadline, and a trip without approval data
            const passedTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking({deadline: {iso8601: '2026-12-10T09:00:00', zoneId: 'Europe/Oslo'}})});

            // When we check whether the approver has something to decide
            // Then they don't, so the preview keeps View
            expect(canApproveAnyBooking(passedTrip, APPROVER_ACCOUNT_ID, NOW)).toBe(false);
            expect(canApproveAnyBooking(undefined, APPROVER_ACCOUNT_ID, NOW)).toBe(false);
        });
    });

    describe('getTripApproverAccountID', () => {
        it('shows who the trip waits on first, then who decided, then who was asked', () => {
            // Given an outstanding flight waiting on the approver, and an approved hotel another account decided
            const waitingTrip = buildTripData({
                [HOTEL_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED, decidedByAccountID: OTHER_ACCOUNT_ID}),
                [FLIGHT_PNR_ID]: buildBooking(),
            });

            // When we pick the approver Spend shows for each trip
            // Then the trip waiting on someone shows them, since that's who has to act
            expect(getTripApproverAccountID(waitingTrip, undefined, NOW)).toBe(APPROVER_ACCOUNT_ID);

            // And a decided trip shows who decided, and an undecided one past its deadline shows who was asked
            expect(
                getTripApproverAccountID(
                    buildTripData({[HOTEL_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED, decidedByAccountID: OTHER_ACCOUNT_ID})}),
                    undefined,
                    NOW,
                ),
            ).toBe(OTHER_ACCOUNT_ID);
            expect(getTripApproverAccountID(buildTripData({[HOTEL_PNR_ID]: buildBooking({deadline: {iso8601: '2026-12-10T09:00:00', zoneId: 'Europe/Oslo'}})}), undefined, NOW)).toBe(
                APPROVER_ACCOUNT_ID,
            );
            expect(getTripApproverAccountID(undefined, undefined, NOW)).toBeUndefined();
        });

        it('shows who an outstanding booking waits on even when it has no deadline', () => {
            // Given an approved hotel another account decided, and an outstanding flight with no deadline, which its approver can still act on
            const tripData = buildTripData({
                [HOTEL_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED, decidedByAccountID: OTHER_ACCOUNT_ID}),
                [FLIGHT_PNR_ID]: buildBooking({deadline: undefined}),
            });

            // When we pick the approver Spend shows for the trip
            // Then it's the flight's approver, the same person the row offers Review to
            expect(canApproveAnyBooking(tripData, APPROVER_ACCOUNT_ID, NOW)).toBe(true);
            expect(getTripApproverAccountID(tripData, undefined, NOW)).toBe(APPROVER_ACCOUNT_ID);
        });

        it('shows the user when a booking waits on them along with other approvers', () => {
            // Given an outstanding booking any of two approvers can decide, with the user second
            const tripData = buildTripData({[HOTEL_PNR_ID]: buildBooking({approverAccountIDs: [OTHER_ACCOUNT_ID, APPROVER_ACCOUNT_ID]})});

            // When each of them, and someone else, looks at the trip in Spend
            // Then each approver sees themselves, matching the Review they get, and anyone else sees the first approver
            expect(getTripApproverAccountID(tripData, APPROVER_ACCOUNT_ID, NOW)).toBe(APPROVER_ACCOUNT_ID);
            expect(getTripApproverAccountID(tripData, OTHER_ACCOUNT_ID, NOW)).toBe(OTHER_ACCOUNT_ID);
            expect(getTripApproverAccountID(tripData, 999, NOW)).toBe(OTHER_ACCOUNT_ID);
        });
    });

    describe('deadline', () => {
        it('reads the saved deadline in its own time zone', () => {
            // Given the same local deadline saved in two different time zones
            const osloBooking = buildBooking();
            const newYorkBooking = buildBooking({deadline: {iso8601: '2026-12-10T12:00:00', zoneId: 'America/New_York'}});

            // When the deadlines are read
            // Then each is noon in its own zone, so they are six hours apart
            expect(getBookingDeadlineDate(osloBooking)?.toISOString()).toBe('2026-12-10T11:00:00.000Z');
            expect(getBookingDeadlineDate(newYorkBooking)?.toISOString()).toBe('2026-12-10T17:00:00.000Z');
        });

        it('reads a deadline that already carries its UTC offset as that instant', () => {
            // Given deadlines sent with a trailing Z, as staging sends them, and with an explicit offset
            const utcBooking = buildBooking({deadline: {iso8601: '2026-12-02T19:00:00Z', zoneId: 'UTC'}});
            const fractionalBooking = buildBooking({deadline: {iso8601: '2026-12-03T00:51:46.52434259Z', zoneId: 'UTC'}});
            const offsetBooking = buildBooking({deadline: {iso8601: '2026-12-10T12:00:00+01:00', zoneId: 'Europe/Oslo'}});

            // When the deadlines are read
            // Then the offset in the string wins, so the device's own time zone doesn't shift them
            expect(getBookingDeadlineDate(utcBooking)?.toISOString()).toBe('2026-12-02T19:00:00.000Z');
            expect(getBookingDeadlineDate(fractionalBooking)?.toISOString()).toBe('2026-12-03T00:51:46.524Z');
            expect(getBookingDeadlineDate(offsetBooking)?.toISOString()).toBe('2026-12-10T11:00:00.000Z');
        });

        it('says when a soft approval auto-approves and a hard approval auto-cancels', () => {
            // Given a soft and a hard approval, each due two hours from now
            const softTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking()});
            const hardTrip = buildTripData({[FLIGHT_PNR_ID]: buildBooking({approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD})});

            // When the deadline line is built
            // Then it uses the copy for each approval type, with the time left until the saved deadline
            expect(getTripDeadlineText(translateLocal, softTrip, NOW)).toBe('Auto-approves in 2h 0m. Free cancellation until then.');
            expect(getTripDeadlineText(translateLocal, hardTrip, NOW)).toBe('Auto-cancels in 2h 0m if not approved.');
        });

        it('counts days and hours, not minutes, when the deadline is a day or more away', () => {
            // Given bookings due in two days and two hours, and in exactly one day
            const twoDaysTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking({deadline: {iso8601: '2026-12-12T12:00:00', zoneId: 'Europe/Oslo'}})});
            const oneDayTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking({deadline: {iso8601: '2026-12-11T10:00:00', zoneId: 'Europe/Oslo'}})});

            // When the deadline line is built
            // Then it reads in days, since "50h 0m" is hard to take in at a glance
            expect(getTripDeadlineText(translateLocal, twoDaysTrip, NOW)).toBe('Auto-approves in 2 days 2 hours. Free cancellation until then.');
            expect(getTripDeadlineText(translateLocal, oneDayTrip, NOW)).toBe('Auto-approves in 1 day. Free cancellation until then.');
        });

        it('shows the earliest deadline when several bookings are outstanding', () => {
            // Given a hotel due in two hours and a flight due in thirty minutes
            const flight = buildBooking({approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD, deadline: {iso8601: '2026-12-10T10:30:00', zoneId: 'Europe/Oslo'}});
            const tripData = buildTripData({[HOTEL_PNR_ID]: buildBooking(), [FLIGHT_PNR_ID]: flight});

            // When the trip's deadline is read
            // Then the flight's comes first, so the trip shows its line
            expect(getEarliestOutstandingBooking(tripData, NOW)).toBe(flight);
            expect(getTripDeadlineText(translateLocal, tripData, NOW)).toBe('Auto-cancels in 30m if not approved.');
        });

        it('shows no deadline once it has passed or the booking is decided', () => {
            // Given a booking whose deadline has passed and one that was approved
            const passedTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking({deadline: {iso8601: '2026-12-10T09:00:00', zoneId: 'Europe/Oslo'}})});
            const approvedTrip = buildTripData({[HOTEL_PNR_ID]: buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED})});

            // When the deadline line is built
            // Then there's nothing to count down to
            expect(getTripDeadlineText(translateLocal, passedTrip, NOW)).toBeUndefined();
            expect(getTripDeadlineText(translateLocal, approvedTrip, NOW)).toBeUndefined();
        });
    });

    describe('getBookingStatusBadge', () => {
        it('colors each decision like the report statuses, with its own color for canceled', () => {
            // Given bookings in each status that shows a badge
            const {STATUS} = CONST.TRAVEL.BOOKING_APPROVAL;

            // When their badges are built
            // Then outstanding and approved reuse the report colors, rejected uses closed and canceled its new color
            expect(getBookingStatusBadge(translateLocal, BADGE_COLORS, buildBooking({status: STATUS.OUTSTANDING}))).toEqual({text: 'Outstanding', ...BADGE_COLORS.outstanding});
            expect(getBookingStatusBadge(translateLocal, BADGE_COLORS, buildBooking({status: STATUS.APPROVED}))).toEqual({text: 'Approved', ...BADGE_COLORS.approved});
            expect(getBookingStatusBadge(translateLocal, BADGE_COLORS, buildBooking({status: STATUS.REJECTED}))).toEqual({text: 'Rejected', ...BADGE_COLORS.closed});
            expect(getBookingStatusBadge(translateLocal, BADGE_COLORS, buildBooking({status: STATUS.CANCELED}))).toEqual({text: 'Canceled', ...BADGE_COLORS.canceled});
        });

        it('shows no badge for bookings that never needed approval', () => {
            // Given a booking that didn't need approval and one with a passive approval
            const skippedApproval = buildBooking({status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.NOT_REQUIRED});
            const passive = buildBooking({approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.PASSIVE});

            // When their badges are built
            // Then neither shows one, since there's no approval for the traveler to follow
            expect(getBookingStatusBadge(translateLocal, BADGE_COLORS, skippedApproval)).toBeUndefined();
            expect(getBookingStatusBadge(translateLocal, BADGE_COLORS, passive)).toBeUndefined();
        });

        it('shows no badge for a status it does not know', () => {
            // Given a booking whose status is outside the known ones, like a new status from Spotnana
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Onyx can hold a status the type doesn't list yet
            const unknownStatus = buildBooking({status: 'onHold' as unknown as BookingApproval['status']});

            // When its badge is built
            // Then no badge shows, so the trip row renders instead of crashing on missing colors
            expect(getBookingStatusBadge(translateLocal, BADGE_COLORS, unknownStatus)).toBeUndefined();
        });
    });

    describe('getTripStatusFromBookings', () => {
        const {STATUS, TYPE} = CONST.TRAVEL.BOOKING_APPROVAL;

        it('keeps the trip outstanding while any booking still waits', () => {
            // Given a trip where one booking was approved and another still waits
            const tripData = buildTripData({[HOTEL_PNR_ID]: buildBooking({status: STATUS.APPROVED}), [FLIGHT_PNR_ID]: buildBooking()});

            // When its Spend status is worked out
            // Then it stays outstanding, like the backend's status
            expect(getTripStatusFromBookings(tripData, NOW)).toBe(CONST.SEARCH.TRIP_STATUS.OUTSTANDING);
        });

        it('rejects the trip only when every booking that needed approval was rejected', () => {
            // Given one trip where everything needing approval was rejected, and one where a booking was approved
            const passive = buildBooking({status: STATUS.APPROVED, approvalType: TYPE.PASSIVE});
            const allRejected = buildTripData({[HOTEL_PNR_ID]: buildBooking({status: STATUS.REJECTED}), [FLIGHT_PNR_ID]: passive});
            const partlyRejected = {
                tripID: 'trip',
                endDate: '2026-12-20',
                bookingApprovalState: {[HOTEL_PNR_ID]: buildBooking({status: STATUS.REJECTED}), [FLIGHT_PNR_ID]: buildBooking({status: STATUS.APPROVED})},
            };

            // When their Spend statuses are worked out
            // Then passive bookings don't keep a trip from being rejected, but an approved booking does
            expect(getTripStatusFromBookings(allRejected, NOW)).toBe(CONST.SEARCH.TRIP_STATUS.REJECTED);
            expect(getTripStatusFromBookings(partlyRejected, NOW)).toBe(CONST.SEARCH.TRIP_STATUS.UPCOMING);
        });

        it('falls back to where the trip is in time once nothing is left to decide', () => {
            // Given approved trips that end after and before today
            const bookings = {[HOTEL_PNR_ID]: buildBooking({status: STATUS.APPROVED})};

            // When their Spend statuses are worked out
            // Then a trip that hasn't ended is upcoming and one that has is done
            expect(getTripStatusFromBookings({tripID: 'trip', endDate: '2026-12-10', bookingApprovalState: bookings}, NOW)).toBe(CONST.SEARCH.TRIP_STATUS.UPCOMING);
            expect(getTripStatusFromBookings({tripID: 'trip', endDate: '2026-12-09', bookingApprovalState: bookings}, NOW)).toBe(CONST.SEARCH.TRIP_STATUS.DONE);
        });

        it.each(['2026-12-10', '2026-12-10T00:00:00'])('ends a trip with end date %s on the UTC date, like the backend', (endDate) => {
            // Given an approved trip ending Dec 10. The backend compares UTC dates, and Jest always runs in UTC, so the
            // times below sit right around UTC midnight, where a local-date comparison west or east of UTC would differ
            const bookings = {[HOTEL_PNR_ID]: buildBooking({status: STATUS.APPROVED})};
            const tripData = {tripID: 'trip', endDate, bookingApprovalState: bookings};

            // When the Spend status is worked out in the last minute of Dec 10 UTC and the first minute of Dec 11 UTC
            // Then the trip is upcoming until the UTC date passes the end date, and done right after
            expect(getTripStatusFromBookings(tripData, new Date('2026-12-10T23:59:00Z'))).toBe(CONST.SEARCH.TRIP_STATUS.UPCOMING);
            expect(getTripStatusFromBookings(tripData, new Date('2026-12-11T00:01:00Z'))).toBe(CONST.SEARCH.TRIP_STATUS.DONE);
        });
    });
});
