import {renderHook} from '@testing-library/react-native';

import useTravelBookingDecision from '@hooks/useTravelBookingDecision';

import {approveTravelBookings, rejectTravelBooking} from '@libs/actions/Travel';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getOriginalMessage} from '@libs/ReportActionsUtils';
import {isActionOfType} from '@libs/ReportActionTypeGuards';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';
import type {TripRoomData} from '@libs/TravelApprovalUtils';
import {getTripApproverAccountID} from '@libs/TravelApprovalUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/API');

const mockShowDecisionModal = jest.fn();
let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@hooks/useDecisionModal', () => () => ({showDecisionModal: mockShowDecisionModal}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (path: string) => path}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));

const mockWrite = jest.mocked(API.write);

const APPROVER_ACCOUNT_ID = 1;
const OTHER_APPROVER_ACCOUNT_ID = 2;
const TRIP_ROOM_ID = '100';
const SNAPSHOT_HASH = 42;
const HOTEL_PNR_ID = 'pnr-hotel';
const FLIGHT_PNR_ID = 'pnr-flight';

const reportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${TRIP_ROOM_ID}` as const;
const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${TRIP_ROOM_ID}` as const;
const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${SNAPSHOT_HASH}` as const;

function buildBooking(status: BookingApproval['status']): BookingApproval {
    return {status, approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.SOFT, approvalID: 'approval', approverAccountIDs: [APPROVER_ACCOUNT_ID]};
}

const tripRoomReport: Report = {reportID: TRIP_ROOM_ID, hasOutstandingChildRequest: true};

function buildTripData(hotelStatus: BookingApproval['status'], flightStatus: BookingApproval['status']): NonNullable<TripRoomData> {
    return {
        tripID: 'trip',
        endDate: '2099-01-01',
        bookingApprovalState: {[HOTEL_PNR_ID]: buildBooking(hotelStatus), [FLIGHT_PNR_ID]: buildBooking(flightStatus)},
    };
}

/** Applies what the request would write, so the test reads Onyx the way the app does */
async function applyOnyxData(dataType: 'optimisticData' | 'successData' | 'failureData') {
    const onyxData = mockWrite.mock.calls.at(0)?.[2];
    await Onyx.update(onyxData?.[dataType] ?? []);
    await waitForBatchedUpdates();
}

async function setUpTrip(tripData: NonNullable<TripRoomData>) {
    await Onyx.set(reportNameValuePairsKey, {tripData});
    await Onyx.set(reportKey, tripRoomReport);
    await Onyx.merge(snapshotKey, {search: {hash: SNAPSHOT_HASH}, data: {[reportKey]: {...tripRoomReport, status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING}}});
    await waitForBatchedUpdates();
}

describe('Travel booking decisions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockWrite.mockClear();
        mockShowDecisionModal.mockClear();
        mockIsOffline = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('shows an approval right away everywhere, then rolls it back with an error when it fails', async () => {
        // Given an approver with one outstanding booking left in the trip
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED);
        await setUpTrip(tripData);

        // When they approve it
        approveTravelBookings({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, [HOTEL_PNR_ID]);
        await applyOnyxData('optimisticData');

        // Then only that booking is sent, and it shows approved and pending before the server answers
        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.APPROVE_TRAVEL_BOOKINGS,
            expect.objectContaining({reportID: TRIP_ROOM_ID, pnrIDs: JSON.stringify([HOTEL_PNR_ID])}),
            expect.anything(),
        );
        let reportNameValuePairs = await getOnyxValue(reportNameValuePairsKey);
        expect(reportNameValuePairs?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID]).toMatchObject({status: 'approved', pendingAction: 'update'});

        // And nothing waits on the approver anymore, so the green dot clears and the Spend row stops being outstanding
        expect((await getOnyxValue(reportKey))?.hasOutstandingChildRequest).toBe(false);
        let snapshot = await getOnyxValue(snapshotKey);
        expect(snapshot?.data?.[reportKey]).toMatchObject({status: CONST.SEARCH.TRIP_STATUS.UPCOMING});

        // When the server fails it
        await applyOnyxData('failureData');

        // Then the booking, the green dot and the Spend row go back to outstanding, with an error to dismiss
        reportNameValuePairs = await getOnyxValue(reportNameValuePairsKey);
        const hotelBooking = reportNameValuePairs?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID];
        expect(hotelBooking?.status).toBe('outstanding');
        expect(hotelBooking?.pendingAction).toBeFalsy();
        expect(hotelBooking?.errors).toBeTruthy();
        expect((await getOnyxValue(reportKey))?.hasOutstandingChildRequest).toBe(true);
        snapshot = await getOnyxValue(snapshotKey);
        expect(snapshot?.data?.[reportKey]).toMatchObject({status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING});
    });

    it('spins Review while the decision is in flight, and takes the trip off Needs approval once nothing waits on the approver', async () => {
        // Given a trip listed in Needs approval and in Trips, with two bookings waiting on the approver
        const needsApprovalKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${getSuggestedSearches(APPROVER_ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS].hash}` as const;
        const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${TRIP_ROOM_ID}` as const;
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        await setUpTrip(tripData);
        await Onyx.merge(needsApprovalKey, {data: {[reportKey]: {...tripRoomReport, status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING}}});

        // When they reject one booking, while the other still waits on them
        rejectTravelBooking({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, HOTEL_PNR_ID);
        await applyOnyxData('optimisticData');

        // Then Review spins until the server answers, and the trip stays in Needs approval since the flight still waits
        expect((await getOnyxValue(loadingStateKey))?.isActionLoading).toBe(true);
        await applyOnyxData('successData');
        expect((await getOnyxValue(loadingStateKey))?.isActionLoading).toBe(false);
        expect((await getOnyxValue(needsApprovalKey))?.data?.[reportKey]).toBeTruthy();

        // When they then approve the flight, the last booking waiting on them
        mockWrite.mockClear();
        const decidedTripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.REJECTED, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        approveTravelBookings({tripRoomReport, tripData: decidedTripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, [FLIGHT_PNR_ID]);
        await applyOnyxData('optimisticData');
        await applyOnyxData('successData');

        // Then the trip leaves Needs approval, like an approved expense report leaves its list, and stays in Trips
        expect((await getOnyxValue(needsApprovalKey))?.data?.[reportKey]).toBeUndefined();
        expect((await getOnyxValue(snapshotKey))?.data?.[reportKey]).toBeTruthy();
    });

    it("updates the booking in the search's copy of the trip, so the Spend row stops offering Review, and rolls it back when it fails", async () => {
        // Given a Spend search that loaded the trip while the hotel waited on the approver
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED);
        await setUpTrip(tripData);
        await Onyx.merge(snapshotKey, {data: {[reportNameValuePairsKey]: {tripData}}});
        await waitForBatchedUpdates();

        // When they approve the hotel
        approveTravelBookings({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, [HOTEL_PNR_ID]);
        await applyOnyxData('optimisticData');

        // Then the search's copy shows the hotel approved too, so the row reads the same decision as the trip room
        let snapshot = await getOnyxValue(snapshotKey);
        expect(snapshot?.data?.[reportNameValuePairsKey]?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID]?.status).toBe(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED);

        // When the server fails it
        await applyOnyxData('failureData');

        // Then the search's copy goes back to outstanding, so the row offers Review again
        snapshot = await getOnyxValue(snapshotKey);
        expect(snapshot?.data?.[reportNameValuePairsKey]?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID]?.status).toBe(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
    });

    it("shows the user in the Approver column once they decide, even when they aren't the booking's first approver, and rolls it back when it fails", async () => {
        // Given a Spend search that loaded a trip whose only outstanding booking waits on another approver and then the user
        const tripData: NonNullable<TripRoomData> = {
            tripID: 'trip',
            endDate: '2099-01-01',
            bookingApprovalState: {
                [HOTEL_PNR_ID]: {...buildBooking(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING), approverAccountIDs: [OTHER_APPROVER_ACCOUNT_ID, APPROVER_ACCOUNT_ID]},
            },
        };
        await setUpTrip(tripData);
        await Onyx.merge(snapshotKey, {data: {[reportNameValuePairsKey]: {tripData}}});
        await waitForBatchedUpdates();

        // When the user approves it
        approveTravelBookings({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, [HOTEL_PNR_ID]);
        await applyOnyxData('optimisticData');

        // Then nothing waits on anyone, and the Approver column shows the user who decided, not the first approver
        let snapshot = await getOnyxValue(snapshotKey);
        const decidedTripData = snapshot?.data?.[reportNameValuePairsKey]?.tripData;
        expect(getTripApproverAccountID(decidedTripData, APPROVER_ACCOUNT_ID)).toBe(APPROVER_ACCOUNT_ID);
        expect(getTripApproverAccountID(decidedTripData, OTHER_APPROVER_ACCOUNT_ID)).toBe(APPROVER_ACCOUNT_ID);

        // When the server fails it
        await applyOnyxData('failureData');

        // Then the booking has no decider again, so it waits on its first approver
        snapshot = await getOnyxValue(snapshotKey);
        const hotelBooking = snapshot?.data?.[reportNameValuePairsKey]?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID];
        expect(hotelBooking?.status).toBe(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        expect(hotelBooking?.decidedByAccountID).toBeUndefined();
    });

    it('shows a rejection right away and keeps the green dot while another booking still waits on the approver', async () => {
        // Given an approver with two outstanding bookings
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        await setUpTrip(tripData);

        // When they reject one with a reason
        rejectTravelBooking({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, HOTEL_PNR_ID, 'Too expensive');
        await applyOnyxData('optimisticData');

        // Then the rejection is sent with its reason and shows right away
        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.REJECT_TRAVEL_BOOKING,
            expect.objectContaining({reportID: TRIP_ROOM_ID, pnrID: HOTEL_PNR_ID, reason: 'Too expensive'}),
            expect.anything(),
        );
        const reportNameValuePairs = await getOnyxValue(reportNameValuePairsKey);
        expect(reportNameValuePairs?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID]).toMatchObject({status: 'rejected', pendingAction: 'update'});

        // And the flight still waits on them, so the green dot and the outstanding Spend row stay
        expect((await getOnyxValue(reportKey))?.hasOutstandingChildRequest).toBe(true);
        const snapshot = await getOnyxValue(snapshotKey);
        expect(snapshot?.data?.[reportKey]).toMatchObject({status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING});

        // When the server confirms
        await applyOnyxData('successData');

        // Then the booking stops showing as pending
        const confirmed = await getOnyxValue(reportNameValuePairsKey);
        expect(confirmed?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID]?.pendingAction).toBeFalsy();
    });

    it('shows the reject reason as a comment right away, under the ID the backend posts it with', async () => {
        // Given an approver with an outstanding hotel
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        await setUpTrip(tripData);
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TRIP_ROOM_ID}` as const;

        // When they reject it with a reason
        rejectTravelBooking({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, HOTEL_PNR_ID, '  Too expensive  ');
        await applyOnyxData('optimisticData');

        // Then the reason shows in the trip room as a pending comment with the ID that was sent, so the backend's comment replaces it
        const reasonReportAction = Object.values((await getOnyxValue(reportActionsKey)) ?? {}).find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.REJECT_TRAVEL_BOOKING, expect.objectContaining({reasonReportActionID: reasonReportAction?.reportActionID}), expect.anything());
        expect(reasonReportAction).toMatchObject({
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            message: [expect.objectContaining({text: 'Too expensive'})],
        });
        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.REJECT_TRAVEL_BOOKING, expect.objectContaining({reason: 'Too expensive'}), expect.anything());

        // When the rejection fails
        await applyOnyxData('failureData');

        // Then the comment goes away with it, since the booking is outstanding again
        const reportActionsAfterFailure = Object.values((await getOnyxValue(reportActionsKey)) ?? {});
        expect(reportActionsAfterFailure.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT)).toBeUndefined();
    });

    it.each([
        {case: 'without a reason', reason: undefined},
        {case: 'with a reason of only spaces', reason: '   '},
    ])('adds no comment when the booking is rejected $case', async ({reason}) => {
        // Given an approver with an outstanding hotel
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        await setUpTrip(tripData);

        // When they reject it with no reason the backend would post, since it skips a blank one
        rejectTravelBooking({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, HOTEL_PNR_ID, reason);
        await applyOnyxData('optimisticData');

        // Then nothing is posted, so no comment ID is sent and the trip room only gets the decision message
        const params = mockWrite.mock.calls.at(0)?.[1];
        expect(params).toMatchObject({reportID: TRIP_ROOM_ID, pnrID: HOTEL_PNR_ID});
        expect(params).not.toHaveProperty('reason');
        expect(params).not.toHaveProperty('reasonReportActionID');
        const reportActions = Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TRIP_ROOM_ID}`)) ?? {});
        expect(reportActions.map((action) => action.actionName)).toEqual([CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION]);
    });

    it('posts a decision message for each approved booking right away, and removes them when the approval fails', async () => {
        // Given an approver with two outstanding bookings
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        await setUpTrip(tripData);
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TRIP_ROOM_ID}` as const;
        const bookingTitles = {[HOTEL_PNR_ID]: '2 nights in Oslo', [FLIGHT_PNR_ID]: 'Flight to Oslo'};

        // When they approve both
        approveTravelBookings({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID, bookingTitles}, [HOTEL_PNR_ID, FLIGHT_PNR_ID]);
        await applyOnyxData('optimisticData');

        // Then the trip room shows a pending message from the approver for each booking, under the IDs sent to the backend so its messages replace them
        let reportActions = await getOnyxValue(reportActionsKey);
        const decisionActions = Object.values(reportActions ?? {}).filter((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION));
        expect(decisionActions).toHaveLength(2);
        expect(decisionActions.map((action) => getOriginalMessage(action))).toEqual(
            expect.arrayContaining([
                {pnrID: HOTEL_PNR_ID, bookingTitle: '2 nights in Oslo', decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED},
                {pnrID: FLIGHT_PNR_ID, bookingTitle: 'Flight to Oslo', decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED},
            ]),
        );
        for (const action of decisionActions) {
            expect(action).toMatchObject({actorAccountID: APPROVER_ACCOUNT_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});
        }
        const getDecisionReportActionID = (pnrID: string) =>
            Object.values(reportActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION) && getOriginalMessage(action)?.pnrID === pnrID)
                ?.reportActionID;
        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.APPROVE_TRAVEL_BOOKINGS,
            expect.objectContaining({
                optimisticReportActionIDs: JSON.stringify({[HOTEL_PNR_ID]: getDecisionReportActionID(HOTEL_PNR_ID), [FLIGHT_PNR_ID]: getDecisionReportActionID(FLIGHT_PNR_ID)}),
            }),
            expect.anything(),
        );

        // When the approval fails
        await applyOnyxData('failureData');

        // Then the messages go away, since the bookings are outstanding again
        reportActions = await getOnyxValue(reportActionsKey);
        expect(Object.keys(reportActions ?? {})).toHaveLength(0);
    });

    it('posts the rejection message before the reason comment, and keeps it once the server confirms', async () => {
        // Given an approver with an outstanding flight
        const tripData = buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING);
        await setUpTrip(tripData);
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TRIP_ROOM_ID}` as const;

        // When they reject it with a reason
        rejectTravelBooking({tripRoomReport, tripData, currentUserAccountID: APPROVER_ACCOUNT_ID, bookingTitles: {[FLIGHT_PNR_ID]: 'Flight to Oslo'}}, FLIGHT_PNR_ID, 'Too expensive');
        await applyOnyxData('optimisticData');

        // Then the rejection message is sent with its ID and reads before the reason, like a rejected expense
        const reportActions = Object.values((await getOnyxValue(reportActionsKey)) ?? {});
        const decisionAction = reportActions.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION);
        const reasonAction = reportActions.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.REJECT_TRAVEL_BOOKING, expect.objectContaining({optimisticReportActionID: decisionAction?.reportActionID}), expect.anything());
        expect(decisionAction).toMatchObject({
            originalMessage: {pnrID: FLIGHT_PNR_ID, bookingTitle: 'Flight to Oslo', decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.REJECTED},
        });
        expect((decisionAction?.created ?? '') < (reasonAction?.created ?? '')).toBe(true);

        // When the server confirms
        await applyOnyxData('successData');

        // Then the message stays and stops showing as pending
        const confirmedDecisionAction = Object.values((await getOnyxValue(reportActionsKey)) ?? {}).find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION);
        expect(confirmedDecisionAction).toBeDefined();
        expect(confirmedDecisionAction?.pendingAction).toBeFalsy();
    });

    it('puts the trip back to outstanding when the first of two back-to-back approvals fails', async () => {
        // Given an approver with two outstanding bookings
        await setUpTrip(buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING));

        // When they approve the hotel, then the flight before the hotel's request settles, reading the trip as the app would
        const hotelTripData = (await getOnyxValue(reportNameValuePairsKey))?.tripData;
        approveTravelBookings({tripRoomReport: await getOnyxValue(reportKey), tripData: hotelTripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, [HOTEL_PNR_ID]);
        await Onyx.update(mockWrite.mock.calls.at(0)?.[2]?.optimisticData ?? []);
        await waitForBatchedUpdates();
        const flightTripData = (await getOnyxValue(reportNameValuePairsKey))?.tripData;
        approveTravelBookings({tripRoomReport: await getOnyxValue(reportKey), tripData: flightTripData, currentUserAccountID: APPROVER_ACCOUNT_ID}, [FLIGHT_PNR_ID]);
        await Onyx.update(mockWrite.mock.calls.at(1)?.[2]?.optimisticData ?? []);
        await waitForBatchedUpdates();

        // And the server fails the hotel, then confirms the flight, in the order the requests were sent
        await Onyx.update(mockWrite.mock.calls.at(0)?.[2]?.failureData ?? []);
        await Onyx.update(mockWrite.mock.calls.at(1)?.[2]?.successData ?? []);
        await waitForBatchedUpdates();

        // Then the hotel still waits on the approver, so the green dot and the outstanding Spend row come back
        expect((await getOnyxValue(reportNameValuePairsKey))?.tripData?.bookingApprovalState?.[HOTEL_PNR_ID]?.status).toBe('outstanding');
        expect((await getOnyxValue(reportKey))?.hasOutstandingChildRequest).toBe(true);
        expect((await getOnyxValue(snapshotKey))?.data?.[reportKey]).toMatchObject({status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING});
    });

    it('blocks Approve and Reject offline and shows the offline message instead of queuing them', async () => {
        // Given an approver who is offline, since a queued decision could reach Spotnana after the deadline decided the booking
        await setUpTrip(buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING));
        mockIsOffline = true;
        const {result} = renderHook(() => useTravelBookingDecision(tripRoomReport));

        // When they tap Approve and Reject
        result.current.approveBookings([HOTEL_PNR_ID, FLIGHT_PNR_ID]);
        result.current.rejectBooking(HOTEL_PNR_ID);

        // Then nothing is sent and the offline message shows each time
        expect(mockWrite).not.toHaveBeenCalled();
        expect(mockShowDecisionModal).toHaveBeenCalledTimes(2);
        expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.youAppearToBeOffline'}));
    });

    it('sends the decision when online', async () => {
        // Given an approver who is online
        await setUpTrip(buildTripData(CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING));
        const {result} = renderHook(() => useTravelBookingDecision(tripRoomReport));
        await waitForBatchedUpdates();

        // When they tap Approve all
        result.current.approveBookings([HOTEL_PNR_ID, FLIGHT_PNR_ID]);

        // Then both bookings are sent and no offline message shows
        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.APPROVE_TRAVEL_BOOKINGS,
            expect.objectContaining({reportID: TRIP_ROOM_ID, pnrIDs: JSON.stringify([HOTEL_PNR_ID, FLIGHT_PNR_ID])}),
            expect.anything(),
        );
        expect(mockShowDecisionModal).not.toHaveBeenCalled();
    });
});
