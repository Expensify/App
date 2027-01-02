import * as API from '@libs/API';
import type {AcceptSpotnanaTermsParams, ApproveTravelBookingsParams, RejectTravelBookingParams} from '@libs/API/parameters';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {buildOptimisticRejectReportActionComment, buildOptimisticTravelBookingDecisionReportAction} from '@libs/ReportUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';
import type {TripRoomData} from '@libs/TravelApprovalUtils';
import {canApproveAnyBooking, getTripStatusFromBookings} from '@libs/TravelApprovalUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import type {Report, ReportAction} from '@src/types/onyx';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import {getAllSnapshots} from './IOU';

/**
 * Accept Spotnana terms and conditions to receive a proper token used for authenticating further actions
 */
function acceptSpotnanaTerms(domain?: string, policyID?: string, taxID?: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_TRAVEL_SETTINGS | typeof ONYXKEYS.TRAVEL_PROVISIONING>> = [
        {
            onyxMethod: 'merge',
            key: ONYXKEYS.NVP_TRAVEL_SETTINGS,
            value: {
                hasAcceptedTerms: true,
            },
        },
        {
            onyxMethod: 'merge',
            key: ONYXKEYS.TRAVEL_PROVISIONING,
            value: {
                isLoading: true,
                errors: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.TRAVEL_PROVISIONING | typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: 'merge',
            key: ONYXKEYS.TRAVEL_PROVISIONING,
            value: {
                isLoading: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                travelSettings: {
                    hasAcceptedTerms: true,
                    ...(taxID ? {taxID} : {}),
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_TRAVEL_SETTINGS | typeof ONYXKEYS.TRAVEL_PROVISIONING>> = [
        {
            onyxMethod: 'merge',
            key: ONYXKEYS.NVP_TRAVEL_SETTINGS,
            value: {
                hasAcceptedTerms: false,
            },
        },
        {
            onyxMethod: 'merge',
            key: ONYXKEYS.TRAVEL_PROVISIONING,
            value: {
                isLoading: false,
            },
        },
    ];

    const params: AcceptSpotnanaTermsParams = {domainName: domain, policyID, taxID};

    // We need to call this API immediately to get the response and open the travel page.
    // See https://github.com/Expensify/App/pull/69769#discussion_r2368967354 for more info.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.ACCEPT_SPOTNANA_TERMS, params, {optimisticData, successData, failureData});
}

/**
 * Requests travel access and resolves whether the account can enable travel straight away. When it can't, the server
 * opens a guide review, so the request time is recorded to show the review is pending. When it can, any pending request
 * time is cleared so the account is no longer shown as under review. Rejects when the server returns an error.
 */
function requestTravelAccess(): Promise<boolean> {
    // We need the response to know whether to send the user to enable travel or show that their request is under review
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.REQUEST_TRAVEL_ACCESS, null).then((response) => {
        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            throw new Error(response?.message ?? 'RequestTravelAccess failed');
        }
        if (response.canSkipVerification) {
            Onyx.merge(ONYXKEYS.NVP_TRAVEL_SETTINGS, {lastTravelSignupRequestTime: null});
            return true;
        }
        Onyx.merge(ONYXKEYS.NVP_TRAVEL_SETTINGS, {lastTravelSignupRequestTime: Date.now().toString()});
        return false;
    });
}

function setTravelProvisioningTaxID(taxID: string) {
    Onyx.merge(ONYXKEYS.TRAVEL_PROVISIONING, {taxID});
}

function setTravelProvisioningDomain(domain: string) {
    Onyx.merge(ONYXKEYS.TRAVEL_PROVISIONING, {domain});
}

function setTravelProvisioningNextStep(nextStepRoute?: Route) {
    Onyx.merge(ONYXKEYS.TRAVEL_PROVISIONING, {nextStepRoute});
}

function setTravelProvisioningEnabledSteps(enabledSteps: string[]) {
    Onyx.merge(ONYXKEYS.TRAVEL_PROVISIONING, {enabledSteps});
}

function cleanupTravelProvisioningSession() {
    Onyx.merge(ONYXKEYS.TRAVEL_PROVISIONING, null);
}

type TravelBookingDecisionParams = {
    /** The trip room whose bookings are decided */
    tripRoomReport: OnyxEntry<Report>;

    /** The trip room's tripData, with the bookings' approval state before the decision */
    tripData: TripRoomData;

    currentUserAccountID: number;

    /** The copilot deciding on the user's behalf, if any */
    delegateAccountID?: number;

    /** The decided bookings' names by pnrID, for the message the decision posts in the trip room */
    bookingTitles?: Record<string, string>;
};

type TravelBookingDecisionOnyxKeys =
    | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
    | typeof ONYXKEYS.COLLECTION.REPORT
    | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
    | typeof ONYXKEYS.COLLECTION.SNAPSHOT
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE;

type BookingDecisionOnyxData = {
    optimisticData: Array<OnyxUpdate<TravelBookingDecisionOnyxKeys>>;
    successData: Array<OnyxUpdate<TravelBookingDecisionOnyxKeys>>;
    failureData: Array<OnyxUpdate<TravelBookingDecisionOnyxKeys>>;
};

type BookingApprovalStatus = ValueOf<typeof CONST.TRAVEL.BOOKING_APPROVAL.STATUS>;

type BookingDecision = ValueOf<typeof CONST.TRAVEL.BOOKING_APPROVAL.DECISION>;

/** The trip's tripData as it will be once the decision applies, used to work out what else the decision changes */
function getTripDataAfterDecision(tripData: TripRoomData, pnrIDs: string[], status: BookingApprovalStatus): TripRoomData {
    if (!tripData) {
        return undefined;
    }

    const previousStates = tripData.bookingApprovalState ?? {};
    const decidedStates: Record<string, BookingApproval> = {...previousStates};
    for (const pnrID of pnrIDs) {
        const previousState = previousStates[pnrID];
        if (previousState) {
            decidedStates[pnrID] = {...previousState, status};
        }
    }
    return {...tripData, bookingApprovalState: decidedStates};
}

/** Every place that shows a booking reads its approval state, so the new status shows everywhere at once, faded until the server confirms */
function buildBookingApprovalStateOnyxData(reportID: string, tripData: TripRoomData, pnrIDs: string[], status: BookingApprovalStatus): BookingDecisionOnyxData {
    const previousStates = tripData?.bookingApprovalState ?? {};
    const optimisticStates: Record<string, NullishDeep<BookingApproval>> = {};
    const successStates: Record<string, NullishDeep<BookingApproval>> = {};
    const failureStates: Record<string, NullishDeep<BookingApproval>> = {};
    for (const pnrID of pnrIDs) {
        optimisticStates[pnrID] = {status, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: null};
        successStates[pnrID] = {pendingAction: null};
        failureStates[pnrID] = {...previousStates[pnrID], pendingAction: null, errors: getMicroSecondOnyxErrorWithTranslationKey('travel.approval.genericError')};
    }

    const key = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}` as const;
    return {
        optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {tripData: {bookingApprovalState: optimisticStates}}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {tripData: {bookingApprovalState: successStates}}}],
        failureData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {tripData: {bookingApprovalState: failureStates}}}],
    };
}

/** Like expense approvals, the green dot goes away once nothing in the trip waits on the approver */
function buildOutstandingChildRequestOnyxData(tripRoomReport: Report, decidedTripData: TripRoomData, currentUserAccountID: number): BookingDecisionOnyxData {
    if (!tripRoomReport.hasOutstandingChildRequest) {
        return {optimisticData: [], successData: [], failureData: []};
    }

    // A failed decision puts its booking back to outstanding, so restore the dot even if a later decision cleared it
    const key = `${ONYXKEYS.COLLECTION.REPORT}${tripRoomReport.reportID}` as const;
    return {
        optimisticData: canApproveAnyBooking(decidedTripData, currentUserAccountID) ? [] : [{onyxMethod: Onyx.METHOD.MERGE, key, value: {hasOutstandingChildRequest: false}}],
        successData: [],
        failureData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {hasOutstandingChildRequest: true}}],
    };
}

/** Spend trip rows show the trip's status and Review from the search's own copy of the trip, so update both in every search that has the trip room */
function buildTripStatusSnapshotOnyxData(
    reportID: string,
    decidedTripData: TripRoomData,
    pnrIDs: string[],
    status: BookingApprovalStatus,
    currentUserAccountID: number,
): BookingDecisionOnyxData {
    const onyxData: BookingDecisionOnyxData = {optimisticData: [], successData: [], failureData: []};
    const tripStatus = getTripStatusFromBookings(decidedTripData);
    const tripRoomSearchKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const tripDataSearchKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}` as const;
    for (const snapshot of Object.values(getAllSnapshots() ?? {})) {
        const snapshotHash = snapshot?.search?.hash;
        const previousTripStatus = snapshot?.data?.[tripRoomSearchKey]?.status;
        if (snapshotHash === undefined || !previousTripStatus || previousTripStatus === CONST.SEARCH.TRIP_STATUS.CANCELED) {
            continue;
        }
        const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const;
        const optimisticSnapshotData: NullishDeep<SearchResultDataType> = {};
        const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
        if (previousTripStatus !== tripStatus) {
            optimisticSnapshotData[tripRoomSearchKey] = {status: tripStatus};
        }

        // Always roll back, since a later decision may have changed the status from this decision's optimistic state
        failureSnapshotData[tripRoomSearchKey] = {status: previousTripStatus};

        const previousBookingStates = snapshot?.data?.[tripDataSearchKey]?.tripData?.bookingApprovalState ?? {};
        const optimisticBookingStates: Record<string, NullishDeep<BookingApproval>> = {};
        const failureBookingStates: Record<string, NullishDeep<BookingApproval>> = {};
        for (const pnrID of pnrIDs) {
            const previousBookingStatus = previousBookingStates[pnrID]?.status;
            if (previousBookingStatus) {
                optimisticBookingStates[pnrID] = {status, decidedByAccountID: currentUserAccountID};
                failureBookingStates[pnrID] = {status: previousBookingStatus, decidedByAccountID: previousBookingStates[pnrID]?.decidedByAccountID ?? null};
            }
        }
        if (Object.keys(optimisticBookingStates).length) {
            optimisticSnapshotData[tripDataSearchKey] = {tripData: {bookingApprovalState: optimisticBookingStates}};
            failureSnapshotData[tripDataSearchKey] = {tripData: {bookingApprovalState: failureBookingStates}};
        }

        if (Object.keys(optimisticSnapshotData).length) {
            onyxData.optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {data: optimisticSnapshotData}});
        }
        onyxData.failureData.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {data: failureSnapshotData}});
    }
    return onyxData;
}

/** Spins the trip's Review in Spend while the decision is in flight, and takes the trip off Needs approval once nothing on it waits on the user */
function buildNeedsApprovalOnyxData(reportID: string, decidedTripData: TripRoomData, currentUserAccountID: number): BookingDecisionOnyxData {
    const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}` as const;
    const onyxData: BookingDecisionOnyxData = {
        optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isActionLoading: true}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isActionLoading: false}}],
        failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isActionLoading: false}}],
    };
    if (canApproveAnyBooking(decidedTripData, currentUserAccountID)) {
        return onyxData;
    }

    const needsApprovalHash = getSuggestedSearches(currentUserAccountID)[CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS].hash;
    const tripRoomSearchKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    if (getAllSnapshots()?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}${needsApprovalHash}`]?.data?.[tripRoomSearchKey]) {
        const removedTripData: NullishDeep<SearchResultDataType> = {};
        removedTripData[tripRoomSearchKey] = null;
        onyxData.successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${needsApprovalHash}`, value: {data: removedTripData}});
    }
    return onyxData;
}

/** Builds the Onyx updates for approving or rejecting bookings. A failure puts the previous state back with an error */
function buildBookingDecisionOnyxData(
    {tripRoomReport, tripData, currentUserAccountID}: TravelBookingDecisionParams,
    pnrIDs: string[],
    status: BookingApprovalStatus,
): BookingDecisionOnyxData {
    const reportID = tripRoomReport?.reportID;
    if (!reportID) {
        return {optimisticData: [], successData: [], failureData: []};
    }

    const decidedTripData = getTripDataAfterDecision(tripData, pnrIDs, status);
    const parts = [
        buildBookingApprovalStateOnyxData(reportID, tripData, pnrIDs, status),
        buildOutstandingChildRequestOnyxData(tripRoomReport, decidedTripData, currentUserAccountID),
        buildTripStatusSnapshotOnyxData(reportID, decidedTripData, pnrIDs, status, currentUserAccountID),
        buildNeedsApprovalOnyxData(reportID, decidedTripData, currentUserAccountID),
    ];
    return {
        optimisticData: parts.flatMap((part) => part.optimisticData),
        successData: parts.flatMap((part) => part.successData),
        failureData: parts.flatMap((part) => part.failureData),
    };
}

/** Posts one decision message per booking, so the traveler sees it right away. The backend creates its messages under the same IDs */
function buildDecisionReportActionsOnyxData(
    {tripRoomReport, currentUserAccountID, delegateAccountID, bookingTitles}: TravelBookingDecisionParams,
    pnrIDs: string[],
    decision: BookingDecision,
    created = DateUtils.getDBTime(),
): BookingDecisionOnyxData & {reportActionIDs: Record<string, string>} {
    const reportActionIDs: Record<string, string> = {};
    const reportID = tripRoomReport?.reportID;
    if (!reportID) {
        return {optimisticData: [], successData: [], failureData: [], reportActionIDs};
    }

    const optimisticActions: Record<string, ReportAction> = {};
    const successActions: Record<string, NullishDeep<ReportAction>> = {};
    const failureActions: Record<string, null> = {};
    for (const pnrID of pnrIDs) {
        const action = buildOptimisticTravelBookingDecisionReportAction(pnrID, bookingTitles?.[pnrID], decision, currentUserAccountID, delegateAccountID, created);
        reportActionIDs[pnrID] = action.reportActionID;
        optimisticActions[action.reportActionID] = action;
        successActions[action.reportActionID] = {pendingAction: null};
        failureActions[action.reportActionID] = null;
    }

    const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
    return {
        optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: optimisticActions}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: successActions}],
        failureData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: failureActions}],
        reportActionIDs,
    };
}

/** Approves the given bookings, and only those, so a booking added after the approver looked isn't approved by mistake */
function approveTravelBookings(decisionParams: TravelBookingDecisionParams, pnrIDs: string[]) {
    const reportID = decisionParams.tripRoomReport?.reportID;
    if (!reportID || pnrIDs.length === 0) {
        return;
    }

    const onyxData = buildBookingDecisionOnyxData(decisionParams, pnrIDs, CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED);
    const decisionActionsData = buildDecisionReportActionsOnyxData(decisionParams, pnrIDs, CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED);
    onyxData.optimisticData.push(...decisionActionsData.optimisticData);
    onyxData.successData.push(...decisionActionsData.successData);
    onyxData.failureData.push(...decisionActionsData.failureData);

    const params: ApproveTravelBookingsParams = {reportID, pnrIDs: JSON.stringify(pnrIDs), optimisticReportActionIDs: JSON.stringify(decisionActionsData.reportActionIDs)};
    API.write(WRITE_COMMANDS.APPROVE_TRAVEL_BOOKINGS, params, onyxData);
}

/** Rejects one booking. The reason is optional */
function rejectTravelBooking(decisionParams: TravelBookingDecisionParams, pnrID: string, reason?: string) {
    const reportID = decisionParams.tripRoomReport?.reportID;
    if (!reportID) {
        return;
    }

    const onyxData = buildBookingDecisionOnyxData(decisionParams, [pnrID], CONST.TRAVEL.BOOKING_APPROVAL.STATUS.REJECTED);
    const created = DateUtils.getDBTime();
    const decisionActionsData = buildDecisionReportActionsOnyxData(decisionParams, [pnrID], CONST.TRAVEL.BOOKING_APPROVAL.DECISION.REJECTED, created);
    onyxData.optimisticData.push(...decisionActionsData.optimisticData);
    onyxData.successData.push(...decisionActionsData.successData);
    onyxData.failureData.push(...decisionActionsData.failureData);

    const params: RejectTravelBookingParams = {reportID, pnrID, optimisticReportActionID: decisionActionsData.reportActionIDs[pnrID]};
    // The backend skips a blank reason, so one of only spaces would leave its comment pending forever
    const trimmedReason = reason?.trim();
    if (trimmedReason) {
        // The backend posts the reason as a comment in the trip room under this ID, so it shows right away like a reject expense comment
        const reasonReportAction = buildOptimisticRejectReportActionComment(trimmedReason, decisionParams.delegateAccountID, DateUtils.addMillisecondsFromDateTime(created, 1));
        params.reason = trimmedReason;
        params.reasonReportActionID = reasonReportAction.reportActionID;

        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        onyxData.optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {[reasonReportAction.reportActionID]: reasonReportAction}});
        onyxData.successData.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {[reasonReportAction.reportActionID]: {pendingAction: null}}});
        onyxData.failureData.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {[reasonReportAction.reportActionID]: null}});
    }
    API.write(WRITE_COMMANDS.REJECT_TRAVEL_BOOKING, params, onyxData);
}

/** Dismisses the error a failed approval decision left on a booking */
function clearTravelBookingErrors(tripRoomReportID: string | undefined, pnrID: string) {
    if (!tripRoomReportID) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${tripRoomReportID}`, {tripData: {bookingApprovalState: {[pnrID]: {errors: null}}}});
}

export {
    acceptSpotnanaTerms,
    approveTravelBookings,
    clearTravelBookingErrors,
    rejectTravelBooking,
    cleanupTravelProvisioningSession,
    requestTravelAccess,
    setTravelProvisioningDomain,
    setTravelProvisioningEnabledSteps,
    setTravelProvisioningNextStep,
    setTravelProvisioningTaxID,
};
