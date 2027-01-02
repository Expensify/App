import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import type {
    ChangeTransactionsReportParams,
    DismissViolationParams,
    GetCommuterExclusionPreviewParams,
    GetDuplicateTransactionDetailsParams,
    GetRouteParams,
    MarkAsCashParams,
    TransactionThreadInfo,
    UndeleteTransactionsParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import type {CommuterExclusionCustomUnitUpdate, MileageRate} from '@libs/DistanceRequestUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import getTransactionFromTransactionListItem from '@libs/getTransactionFromTransactionListItem';
import {toLocaleDigit} from '@libs/LocaleDigitUtils';
import {translateLocal} from '@libs/Localize';
import Log from '@libs/Log';
import {getIsOffline} from '@libs/NetworkState';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import * as NumberUtils from '@libs/NumberUtils';
import {rand64, roundToTwoDecimalPlaces} from '@libs/NumberUtils';
import {getDistanceRateCustomUnitRate, getPolicyForDistanceRateID, hasDependentTags, isGroupPolicy} from '@libs/PolicyUtils';
import {
    createIOUActionForReportIDLookup,
    getAllReportActions,
    getIOUActionForReportID,
    getOriginalMessage,
    isActionableTrackExpense,
    isModifiedExpenseAction,
} from '@libs/ReportActionsUtils';
import {getReportTransactions} from '@libs/ReportTransactions';
import {
    buildOptimisticCreatedReportAction,
    buildOptimisticDismissedViolationReportAction,
    buildOptimisticModifiedExpenseReportAction,
    buildOptimisticMovedTransactionAction,
    buildOptimisticSelfDMReport,
    buildOptimisticUndeletedTransactionAction,
    buildOptimisticUnHoldReportAction,
    buildOptimisticUnreportedTransactionAction,
    buildTransactionThread,
    findSelfDMReportID,
    getIOUReportActionMessage,
    getReimbursableTotal,
    getTransactionDetails,
    getUnheldReimbursableTotal,
    hasViolations as hasViolationsReportUtils,
    isExpenseReport,
    isOpenReport,
    isReportTotalPending,
    shouldEnableNegative,
} from '@libs/ReportUtils';
import {
    getAmount as getTransactionAmount,
    getCurrency,
    getDistanceInMeters,
    getMerchant,
    hasAppliedCommuterExclusion,
    hasSubmissionBlockingViolationInList,
    isDeletedTransaction,
    isDistanceRequest,
    isFetchingWaypointsFromServer,
    isManagedCardTransaction,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    isOnHold,
    isTransactionOwner,
    shouldClearConvertedAmount,
    waypointHasValidAddress,
} from '@libs/TransactionUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    CardList,
    PersonalDetails,
    Policy,
    PolicyCategories,
    PolicyTagLists,
    RecentWaypoint,
    Report,
    ReportAction,
    ReportActions,
    ReviewDuplicates,
    Rule,
    Transaction,
    TransactionViolation,
    TransactionViolations,
} from '@src/types/onyx';
import type {OriginalMessageModifiedExpense} from '@src/types/onyx/OriginalMessage';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Unit} from '@src/types/onyx/Policy';
import type {OnyxData} from '@src/types/onyx/Request';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import type {Waypoint, WaypointCollection} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type TransactionState from '@src/types/utils/TransactionStateType';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxKey, OnyxUpdate} from 'react-native-onyx';

import {getUnixTime} from 'date-fns';
import lodashClone from 'lodash/clone';
import Onyx from 'react-native-onyx';

import {getSearchOnyxUpdate} from './IOU/SearchUpdate';
import {removeActiveTransactionIDsForReport} from './TransactionThreadNavigation';

type SaveWaypointProps = {
    transactionID: string;
    index: string;
    waypoint: RecentWaypoint | null;
    isDraft?: boolean;
    recentWaypointsList?: RecentWaypoint[];
    isSplitDraftTransaction?: boolean;
};

function saveWaypoint({transactionID, index, waypoint, isDraft = false, recentWaypointsList = [], isSplitDraftTransaction = false}: SaveWaypointProps) {
    let key: OnyxKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`;
    if (isDraft) {
        key = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`;
    } else if (isSplitDraftTransaction) {
        key = `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`;
    }
    // Saving a waypoint should completely overwrite the existing one at the given index (if any).
    // Onyx merge performs noop on undefined fields. Thus we should fallback to null so the existing fields are cleared.
    const waypointOnyxUpdate: Required<NullishDeep<RecentWaypoint>> | null = waypoint
        ? {
              name: waypoint.name ?? null,
              address: waypoint.address ?? null,
              lat: waypoint.lat ?? null,
              lng: waypoint.lng ?? null,
              keyForList: waypoint.keyForList ?? null,
              pendingAction: waypoint.pendingAction ?? null,
          }
        : null;

    Onyx.merge(key, {
        comment: {
            waypoints: {
                [`waypoint${index}`]: waypointOnyxUpdate,
            },
            customUnit: {
                quantity: null,
                // Belongs to the routes computed for the old waypoints. Leaving it would make `getSelectedRouteKey`
                // distance-match the refetched routes against it and pick a route the user never selected.
                routeDistanceMeters: null,
            },
            // The routes are cleared below, so the previously selected alternate route no longer exists
            selectedRouteKey: null,
        },
        // We want to reset the amount only for draft transactions (when creating the expense).
        // When modifying an existing transaction, the amount will be updated on the actual IOU update operation.
        ...(isDraft && {amount: CONST.IOU.DEFAULT_AMOUNT}),
        // Empty out errors when we're saving a new waypoint as this indicates the user is updating their input
        errorFields: {
            route: null,
        },

        // Clear all existing routes so that we don't show stale routes (backend may return multiple alternatives)
        routes: null,

        // Decided for the trip the cleared routes described, so it cannot speak for the edited one. The route
        // response that replaces the routes carries the matching decision with it.
        commuterExclusionPreview: null,

        // A waypoint edit means the trip no longer matches a reused route, so route fetching must run again
        isReusedRoute: null,
    });

    // If current location is used, we would want to avoid saving it as a recent waypoint. This prevents the 'Your Location'
    // text from showing up in the address search suggestions
    if (waypoint?.address === CONST.YOUR_LOCATION_TEXT) {
        return;
    }
    const recentWaypointAlreadyExists = recentWaypointsList.find((recentWaypoint) => recentWaypoint?.address === waypoint?.address);
    if (!recentWaypointAlreadyExists && waypoint !== null) {
        const clonedWaypoints = lodashClone(recentWaypointsList);
        const updatedWaypoint = {...waypoint, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
        clonedWaypoints.unshift(updatedWaypoint);
        Onyx.merge(ONYXKEYS.NVP_RECENT_WAYPOINTS, clonedWaypoints.slice(0, CONST.RECENT_WAYPOINTS_NUMBER));
    }
}

function removeWaypoint(transaction: OnyxEntry<Transaction>, currentIndex: string, isDraft?: boolean, splitDraftTransaction?: OnyxEntry<Transaction>): Promise<void | void[]> {
    // Check if there's a split draft transaction for editing split expenses
    const shouldUseSplitDraft = !isDraft && !!splitDraftTransaction;
    const currentTransaction = shouldUseSplitDraft ? splitDraftTransaction : transaction;

    if (!currentTransaction?.transactionID) {
        return Promise.resolve();
    }

    // Index comes from the route params and is a string
    const index = Number(currentIndex);
    if (index === -1) {
        return Promise.resolve();
    }
    const existingWaypoints = currentTransaction?.comment?.waypoints ?? {};
    const totalWaypoints = Object.keys(existingWaypoints).length;

    const waypointValues = Object.values(existingWaypoints);
    const removed = waypointValues.splice(index, 1);
    if (removed.length === 0) {
        return Promise.resolve();
    }

    const isRemovedWaypointEmpty = removed.length > 0 && !waypointHasValidAddress(removed.at(0) ?? {});

    // When there are only two waypoints we are adding empty waypoint back
    if (totalWaypoints === 2 && (index === 0 || index === totalWaypoints - 1)) {
        waypointValues.splice(index, 0, {});
    }

    const reIndexedWaypoints: WaypointCollection = {};
    for (const [idx, waypoint] of waypointValues.entries()) {
        reIndexedWaypoints[`waypoint${idx}`] = waypoint;
    }

    // Onyx.merge won't remove the null nested object values, this is a workaround
    // to remove nested keys while also preserving other object keys
    // Doing a deep clone of the transaction to avoid mutating the original object and running into a cache issue when using Onyx.set
    let newTransaction: Transaction = {
        ...currentTransaction,
        // A waypoint edit means the trip no longer matches a reused route, so route fetching must run again
        isReusedRoute: null,
        comment: {
            ...currentTransaction?.comment,
            waypoints: reIndexedWaypoints,
            customUnit: {
                ...currentTransaction?.comment?.customUnit,
                quantity: null,
            },
        },
        // We want to reset the amount only for draft transactions (when creating the expense).
        // When modifying an existing transaction, the amount will be updated on the actual IOU update operation.
        ...(isDraft && {amount: CONST.IOU.DEFAULT_AMOUNT}),
    };

    if (!isRemovedWaypointEmpty) {
        const {routes, ...transactionWithoutRoutes} = newTransaction;
        newTransaction = {
            ...transactionWithoutRoutes,
            comment: {
                ...newTransaction.comment,
                customUnit: {
                    ...newTransaction.comment?.customUnit,
                    // Belongs to the route computed for the old waypoints. Leaving it would make `getSelectedRouteKey`
                    // distance-match the refetched routes against it and pick a route the user never selected.
                    routeDistanceMeters: null,
                },
                // The routes are cleared above, so the previously selected alternate route no longer exists
                selectedRouteKey: null,
            },
            // Clear any errors that may be present, which apply to the old route
            errorFields: {
                route: null,
            },
            // A waypoint edit means the trip no longer matches a reused route, so route fetching must run again
            isReusedRoute: undefined,
        };
    }
    if (shouldUseSplitDraft) {
        return Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${currentTransaction?.transactionID}` as const, newTransaction);
    }
    if (isDraft) {
        return Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${currentTransaction?.transactionID}` as const, newTransaction);
    }
    return Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${currentTransaction?.transactionID}` as const, newTransaction);
}

function getOnyxDataForRouteRequest(
    transactionID: string,
    transactionState: TransactionState = CONST.TRANSACTION.STATE.CURRENT,
): OnyxData<
    typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT | typeof ONYXKEYS.COLLECTION.TRANSACTION_BACKUP | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT
> {
    let keyPrefix;
    switch (transactionState) {
        case CONST.TRANSACTION.STATE.DRAFT:
            keyPrefix = ONYXKEYS.COLLECTION.TRANSACTION_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.SPLIT_DRAFT:
            keyPrefix = ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.BACKUP:
            keyPrefix = ONYXKEYS.COLLECTION.TRANSACTION_BACKUP;
            break;
        case CONST.TRANSACTION.STATE.CURRENT:
        default:
            keyPrefix = ONYXKEYS.COLLECTION.TRANSACTION;
            break;
    }

    return {
        optimisticData: [
            {
                // Clears any potentially stale error messages from fetching the route
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${keyPrefix}${transactionID}`,
                value: {
                    comment: {
                        isLoading: true,
                    },
                },
            },
        ],
        // The route and failure are sent back via pusher in the BE, we are just clearing the loading state here
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${keyPrefix}${transactionID}`,
                value: {
                    comment: {
                        isLoading: false,
                    },
                    // When the user opens the distance request editor and changes the connection from offline to online,
                    // the transaction's pendingFields and pendingAction will be removed, but not transactionBackup.
                    // We clear the pendingFields and pendingAction for the backup here to ensure consistency with the transaction.
                    // Without this, the map will not be clickable if the user dismisses the distance request editor without saving.
                    ...(transactionState === CONST.TRANSACTION.STATE.BACKUP && {
                        pendingFields: {waypoints: null},
                        pendingAction: null,
                    }),
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${keyPrefix}${transactionID}`,
                value: {
                    comment: {
                        isLoading: false,
                    },
                },
            },
        ],
    };
}

/**
 * Sanitizes the waypoints data to only include allowed fields for API requests.
 * Only keeps: name (optional), address, lat, lng
 *
 * @param waypoints - The collection of waypoints to sanitize.
 * @returns The sanitized collection of waypoints with only allowed fields.
 */
function sanitizeWaypointsForAPI(waypoints: WaypointCollection): WaypointCollection {
    return Object.entries(waypoints).reduce((acc: WaypointCollection, [key, waypoint]) => {
        if (!waypoint) {
            return acc;
        }

        const sanitizedWaypoint: Record<string, string | number> = {};

        if (waypoint.name !== undefined) {
            sanitizedWaypoint.name = waypoint.name;
        }
        if (waypoint.address !== undefined) {
            sanitizedWaypoint.address = waypoint.address;
        }
        if (waypoint.lat !== undefined) {
            sanitizedWaypoint.lat = waypoint.lat;
        }
        if (waypoint.lng !== undefined) {
            sanitizedWaypoint.lng = waypoint.lng;
        }

        acc[key] = sanitizedWaypoint;
        return acc;
    }, {});
}

/**
 * Sanitizes waypoints and serializes them to a JSON string for API params.
 * Preserves keyForList and other Onyx-only fields by sanitizing at the serialization boundary
 * rather than when building transactionChanges.
 */
function stringifyWaypointsForAPI(waypoints: WaypointCollection): string {
    return JSON.stringify(sanitizeWaypointsForAPI(waypoints));
}

/**
 * Gets the route for a set of waypoints
 * Used so we can generate a map view of the provided waypoints
 */

function getRoute(transactionID: string, waypoints: WaypointCollection, routeType: TransactionState = CONST.TRANSACTION.STATE.CURRENT, policyID?: string) {
    const parameters: GetRouteParams = {
        transactionID,
        waypoints: stringifyWaypointsForAPI(waypoints),
        policyID,
    };

    let command;
    switch (routeType) {
        case CONST.TRANSACTION.STATE.DRAFT:
            command = READ_COMMANDS.GET_ROUTE_FOR_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.SPLIT_DRAFT:
            command = READ_COMMANDS.GET_ROUTE_FOR_SPLIT_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.CURRENT:
            command = READ_COMMANDS.GET_ROUTE;
            break;
        case CONST.TRANSACTION.STATE.BACKUP:
            command = READ_COMMANDS.GET_ROUTE_FOR_BACKUP;
            break;
        default:
            throw new Error('Invalid route type');
    }

    API.read(command, parameters, getOnyxDataForRouteRequest(transactionID, routeType));
}

/**
 * Asks the backend how much of a saved distance expense's trip is the member's commute, which it stores on the
 * expense as its commuter exclusion preview. Matching the trip against the member's home and office takes geocoding
 * only the backend does, so the app reads it before the owner picks a new date that could make the commute excluded.
 */
function getCommuterExclusionPreview(transactionID: string) {
    const parameters: GetCommuterExclusionPreviewParams = {transactionID};
    API.read(READ_COMMANDS.GET_COMMUTER_EXCLUSION_PREVIEW, parameters);
}

/**
 * Updates all waypoints stored in the transaction specified by the provided transactionID.
 *
 * @param transactionID - The ID of the transaction to be updated
 * @param waypoints - An object containing all the waypoints which will replace the existing ones.
 * @param transactionState - The state of the transaction that should be updated
 * @param existingWaypoints - The existing waypoints before update, used to clear extra waypoints when new waypoints are fewer
 */
function updateWaypoints(
    transactionID: string,
    waypoints: WaypointCollection,
    transactionState: TransactionState = CONST.TRANSACTION.STATE.CURRENT,
    existingWaypoints?: WaypointCollection,
): Promise<void | void[]> {
    const allWaypointKeys = [...new Set([...Object.keys(existingWaypoints ?? {}), ...Object.keys(waypoints)])];

    // Updating waypoints should completely overwrite the existing ones.
    // Onyx merge performs noop on undefined fields. Thus we should fallback to null so the existing fields are cleared.
    const waypointsOnyxUpdate = allWaypointKeys.reduce(
        (acc, key) => {
            const waypoint = waypoints[key];
            if (!waypoint) {
                acc[key] = null;
                return acc;
            }
            acc[key] = {
                name: waypoint.name ?? null,
                address: waypoint.address ?? null,
                lat: waypoint.lat ?? null,
                lng: waypoint.lng ?? null,
                city: 'city' in waypoint ? (waypoint.city ?? null) : null,
                state: 'state' in waypoint ? (waypoint.state ?? null) : null,
                zipCode: 'zipCode' in waypoint ? (waypoint.zipCode ?? null) : null,
                country: 'country' in waypoint ? (waypoint.country ?? null) : null,
                street: 'street' in waypoint ? (waypoint.street ?? null) : null,
                street2: 'street2' in waypoint ? (waypoint.street2 ?? null) : null,
                pendingAction: 'pendingAction' in waypoint ? (waypoint.pendingAction ?? null) : null,
                keyForList: waypoint.keyForList ?? null,
            };
            return acc;
        },
        {} as Record<string, Required<NullishDeep<RecentWaypoint & Waypoint>> | null>,
    );

    let keyPrefix;
    switch (transactionState) {
        case CONST.TRANSACTION.STATE.DRAFT:
            keyPrefix = ONYXKEYS.COLLECTION.TRANSACTION_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.SPLIT_DRAFT:
            keyPrefix = ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.CURRENT:
        default:
            keyPrefix = ONYXKEYS.COLLECTION.TRANSACTION;
            break;
    }

    return Onyx.merge(`${keyPrefix}${transactionID}`, {
        comment: {
            waypoints: waypointsOnyxUpdate,
            customUnit: {
                quantity: null,
                // Belongs to the routes computed for the old waypoints. Leaving it would make `getSelectedRouteKey`
                // distance-match the refetched routes against it and pick a route the user never selected.
                routeDistanceMeters: null,
            },
            // The routes are cleared below, so the previously selected alternate route no longer exists
            selectedRouteKey: null,
        },
        // We want to reset the amount only for draft transactions (when creating the expense).
        // When modifying an existing transaction, the amount will be updated on the actual IOU update operation.
        ...(transactionState === CONST.TRANSACTION.STATE.DRAFT && {amount: CONST.IOU.DEFAULT_AMOUNT}),
        // Empty out errors when we're saving new waypoints as this indicates the user is updating their input
        errorFields: {
            route: null,
        },

        // Clear all existing routes so that we don't show stale routes (backend may return multiple alternatives)
        routes: null,

        // Decided for the trip the cleared routes described, so it cannot speak for the edited one. The route
        // response that replaces the routes carries the matching decision with it.
        commuterExclusionPreview: null,

        // A waypoint edit means the trip no longer matches a reused route, so route fetching must run again
        isReusedRoute: null,
    });
}

function setSelectedRoute(
    transactionID: string,
    routeKey: string,
    routeDistanceInMeters: number | undefined,
    distanceUnit: Unit | undefined,
    transactionState: TransactionState = CONST.TRANSACTION.STATE.CURRENT,
): Promise<void> {
    let keyPrefix;
    switch (transactionState) {
        case CONST.TRANSACTION.STATE.DRAFT:
            keyPrefix = ONYXKEYS.COLLECTION.TRANSACTION_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.SPLIT_DRAFT:
            keyPrefix = ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT;
            break;
        case CONST.TRANSACTION.STATE.CURRENT:
        default:
            keyPrefix = ONYXKEYS.COLLECTION.TRANSACTION;
            break;
    }

    return Onyx.merge(`${keyPrefix}${transactionID}`, {
        comment: {
            selectedRouteKey: routeKey,
            // `getDistanceInMeters` prefers `quantity` over the selected route, so it has to follow the pick or consumers keep
            // showing the old route until save. `routeDistanceMeters` moves with it: `getSelectedRouteKey` distance-matches on it
            // and `hasManualDistanceOverride` compares against it. It overwrites a typed distance, which the map tab drops anyway.
            ...(routeDistanceInMeters && distanceUnit
                ? {
                      customUnit: {
                          quantity: roundToTwoDecimalPlaces(DistanceRequestUtils.convertDistanceUnit(routeDistanceInMeters, distanceUnit)),
                          routeDistanceMeters: routeDistanceInMeters,
                      },
                  }
                : {}),
        },
    });
}

type DismissDuplicateTransactionViolationProps = {
    transactionIDs: string[];
    dismissedPersonalDetails: PersonalDetails;
    expenseReport: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    isASAPSubmitBetaEnabled: boolean;
    allTransactions: OnyxCollection<Transaction>;
    rules: OnyxCollection<Rule>;
    currentTransactionViolations?: Array<{
        transactionID: string;
        violations: TransactionViolations;
    }>;
    isTrackIntentUser: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;
};

/**
 * Dismisses the duplicate transaction violation for the provided transactionIDs
 * and updates the transaction to include the dismissed violation in the comment.
 */
function dismissDuplicateTransactionViolation({
    transactionIDs,
    dismissedPersonalDetails,
    expenseReport,
    policy,
    isASAPSubmitBetaEnabled,
    allTransactions,
    rules,
    currentTransactionViolations = [],
    isTrackIntentUser,
    personalDetailsByLogins,
}: DismissDuplicateTransactionViolationProps) {
    const currentTransactions = transactionIDs.map((id) => allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]);

    // A dismissal written to a transaction without the violation is never confirmed by the server, and would hide the violation if it is raised on that transaction later.
    const transactionIDsWithDuplicateViolation = new Set(
        currentTransactionViolations
            .filter((transactionViolations) => transactionViolations.violations?.some((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION))
            .map((transactionViolations) => transactionViolations.transactionID),
    );
    const transactionsToDismiss = currentTransactions.filter((transaction) => !!transaction && transactionIDsWithDuplicateViolation.has(transaction.transactionID));
    const transactionsReportActions = transactionsToDismiss.map((transaction) => getIOUActionForReportID(transaction?.reportID, transaction?.transactionID));
    const optimisticDismissedViolationReportActions = transactionsReportActions.map(() => {
        return buildOptimisticDismissedViolationReportAction({reason: 'manual', violationName: CONST.VIOLATIONS.DUPLICATED_TRANSACTION});
    });

    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];

    if (expenseReport) {
        const hasOtherViolationsBesideDuplicates = currentTransactionViolations.some(
            ({violations}) => violations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION).length,
        );
        const optimisticNextStep = buildOptimisticNextStep({
            report: expenseReport,
            predictedNextStatus: expenseReport?.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN,
            shouldFixViolations: hasOtherViolationsBesideDuplicates,
            policy,
            currentUserAccountIDParam: dismissedPersonalDetails.accountID,
            currentUserEmailParam: dismissedPersonalDetails.login ?? '',
            hasViolations: hasOtherViolationsBesideDuplicates,
            isASAPSubmitBetaEnabled,
            isTrackIntentUser,
            rules,
            personalDetailsByLogins,
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                nextStep: optimisticNextStep,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                pendingFields: {
                    nextStep: null,
                },
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                nextStep: expenseReport.nextStep ?? null,
                pendingFields: {
                    nextStep: null,
                },
            },
        });
    }

    const optimisticReportActions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = transactionsReportActions.map((action, index) => {
        const optimisticDismissedViolationReportAction = optimisticDismissedViolationReportActions.at(index);
        return {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${action?.childReportID}`,
            value: optimisticDismissedViolationReportAction
                ? {
                      [optimisticDismissedViolationReportAction.reportActionID]: optimisticDismissedViolationReportAction as ReportAction,
                  }
                : null,
        };
    });
    const optimisticDataTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = currentTransactionViolations.map((transactionViolations) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionViolations.transactionID}`,
        value: transactionViolations.violations?.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION),
    }));

    optimisticData.push(...optimisticDataTransactionViolations);
    optimisticData.push(...optimisticReportActions);

    const optimisticDataTransactions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = transactionsToDismiss.map((transaction) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`,
        value: {
            comment: {
                dismissedViolations: {
                    [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                        [dismissedPersonalDetails.login ?? '']: getUnixTime(new Date()),
                    },
                },
            },
        },
    }));

    optimisticData.push(...optimisticDataTransactions);

    const failureDataTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = currentTransactionViolations.map((transactionViolations) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionViolations.transactionID}`,
        value: transactionViolations.violations?.map((violation) => violation),
    }));

    const failureDataTransaction: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = transactionsToDismiss.map((transaction) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`,
        value: {
            comment: {
                dismissedViolations: {
                    [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: transaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.DUPLICATED_TRANSACTION] ?? null,
                },
            },
        },
    }));

    const failureReportActions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = transactionsReportActions.map((action, index) => {
        const optimisticDismissedViolationReportAction = optimisticDismissedViolationReportActions.at(index);
        return {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${action?.childReportID}`,
            value: optimisticDismissedViolationReportAction
                ? {
                      [optimisticDismissedViolationReportAction.reportActionID]: null,
                  }
                : null,
        };
    });

    failureData.push(...failureDataTransactionViolations);
    failureData.push(...failureDataTransaction);
    failureData.push(...failureReportActions);

    const successReportActions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = transactionsReportActions.map((action, index) => {
        const optimisticDismissedViolationReportAction = optimisticDismissedViolationReportActions.at(index);
        return {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${action?.childReportID}`,
            value: optimisticDismissedViolationReportAction
                ? {
                      [optimisticDismissedViolationReportAction.reportActionID]: null,
                  }
                : null,
        };
    });
    successData.push(...successReportActions);

    // We are creating duplicate resolved report actions for each duplicate transactions and all the report actions
    // should be correctly linked with their parent report but the BE is sometimes linking report actions to different
    // parent reports than the one we set optimistically, resulting in duplicate report actions. Therefore, we send the BE
    // random report action ids and onSuccessData we reset the report actions we added optimistically to avoid duplicate actions.
    const params: DismissViolationParams = {
        name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        transactionIDList: transactionIDs.join(','),
        reportActionIDList: transactionIDs.map(() => NumberUtils.rand64()).join(','),
        reportID: expenseReport?.reportID,
    };

    API.write(WRITE_COMMANDS.DISMISS_VIOLATION, params, {
        optimisticData,
        successData,
        failureData,
    });
}

function setReviewDuplicatesKey(values: Partial<ReviewDuplicates>, shouldUseSetMethod = false) {
    if (shouldUseSetMethod) {
        Onyx.set(`${ONYXKEYS.REVIEW_DUPLICATES}`, values);
    } else {
        Onyx.merge(`${ONYXKEYS.REVIEW_DUPLICATES}`, {
            ...values,
        });
    }
}

function abandonReviewDuplicateTransactions() {
    Onyx.set(ONYXKEYS.REVIEW_DUPLICATES, null);
}

function clearError(transactionID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
        errors: null,
        errorFields: {route: null, waypoints: null, routes: null, reject: null, scan: null},
        // Dropping a reject error also drops the pin that kept the expense listed on the report it was rejected from
        rejectFailedFromReportID: null,
    });
}

/**
 * Dismiss only the skipped-scan warning, leaving any other error in place. A failed receipt replacement keeps both a
 * SmartScan warning and its own Try again / Save, so dismissing the warning must not drop the replacement's recovery UI.
 */
function clearScanError(transactionID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
        errorFields: {scan: null},
    });
}

/**
 * Clears a transaction's error and, when it is a split child whose original is still the hidden split
 * container (`SPLIT_REPORT_ID`), clears the original's error too
 */
function clearErrorWithOriginalTransactionError(transactionID: string, originalTransactionID: string | undefined, isOriginalTransactionSplitContainer: boolean | undefined) {
    clearError(transactionID);
    if (!originalTransactionID || !isOriginalTransactionSplitContainer) {
        return;
    }
    clearError(originalTransactionID);
}

/**
 * The latest edit of the expense, but only when that edit failed. Dismissing any error on the expense reverts this edit,
 * and reverting one the server accepted would show the old amount while the server keeps the new one.
 */
function getLastFailedModifiedExpense(reportID?: string): OriginalMessageModifiedExpense | undefined {
    const modifiedExpenseActions = Object.values(getAllReportActions(reportID)).filter(isModifiedExpenseAction);
    modifiedExpenseActions.sort((a, b) => Number(a.reportActionID) - Number(b.reportActionID));
    const lastModifiedExpenseAction = modifiedExpenseActions.at(-1);
    if (isEmptyObject(lastModifiedExpenseAction?.errors)) {
        return undefined;
    }
    return getOriginalMessage(lastModifiedExpenseAction);
}

function revert(transaction?: OnyxEntry<Transaction>, originalMessage?: OriginalMessageModifiedExpense | undefined) {
    if (!transaction || !originalMessage?.oldAmount || !originalMessage.oldCurrency || !('amount' in originalMessage) || !('currency' in originalMessage)) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, {
        modifiedAmount: transaction?.amount && transaction?.amount < 0 ? -Math.abs(originalMessage.oldAmount) : originalMessage.oldAmount,
        modifiedCurrency: originalMessage.oldCurrency,
    });
}

function markAsCash(transactionID: string | undefined, transactionThreadReportID: string | undefined, transactionViolations: TransactionViolations = []) {
    if (!transactionID || !transactionThreadReportID) {
        return;
    }
    const optimisticReportAction = buildOptimisticDismissedViolationReportAction({
        reason: 'manual',
        violationName: CONST.VIOLATIONS.RTER,
    });
    const optimisticReportActions = {
        [optimisticReportAction.reportActionID]: optimisticReportAction,
    };
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        optimisticData: [
            // Optimistically dismissing the violation, removing it from the list of violations
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: transactionViolations.filter((violation: TransactionViolation) => violation.name !== CONST.VIOLATIONS.RTER),
            },
            // Optimistically adding the system message indicating we dismissed the violation
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: optimisticReportActions,
            },
        ],
        failureData: [
            // Rolling back the dismissal of the violation
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: transactionViolations,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {
                    [optimisticReportAction.reportActionID]: null,
                },
            },
        ],
    };

    const parameters: MarkAsCashParams = {
        transactionID,
        reportActionID: optimisticReportAction.reportActionID,
    };

    return API.write(WRITE_COMMANDS.MARK_AS_CASH, parameters, onyxData);
}

function openDraftDistanceExpense() {
    const onyxData: OnyxData<typeof ONYXKEYS.NVP_RECENT_WAYPOINTS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.NVP_RECENT_WAYPOINTS,

                // By optimistically setting the recent waypoints to an empty array, no further loading attempts will be made
                value: [],
            },
        ],
    };
    API.read(READ_COMMANDS.OPEN_DRAFT_DISTANCE_EXPENSE, null, onyxData);
}

/**
 * Returns a client generated 16 character hexadecimal value for the transactionID
 */
function generateTransactionID(): string {
    return NumberUtils.generateHexadecimalValue(16);
}

/** Resolves once the transaction is saved to storage. Subscribers already have the new value by then. */
function setTransactionReport(transactionID: string, transaction: Partial<Transaction>, isDraft: boolean) {
    return Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
}

type ChangeTransactionsReportProps = {
    transactionIDs: string[];
    isASAPSubmitBetaEnabled: boolean;
    accountID: number;
    email: string;
    newReport?: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    /** Includes source workspaces, needed to match distance rates when changing workspace. */
    policies?: OnyxCollection<Policy>;
    policyCategories?: OnyxEntry<PolicyCategories>;
    policyTagList: OnyxEntry<PolicyTagLists>;
    transactions: Transaction[];
    allTransactionViolation?: OnyxCollection<TransactionViolation[]>;
    reports: OnyxCollection<Report>;
    rules: OnyxCollection<Rule>;
    cardList: OnyxEntry<CardList>;
    /** Report IDs that should be skipped when generating Onyx updates (e.g. because they are being deleted) */
    skippedReportIDs?: string[];
    isTrackIntentUser: boolean | undefined;
    personalPolicyOutputCurrency: string | undefined;
    selfDMReportActions: OnyxEntry<ReportActions>;
    delegateAccountID: number | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    jsonQuery?: string;
    hash?: number;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    personalDetailsByLogins: PersonalDetailsByLogin;

    /** When true, each transaction gets an UNDELETED_TRANSACTION action from the caller instead of the normal move action. */
    isUndelete?: boolean;
};

type DistanceRepricing = {
    rateSelection: {rate: MileageRate; isMatchingRate: boolean};

    /** The workspace whose rates price the expense */
    ratePolicy: OnyxEntry<Policy>;

    /** The workspace whose commuter exclusion the expense takes, or undefined when it leaves its report and takes none */
    commuterExclusionPolicy: OnyxEntry<Policy>;

    /** Whether the amount is stored with the opposite sign, as on an expense report */
    shouldNegateAmount: boolean;
};

/**
 * Builds the Onyx updates for a distance expense that is repriced when it changes report, and returns the expense as those updates leave it.
 */
function buildDistanceRepricingOnyxData({
    transaction,
    distanceRepricing,
    personalPolicyOutputCurrency,
    getCurrencySymbol,
}: {
    transaction: Transaction;
    distanceRepricing: DistanceRepricing;
    personalPolicyOutputCurrency: string | undefined;
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
}) {
    const {rateSelection, ratePolicy, commuterExclusionPolicy, shouldNegateAmount} = distanceRepricing;
    const selectedRate = rateSelection.rate;
    const currentRateID = transaction.comment?.customUnit?.customUnitRateID;
    // Build an updated transaction with the new rate so we can derive fields from it
    const updatedTransaction: typeof transaction = {
        ...transaction,
        comment: {
            ...transaction.comment,
            customUnit: {
                ...transaction.comment?.customUnit,
                customUnitRateID: selectedRate.customUnitRateID,
                defaultP2PRate: undefined,
            },
        },
    };

    // The server stores the distance in the unit of the rate it prices the expense on, even a matching rate, so a distance
    // saved in another unit, such as before the workspace switched units, is converted to it
    const existingDistanceUnit = transaction.comment?.customUnit?.distanceUnit;
    const newDistanceUnit = DistanceRequestUtils.getUpdatedDistanceUnit({transaction: updatedTransaction, policy: ratePolicy});
    if (updatedTransaction.comment?.customUnit) {
        updatedTransaction.comment.customUnit.distanceUnit = newDistanceUnit;
    }
    if (existingDistanceUnit && newDistanceUnit !== existingDistanceUnit && !isOdometerDistanceRequest(transaction)) {
        const conversionFactor = existingDistanceUnit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES ? CONST.CUSTOM_UNITS.MILES_TO_KILOMETERS : CONST.CUSTOM_UNITS.KILOMETERS_TO_MILES;
        const distance = roundToTwoDecimalPlaces((transaction.comment?.customUnit?.quantity ?? 0) * conversionFactor);
        if (updatedTransaction.comment?.customUnit) {
            updatedTransaction.comment.customUnit.quantity = distance;

            // A home and office destination keeps the saved exclusion, so its distances move to the new unit too
            const {commuterExclusion, reimbursableDistance} = updatedTransaction.comment.customUnit;
            if (typeof commuterExclusion === 'number') {
                updatedTransaction.comment.customUnit.commuterExclusion = roundToTwoDecimalPlaces(commuterExclusion * conversionFactor);
            }
            if (typeof reimbursableDistance === 'number') {
                updatedTransaction.comment.customUnit.reimbursableDistance = roundToTwoDecimalPlaces(reimbursableDistance * conversionFactor);
            }
        }
    }

    // Only the server can match a trip against the owner's home and office, so a workspace that excludes
    // commutes that way keeps the saved exclusion until the server responds
    const isHomeAndOfficeDestination = commuterExclusionPolicy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE;
    const commuterExclusionUpdate: CommuterExclusionCustomUnitUpdate = isHomeAndOfficeDestination
        ? {}
        : DistanceRequestUtils.getCommuterExclusionCustomUnitUpdate(updatedTransaction.comment?.customUnit, undefined, commuterExclusionPolicy, transaction.iouRequestType);
    const previousReimbursableDistance = updatedTransaction.comment?.customUnit?.reimbursableDistance;
    const reimbursableDistance = commuterExclusionUpdate.reimbursableDistance === undefined ? previousReimbursableDistance : (commuterExclusionUpdate.reimbursableDistance ?? undefined);
    const optimisticComment = {
        ...updatedTransaction.comment,
        customUnit: {...updatedTransaction.comment?.customUnit, ...commuterExclusionUpdate},
    };

    // Recalculate amount, merchant, and currency from the new rate. A matching rate keeps the price
    // unless the exclusion changes the distance the expense reimburses.
    const optimisticValue: Partial<Pick<Transaction, 'amount' | 'modifiedAmount' | 'modifiedMerchant' | 'modifiedCurrency'>> = {};

    const shouldReprice = (!rateSelection.isMatchingRate || reimbursableDistance !== previousReimbursableDistance) && !isFetchingWaypointsFromServer(transaction);
    if (shouldReprice) {
        const updatedMileageRate = DistanceRequestUtils.getRate({
            transaction: updatedTransaction,
            policy: ratePolicy,
            useTransactionDistanceUnit: false,
            personalPolicyOutputCurrency,
        });
        const {unit, rate} = updatedMileageRate;

        // A commuter exclusion takes its distance out of what the expense reimburses
        const distanceInMeters =
            typeof reimbursableDistance === 'number' ? DistanceRequestUtils.convertToDistanceInMeters(reimbursableDistance, unit) : getDistanceInMeters(updatedTransaction, unit);
        const calculatedAmount = DistanceRequestUtils.getDistanceRequestAmount(distanceInMeters, unit, rate ?? 0);
        const updatedAmount = shouldNegateAmount ? -calculatedAmount : calculatedAmount;
        const updatedCurrency = updatedMileageRate.currency ?? CONST.CURRENCY.USD;
        const updatedMerchant = DistanceRequestUtils.getDistanceMerchant(
            true,
            distanceInMeters,
            unit,
            rate,
            updatedCurrency,
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            translateLocal,
            (digit) => toLocaleDigit(IntlStore.getCurrentLocale(), digit),
            getCurrencySymbol,
            isManualDistanceRequest(transaction),
        );

        optimisticValue.amount = updatedAmount;
        optimisticValue.modifiedAmount = updatedAmount;
        optimisticValue.modifiedMerchant = updatedMerchant;
        optimisticValue.modifiedCurrency = updatedCurrency;
    }

    // Only the custom unit changes here, and merging the whole comment would restore fields the move cleared, such as the hold
    const optimisticUpdate: OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
        value: {...optimisticValue, comment: {customUnit: optimisticComment.customUnit}},
    };
    const previousCustomUnit = transaction.comment?.customUnit;
    const failureUpdate: OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
        value: {
            comment: {
                customUnit: {
                    customUnitRateID: currentRateID ?? null,
                    defaultP2PRate: previousCustomUnit?.defaultP2PRate,
                    distanceUnit: existingDistanceUnit,
                    quantity: previousCustomUnit?.quantity,
                    commuterExclusion: previousCustomUnit?.commuterExclusion ?? null,
                    reimbursableDistance: previousCustomUnit?.reimbursableDistance ?? null,
                    commuterExclusionType: previousCustomUnit?.commuterExclusionType ?? null,
                    commuterExclusionMethod: previousCustomUnit?.commuterExclusionMethod ?? null,
                },
            },
            amount: transaction.amount,
            modifiedAmount: transaction.modifiedAmount,
            modifiedMerchant: transaction.modifiedMerchant,
            modifiedCurrency: transaction.modifiedCurrency,
        },
    };
    const transactionAfterRepricing = {
        ...updatedTransaction,
        ...optimisticValue,
        comment: {
            ...optimisticComment,
            // The optimistic update nulls cleared exclusion fields so Onyx.merge removes them, but the
            // transaction used to build violations must leave those fields out instead of holding null
            customUnit: {
                ...optimisticComment.customUnit,
                commuterExclusion: optimisticComment.customUnit.commuterExclusion ?? undefined,
                reimbursableDistance: optimisticComment.customUnit.reimbursableDistance ?? undefined,
                commuterExclusionType: optimisticComment.customUnit.commuterExclusionType ?? undefined,
                commuterExclusionMethod: optimisticComment.customUnit.commuterExclusionMethod ?? undefined,
            },
        },
    };
    const isPriceChanged =
        shouldReprice &&
        (getTransactionAmount(transactionAfterRepricing, true) !== getTransactionAmount(transaction, true) ||
            getMerchant(transactionAfterRepricing) !== getMerchant(transaction) ||
            getCurrency(transactionAfterRepricing) !== getCurrency(transaction));

    return {optimisticUpdate, failureUpdate, transactionAfterRepricing, isPriceChanged};
}

/**
 * Returns how a distance expense that changes report is repriced, matching Auth, or undefined when it keeps its price.
 * A commuter exclusion is a setting of the workspace the expense is on, so an expense leaving its report drops its
 * exclusion and reimburses its full distance. An expense joining a workspace takes that workspace's exclusion: one
 * coming from another workspace also takes a rate of the new one, and an unreported one keeps a rate the workspace has.
 */
function getDistanceRepricingForMove({
    transaction,
    isUnreporting,
    oldReport,
    newReport,
    policy,
    policies,
}: {
    transaction: Transaction;
    isUnreporting: boolean;
    oldReport: OnyxEntry<Report>;
    newReport: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    policies: OnyxCollection<Policy> | undefined;
}): DistanceRepricing | undefined {
    if (!isDistanceRequest(transaction)) {
        return undefined;
    }

    const currentRateID = transaction.comment?.customUnit?.customUnitRateID;
    const sourcePolicyID = oldReport?.policyID;
    if (isUnreporting) {
        // Only the backend can measure a home and office exclusion again when the expense returns, so the expense keeps it
        if (!hasAppliedCommuterExclusion(transaction) || transaction.comment?.customUnit?.commuterExclusionMethod === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE) {
            return undefined;
        }

        // The expense keeps the rate it has on the workspace it leaves, even a disabled one
        const sourcePolicy = sourcePolicyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicyID}`] : undefined;
        const currentRate = currentRateID ? DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: currentRateID, policy: sourcePolicy}) : undefined;
        if (!currentRate) {
            return undefined;
        }

        // An expense removed from its report keeps the sign its amount was stored with on that report
        return {rateSelection: {rate: currentRate, isMatchingRate: true}, ratePolicy: sourcePolicy, commuterExclusionPolicy: undefined, shouldNegateAmount: isExpenseReport(oldReport)};
    }

    if (!isGroupPolicy(policy) || !policy?.id) {
        return undefined;
    }

    // Unreported expenses retain their last workspace's rate, including disabled rates.
    const isSameWorkspace = sourcePolicyID ? sourcePolicyID === policy.id : !!currentRateID && !!getDistanceRateCustomUnitRate(policy, currentRateID);
    if (isSameWorkspace) {
        // A move between reports of the same workspace changes nothing. An unreported expense reimburses its full distance,
        // so it is repriced when the workspace excludes commutes.
        const isUnreportedExpenseTakingExclusion = !sourcePolicyID && !!policy.commuterExclusions?.method;
        const currentRate = isUnreportedExpenseTakingExclusion && currentRateID ? DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: currentRateID, policy}) : undefined;
        if (!currentRate) {
            return undefined;
        }
        return {rateSelection: {rate: currentRate, isMatchingRate: true}, ratePolicy: policy, commuterExclusionPolicy: policy, shouldNegateAmount: isExpenseReport(newReport)};
    }

    const sourcePolicy = sourcePolicyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicyID}`] : getPolicyForDistanceRateID(currentRateID, policies);
    const currentRate = currentRateID ? DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: currentRateID, policy: sourcePolicy}) : undefined;
    const rateSelection = DistanceRequestUtils.getRateForPolicyChange({
        transaction,
        policy,
        currentRate: currentRate ? {...currentRate, unit: DistanceRequestUtils.getDistanceUnit(transaction, currentRate)} : undefined,
    });
    if (!rateSelection?.rate.customUnitRateID) {
        return undefined;
    }
    return {rateSelection, ratePolicy: policy, commuterExclusionPolicy: policy, shouldNegateAmount: isExpenseReport(newReport)};
}

function getChangeTransactionsReportOnyxData({
    transactionIDs,
    isASAPSubmitBetaEnabled,
    accountID,
    email,
    newReport,
    policy,
    policies,
    policyCategories,
    policyTagList,
    transactions,
    allTransactionViolation = {},
    reports,
    rules,
    skippedReportIDs,
    isTrackIntentUser,
    personalPolicyOutputCurrency,
    selfDMReportActions,
    delegateAccountID,
    getCurrencyDecimals,
    getCurrencySymbol,
    isVendorMatchingBetaEnabled,
    cardList,
    currentUserPersonalDetails,
    personalDetailsByLogins,
    isUndelete,
}: ChangeTransactionsReportProps) {
    const reportID = newReport?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID;

    const transactionIDToReportActionAndThreadData: Record<string, TransactionThreadInfo> = {};
    const updatedReportTotals: Record<string, number> = {};
    const updatedReportUnheldTotals: Record<string, number> = {};
    const updatedReportTransactionCounts: Record<string, number> = {};
    const updatedReportNonReimbursableTotals: Record<string, number> = {};
    const updatedReportUnheldNonReimbursableTotals: Record<string, number> = {};
    const updatedReportReimbursableTotals: Record<string, number> = {};
    const updatedReportUnheldReimbursableTotals: Record<string, number> = {};
    const updatedReportStateNums: Record<string, NonNullable<Report['stateNum']>> = {};
    const updatedReportStatusNums: Record<string, NonNullable<Report['statusNum']>> = {};
    const staleReportIDs = new Set<string>();
    const optimisticPendingFieldsByReport: Record<string, Partial<NonNullable<Report['pendingFields']>>> = {};
    const targetReportCurrenciesByReport: Record<string, Set<string>> = {};

    const currentTransactionViolations: Record<string, TransactionViolation[]> = {};
    for (const id of transactionIDs) {
        currentTransactionViolations[id] = allTransactionViolation?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [];
    }
    const movingTransactionIDs = new Set(transactionIDs);

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS
            | typeof ONYXKEYS.SELF_DM_REPORT_ID
        >
    > = [];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [];
    const successData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [];

    const skippedReportIDsSet = new Set(skippedReportIDs ?? []);

    const existingSelfDMReportID = findSelfDMReportID();
    let selfDMReport: Report | undefined;
    let selfDMCreatedReportAction: ReportAction | undefined;

    if (!existingSelfDMReportID && reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        const currentTime = DateUtils.getDBTime();
        selfDMReport = buildOptimisticSelfDMReport(currentTime);
        selfDMCreatedReportAction = buildOptimisticCreatedReportAction({emailCreatingAction: email ?? '', created: currentTime});

        // Add optimistic updates for self DM report
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`,
                value: {
                    ...selfDMReport,
                    pendingFields: {
                        createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SELF_DM_REPORT_ID,
                value: selfDMReport.reportID,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReport.reportID}`,
                value: {isOptimisticReport: true},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                value: {
                    [selfDMCreatedReportAction.reportActionID]: selfDMCreatedReportAction,
                },
            },
        );

        // Add success data for self DM report
        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReport.reportID}`,
                value: {isOptimisticReport: false},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                value: {
                    [selfDMCreatedReportAction.reportActionID]: {
                        pendingAction: null,
                    },
                },
            },
        );
        // Add failure data for self DM report
        failureData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReport.reportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                value: null,
            },
        );
    }

    let transactionsMoved = false;
    // The transactions that are actually moved to the destination report. Transactions already in the destination are
    // skipped below, so this excludes them from the transactionList sent to the backend (which does not filter them out).
    const movedTransactionIDs: string[] = [];
    // The moved transactions grouped by the report they leave, so a carousel seeded from that report can drop them.
    const movedTransactionIDsByOldReportID: Record<string, string[]> = {};
    let shouldFixViolations = false;

    const isDestinationGroupPolicy = !!policy?.id && isGroupPolicy(policy);
    const policyHasDependentTags = hasDependentTags(policy, policyTagList);
    // Moved expenses and expenses already in the destination report use the same tag rules.
    const enabledTagsByListName = isDestinationGroupPolicy && transactions.length > 0 ? ViolationsUtils.getEnabledTagsByListName(policyTagList, policyHasDependentTags) : undefined;

    // Determine the destination currency for convertedAmount clearing logic
    const destinationCurrency = newReport?.currency ?? policy?.outputCurrency;
    const mergeOptimisticPendingFields = (reportIDToUpdate: string | undefined, pendingFields: Partial<NonNullable<Report['pendingFields']>>) => {
        if (!reportIDToUpdate) {
            return;
        }

        optimisticPendingFieldsByReport[reportIDToUpdate] = {
            ...optimisticPendingFieldsByReport[reportIDToUpdate],
            ...pendingFields,
        };
    };
    const clearOptimisticPendingFields = (reportIDToUpdate: string | undefined, fieldNames: Array<keyof NonNullable<Report['pendingFields']>>) => {
        if (!reportIDToUpdate || !optimisticPendingFieldsByReport[reportIDToUpdate]) {
            return;
        }

        for (const fieldName of fieldNames) {
            delete optimisticPendingFieldsByReport[reportIDToUpdate][fieldName];
        }

        if (Object.keys(optimisticPendingFieldsByReport[reportIDToUpdate]).length === 0) {
            delete optimisticPendingFieldsByReport[reportIDToUpdate];
        }
    };
    const clearAccumulatedReportTotals = (reportIDToUpdate: string) => {
        delete updatedReportTotals[reportIDToUpdate];
        delete updatedReportUnheldTotals[reportIDToUpdate];
        delete updatedReportNonReimbursableTotals[reportIDToUpdate];
        delete updatedReportUnheldNonReimbursableTotals[reportIDToUpdate];
        delete updatedReportReimbursableTotals[reportIDToUpdate];
        delete updatedReportUnheldReimbursableTotals[reportIDToUpdate];
    };
    const markReportTotalAsStale = (reportIDToUpdate: string | undefined) => {
        if (!reportIDToUpdate) {
            return;
        }

        staleReportIDs.add(reportIDToUpdate);
        clearAccumulatedReportTotals(reportIDToUpdate);
        mergeOptimisticPendingFields(reportIDToUpdate, {
            total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        });
    };
    const clearStaleReportState = (reportIDToUpdate: string | undefined) => {
        if (!reportIDToUpdate) {
            return;
        }

        staleReportIDs.delete(reportIDToUpdate);
        clearOptimisticPendingFields(reportIDToUpdate, ['total']);
    };
    const getTargetReportCurrencies = (targetReportID: string) => {
        if (!targetReportCurrenciesByReport[targetReportID]) {
            targetReportCurrenciesByReport[targetReportID] = new Set(
                getReportTransactions(targetReportID)
                    .filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                    .map((transaction) => transaction.currency),
            );
        }

        return targetReportCurrenciesByReport[targetReportID];
    };

    // Many moved expenses share a source report, so index each report's IOU actions once instead of scanning them per expense
    const getIOUActionForMovedTransaction = createIOUActionForReportIDLookup(true);
    let trackExpenseWhispersByTransactionID: Map<string, ReportAction> | undefined;
    const getTrackExpenseWhisperForMovedTransaction = (transactionID: string, selfDMReportID: string | undefined) => {
        if (!transactionID || !selfDMReportID) {
            return undefined;
        }
        if (!trackExpenseWhispersByTransactionID) {
            // Keep the first whisper per transaction, like getTrackExpenseActionableWhisper does
            trackExpenseWhispersByTransactionID = new Map();
            for (const action of Object.values(selfDMReportActions ?? {})) {
                const whisperTransactionID = isActionableTrackExpense(action) ? getOriginalMessage(action)?.transactionID : undefined;
                if (whisperTransactionID && !trackExpenseWhispersByTransactionID.has(whisperTransactionID)) {
                    trackExpenseWhispersByTransactionID.set(whisperTransactionID, action);
                }
            }
        }
        return trackExpenseWhispersByTransactionID.get(transactionID);
    };

    const writtenSnapshotPolicyKeys = new Set<string>();

    for (const transaction of transactions) {
        const isDeletedExpense = isDeletedTransaction(transaction);
        const isUnreportedExpense = !transaction.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        const selfDMReportID = existingSelfDMReportID ?? selfDMReport?.reportID;

        // Skip lookup for deleted transactions: the old IOU action is already cleaned up
        // during deletion and its transaction thread is deleted, so reusing it is harmful.
        // Prefer the live action over the blanked one an undelete leaves behind. Keep in sync with useChangeTransactionsReportReports.
        const oldIOUAction = isDeletedExpense ? undefined : getIOUActionForMovedTransaction(isUnreportedExpense ? selfDMReportID : transaction.reportID, transaction.transactionID);

        if (!transaction.reportID || transaction.reportID === reportID) {
            continue;
        }

        transactionsMoved = true;
        movedTransactionIDs.push(transaction.transactionID);

        const oldReportID = isUnreportedExpense ? CONST.REPORT.UNREPORTED_REPORT_ID : transaction.reportID;
        (movedTransactionIDsByOldReportID[oldReportID] ??= []).push(transaction.transactionID);
        const oldReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${oldReportID}`];
        const sourceCurrency = oldReport?.currency;
        const shouldClearAmount = shouldClearConvertedAmount(transaction, sourceCurrency, destinationCurrency);

        const isUnreporting = reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        const optimisticMoneyRequestReportActionID = rand64();

        const originalMessage = getOriginalMessage(oldIOUAction);
        const actionType = isUnreporting ? CONST.IOU.REPORT_ACTION_TYPE.TRACK : CONST.IOU.REPORT_ACTION_TYPE.CREATE;
        const newIOUAction = {
            ...oldIOUAction,
            reportID,
            originalMessage: {
                ...originalMessage,
                IOUTransactionID: originalMessage?.IOUTransactionID ?? transaction.transactionID,
                type: actionType,
            },
            reportActionID: optimisticMoneyRequestReportActionID,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            actionName: oldIOUAction?.actionName ?? CONST.REPORT.ACTIONS.TYPE.IOU,
            created: oldIOUAction?.created ?? DateUtils.getDBTime(),
            ...(!oldIOUAction && {
                actorAccountID: accountID,
                message: getIOUReportActionMessage(reportID, actionType, Math.abs(transaction.amount), transaction.comment?.comment ?? '', transaction.currency, getCurrencyDecimals),
            }),
        };

        const comment = isUnreporting ? {...transaction.comment, hold: null} : transaction.comment;

        const shouldCopyOriginalAmount = transaction.originalAmount !== undefined && transaction.originalAmount !== transaction.amount;
        const shouldCopyOriginalCurrency = transaction.originalCurrency !== undefined && transaction.originalCurrency !== transaction.currency;

        // 1. Optimistically update the transaction with full data and changed fields.
        // Spreading the full transaction ensures the TRANSACTION collection has complete data
        // (e.g. amount) even when the existing entry was incomplete from search results.
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                // Callers can pass Search row items, whose display-only fields must not be saved on the real transaction
                ...getTransactionFromTransactionListItem(transaction),
                reportID,
                comment,
                originalAmount: shouldCopyOriginalAmount ? transaction.originalAmount : null,
                originalCurrency: shouldCopyOriginalCurrency ? transaction.originalCurrency : null,
                ...(shouldClearAmount && {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}),
                ...(shouldClearAmount && {convertedAmount: null}),
                ...(shouldClearAmount && {convertedTaxAmount: null}),
                ...(oldIOUAction ? {linkedTrackedExpenseReportAction: newIOUAction} : {}),
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                reportID,
                // A retry that works must not leave the error from an earlier failed move on the expense
                errors: null,
                ...(shouldClearAmount && {pendingAction: null}),
            },
        });

        // Without an error a failed move looks like it never happened, and the user can't tell the expense didn't sync
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                reportID: transaction.reportID,
                comment: transaction.comment,
                errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage'),
                originalAmount: transaction.originalAmount,
                originalCurrency: transaction.originalCurrency,
                ...(shouldClearAmount && {pendingAction: transaction.pendingAction ?? null}),
                ...(shouldClearAmount && {convertedAmount: transaction.convertedAmount}),
                ...(shouldClearAmount && {convertedTaxAmount: transaction.convertedTaxAmount}),
            },
        });

        // Clear all violations for the transaction when moving to self DM report.
        // Also keep duplicate-partner violations cleaned on success so stale queued
        // responses cannot re-introduce one-sided duplicate warnings after reconnect.
        if (isUnreporting) {
            const duplicateTransactionIDs = currentTransactionViolations[transaction.transactionID]?.find((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION)?.data
                ?.duplicates;
            if (duplicateTransactionIDs) {
                for (const id of duplicateTransactionIDs) {
                    if (movingTransactionIDs.has(id)) {
                        continue;
                    }

                    const siblingViolations = allTransactionViolation?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [];
                    const siblingDuplicateViolation = siblingViolations.find((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION);

                    if (!siblingDuplicateViolation?.data?.duplicates?.some((duplicateTransactionID) => movingTransactionIDs.has(duplicateTransactionID))) {
                        continue;
                    }

                    const remainingDuplicateTransactionIDs = siblingDuplicateViolation.data.duplicates.filter((duplicateTransactionID) => !movingTransactionIDs.has(duplicateTransactionID));
                    const updatedSiblingViolations = siblingViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION);

                    if (remainingDuplicateTransactionIDs.length > 0) {
                        updatedSiblingViolations.push({
                            ...siblingDuplicateViolation,
                            data: {
                                ...siblingDuplicateViolation.data,
                                duplicates: remainingDuplicateTransactionIDs,
                            },
                        });
                    }

                    const updatedSiblingViolationsValue = updatedSiblingViolations.length > 0 ? updatedSiblingViolations : null;
                    const siblingViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}` as const;

                    optimisticData.push({
                        onyxMethod: Onyx.METHOD.SET,
                        key: siblingViolationsKey,
                        value: updatedSiblingViolationsValue,
                    });

                    successData.push({
                        onyxMethod: Onyx.METHOD.SET,
                        key: siblingViolationsKey,
                        value: updatedSiblingViolationsValue,
                    });

                    failureData.push({
                        onyxMethod: Onyx.METHOD.SET,
                        key: siblingViolationsKey,
                        value: siblingViolations,
                    });
                }
            }
            optimisticData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: null,
            });

            successData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: null,
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: currentTransactionViolations[transaction.transactionID],
            });
        }

        // Match Auth: report moves within a workspace must not silently replace an invalid distance rate. Moving onto
        // another workspace's rates applies that workspace's commuter exclusion and reprices the expense, as the server does.
        let transactionForViolations = transaction;
        let repricedTransaction: Transaction | undefined;
        const distanceRepricing = getDistanceRepricingForMove({transaction, isUnreporting, oldReport, newReport, policy, policies});
        if (distanceRepricing) {
            const {optimisticUpdate, failureUpdate, transactionAfterRepricing, isPriceChanged} = buildDistanceRepricingOnyxData({
                transaction,
                distanceRepricing,
                personalPolicyOutputCurrency,
                getCurrencySymbol,
            });
            optimisticData.push(optimisticUpdate);
            failureData.push(failureUpdate);
            transactionForViolations = transactionAfterRepricing;
            if (isPriceChanged) {
                repricedTransaction = transactionAfterRepricing;
            }
        }

        let transactionReimbursable = transaction.reimbursable;
        // 2. Calculate transaction violations if moving transaction to a workspace
        if (isDestinationGroupPolicy) {
            const violationData = ViolationsUtils.getViolationsOnyxData({
                updatedTransaction: transactionForViolations,
                transactionViolations: currentTransactionViolations[transaction.transactionID] ?? [],
                policy,
                policyTagList: policyTagList ?? {},
                policyCategories: policyCategories ?? {},
                hasDependentTags: policyHasDependentTags,
                enabledTagsByListName,
                isInvoiceTransaction: false,
                shouldRemoveRejectedExpenseViolation: true,
                ownerLogin: undefined,
                isVendorMatchingBetaEnabled,
                iouReport: newReport,
            });
            optimisticData.push(violationData);
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: currentTransactionViolations[transaction.transactionID] ?? null,
            });
            if (Array.isArray(violationData.value) && hasSubmissionBlockingViolationInList(violationData.value)) {
                shouldFixViolations = true;
            }
            if (policy?.disabledFields?.reimbursable) {
                transactionReimbursable = policy?.defaultReimbursable;
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    value: {
                        reimbursable: transactionReimbursable,
                    },
                });
                failureData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    value: {
                        reimbursable: transaction?.reimbursable,
                    },
                });
            }
        }

        const allowNegative = shouldEnableNegative(newReport);

        // 3. Keep track of the new report totals
        // Source report uses original transaction details (expense is being removed at its original amount)
        // Target report uses transactionForViolations (expense arrives with the updated rate/amount after auto-selecting workspace rate)
        const {amount: sourceTransactionAmount = 0, currency: sourceTransactionCurrency} = getTransactionDetails(transaction, undefined, allowNegative) ?? {};
        const {amount: targetTransactionAmount = 0, currency: targetTransactionCurrency} = getTransactionDetails(transactionForViolations, undefined, allowNegative) ?? {};
        const resolvedTargetTransactionCurrency = targetTransactionCurrency ?? transaction.currency;
        const oldReportTotal = oldReport?.total ?? 0;

        if (oldReport) {
            const oldReportTransactionCount = updatedReportTransactionCounts[oldReportID] ?? oldReport.transactionCount ?? 0;
            const updatedOldReportTransactionCount = Math.max(0, oldReportTransactionCount - 1);
            updatedReportTransactionCounts[oldReportID] = updatedOldReportTransactionCount;
            const willBeEmpty = updatedOldReportTransactionCount === 0;

            if (willBeEmpty) {
                clearStaleReportState(oldReportID);
                updatedReportTotals[oldReportID] = 0;
                updatedReportUnheldTotals[oldReportID] = 0;
                updatedReportNonReimbursableTotals[oldReportID] = 0;
                updatedReportUnheldNonReimbursableTotals[oldReportID] = 0;
                updatedReportStateNums[oldReportID] = CONST.REPORT.STATE_NUM.OPEN;
                updatedReportStatusNums[oldReportID] = CONST.REPORT.STATUS_NUM.OPEN;
            } else if (staleReportIDs.has(oldReportID) || isReportTotalPending(oldReport)) {
                markReportTotalAsStale(oldReportID);
            } else if (oldReport.currency === sourceTransactionCurrency) {
                const currentTotal = updatedReportTotals[oldReportID] ?? oldReportTotal;
                updatedReportTotals[oldReportID] = currentTotal + sourceTransactionAmount;

                // `unheldTotal` only tracks transactions that are not on hold, so a held expense leaving the report
                // does not change it. `getNonHeldAndFullAmount` reads it in preference to the derived sum, so it is
                // only updated when already set; writing it for a report that lacks it would replace the derived sum.
                const currentUnheldTotal = updatedReportUnheldTotals[oldReportID] ?? oldReport?.unheldTotal;
                if (typeof currentUnheldTotal === 'number') {
                    updatedReportUnheldTotals[oldReportID] = currentUnheldTotal + (!isOnHold(transaction) ? sourceTransactionAmount : 0);
                }

                const currentNonReimbursableTotal = updatedReportNonReimbursableTotals[oldReportID] ?? oldReport?.nonReimbursableTotal ?? 0;
                updatedReportNonReimbursableTotals[oldReportID] = currentNonReimbursableTotal + (transaction?.reimbursable ? 0 : sourceTransactionAmount);

                const currentUnheldNonReimbursableTotal = updatedReportUnheldNonReimbursableTotals[oldReportID] ?? oldReport?.unheldNonReimbursableTotal ?? 0;
                updatedReportUnheldNonReimbursableTotals[oldReportID] =
                    currentUnheldNonReimbursableTotal + (transaction?.reimbursable && !isOnHold(transaction) ? 0 : sourceTransactionAmount);
                const currentReimbursableTotal = updatedReportReimbursableTotals[oldReportID] ?? getReimbursableTotal(oldReport);
                updatedReportReimbursableTotals[oldReportID] = currentReimbursableTotal + (transaction?.reimbursable ? sourceTransactionAmount : 0);
                const currentUnheldReimbursableTotal = updatedReportUnheldReimbursableTotals[oldReportID] ?? getUnheldReimbursableTotal(oldReport);
                updatedReportUnheldReimbursableTotals[oldReportID] = currentUnheldReimbursableTotal + (transaction?.reimbursable && !isOnHold(transaction) ? sourceTransactionAmount : 0);
            } else {
                markReportTotalAsStale(oldReportID);
            }
        }

        const isOwner = isTransactionOwner(transaction, cardList);
        const targetReportID = isOwner && isUnreporting ? selfDMReportID : reportID;
        const isUnreportingSomeoneElsesTransaction = !isOwner && isUnreporting;

        if (targetReportID) {
            const targetReportKey = `${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`;
            const targetReport =
                reports?.[targetReportKey] ?? (targetReportID === newReport?.reportID ? newReport : undefined) ?? (targetReportID === selfDMReport?.reportID ? selfDMReport : undefined);
            const targetReportCurrencies = getTargetReportCurrencies(targetReportID);
            const targetReportTransactionCount = updatedReportTransactionCounts[targetReportID] ?? targetReport?.transactionCount ?? 0;
            updatedReportTransactionCounts[targetReportID] = targetReportTransactionCount + 1;

            if (staleReportIDs.has(targetReportID) || isReportTotalPending(targetReport) || new Set([...targetReportCurrencies, resolvedTargetTransactionCurrency]).size > 1) {
                markReportTotalAsStale(targetReportID);
            } else if (targetTransactionCurrency === targetReport?.currency) {
                const currentTotal = updatedReportTotals[targetReportID] ?? targetReport?.total ?? 0;
                updatedReportTotals[targetReportID] = currentTotal - targetTransactionAmount;

                const currentUnheldTotal = updatedReportUnheldTotals[targetReportID] ?? targetReport?.unheldTotal;
                if (typeof currentUnheldTotal === 'number') {
                    updatedReportUnheldTotals[targetReportID] = currentUnheldTotal - (!isOnHold(transaction) ? targetTransactionAmount : 0);
                }

                const currentNonReimbursableTotal = updatedReportNonReimbursableTotals[targetReportID] ?? targetReport?.nonReimbursableTotal ?? 0;
                updatedReportNonReimbursableTotals[targetReportID] = currentNonReimbursableTotal - (transactionReimbursable ? 0 : targetTransactionAmount);

                const currentUnheldNonReimbursableTotal = updatedReportUnheldNonReimbursableTotals[targetReportID] ?? targetReport?.unheldNonReimbursableTotal ?? 0;
                updatedReportUnheldNonReimbursableTotals[targetReportID] =
                    currentUnheldNonReimbursableTotal - (transactionReimbursable && !isOnHold(transaction) ? 0 : targetTransactionAmount);

                const currentReimbursableTotal = updatedReportReimbursableTotals[targetReportID] ?? getReimbursableTotal(targetReport);
                updatedReportReimbursableTotals[targetReportID] = currentReimbursableTotal - (transactionReimbursable ? targetTransactionAmount : 0);

                const currentUnheldReimbursableTotal = updatedReportUnheldReimbursableTotals[targetReportID] ?? getUnheldReimbursableTotal(targetReport);
                updatedReportUnheldReimbursableTotals[targetReportID] = currentUnheldReimbursableTotal - (transactionReimbursable && !isOnHold(transaction) ? targetTransactionAmount : 0);
            } else if (transactionForViolations.convertedAmount && oldReport?.currency === targetReport?.currency) {
                // Use convertedAmount when transaction currency differs but workspace currency is the same
                const {convertedAmount} = transactionForViolations;
                const currentTotal = updatedReportTotals[targetReportID] ?? targetReport?.total ?? 0;
                updatedReportTotals[targetReportID] = currentTotal + convertedAmount;

                const currentUnheldTotal = updatedReportUnheldTotals[targetReportID] ?? targetReport?.unheldTotal;
                if (typeof currentUnheldTotal === 'number') {
                    updatedReportUnheldTotals[targetReportID] = currentUnheldTotal + (!isOnHold(transaction) ? convertedAmount : 0);
                }

                const currentNonReimbursableTotal = updatedReportNonReimbursableTotals[targetReportID] ?? targetReport?.nonReimbursableTotal ?? 0;
                updatedReportNonReimbursableTotals[targetReportID] = currentNonReimbursableTotal + (transactionReimbursable ? 0 : convertedAmount);

                const currentUnheldNonReimbursableTotal = updatedReportUnheldNonReimbursableTotals[targetReportID] ?? targetReport?.unheldNonReimbursableTotal ?? 0;
                updatedReportUnheldNonReimbursableTotals[targetReportID] = currentUnheldNonReimbursableTotal + (transactionReimbursable && !isOnHold(transaction) ? 0 : convertedAmount);

                const currentReimbursableTotal = updatedReportReimbursableTotals[targetReportID] ?? getReimbursableTotal(targetReport);
                updatedReportReimbursableTotals[targetReportID] = currentReimbursableTotal + (transactionReimbursable ? convertedAmount : 0);

                const currentUnheldReimbursableTotal = updatedReportUnheldReimbursableTotals[targetReportID] ?? getUnheldReimbursableTotal(targetReport);
                updatedReportUnheldReimbursableTotals[targetReportID] = currentUnheldReimbursableTotal + (transactionReimbursable && !isOnHold(transaction) ? convertedAmount : 0);
            } else {
                markReportTotalAsStale(targetReportID);
            }

            targetReportCurrencies.add(resolvedTargetTransactionCurrency);
        }

        // 4. Optimistically update the IOU action reportID
        const trackExpenseActionableWhisper = isUnreportedExpense ? getTrackExpenseWhisperForMovedTransaction(transaction.transactionID, selfDMReportID) : undefined;

        if (targetReportID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
                value: {
                    [newIOUAction.reportActionID]: newIOUAction,
                },
            });

            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
                value: {
                    [newIOUAction.reportActionID]: {pendingAction: null},
                },
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
                value: {
                    [newIOUAction.reportActionID]: null,
                },
            });
        }

        if (oldIOUAction && !skippedReportIDsSet.has(isUnreportedExpense ? (selfDMReportID ?? CONST.REPORT.UNREPORTED_REPORT_ID) : oldReportID)) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${isUnreportedExpense ? selfDMReportID : oldReportID}`,
                value: {
                    [oldIOUAction.reportActionID]: {
                        previousMessage: oldIOUAction.message,
                        message: [
                            {
                                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                                html: '',
                                text: '',
                                isEdited: true,
                                isDeletedParentAction: false,
                            },
                        ],
                        originalMessage: {
                            IOUTransactionID: null,
                        },
                        errors: undefined,
                        // The expense gets its own action on the new report, so this one is retired: clear its pending
                        // state too, since `shouldReportActionBeVisible` keeps a pending action on screen.
                        // `failureData` below restores the whole action.
                        pendingAction: null,
                    },
                    ...(trackExpenseActionableWhisper ? {[trackExpenseActionableWhisper.reportActionID]: null} : {}),
                },
            });
        }

        if (oldIOUAction && !skippedReportIDsSet.has(isUnreportedExpense ? (selfDMReportID ?? CONST.REPORT.UNREPORTED_REPORT_ID) : oldReportID)) {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${isUnreportedExpense ? selfDMReportID : oldReportID}`,
                value: {
                    [oldIOUAction.reportActionID]: oldIOUAction,
                    ...(trackExpenseActionableWhisper ? {[trackExpenseActionableWhisper.reportActionID]: trackExpenseActionableWhisper} : {}),
                },
            });
        }

        // 5. Optimistically update the transaction thread and all threads in the transaction thread
        const shouldRemoveOtherParticipants = !isManagedCardTransaction(transaction);
        const childReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${newIOUAction.childReportID}`];
        if (childReport) {
            if (targetReportID) {
                const participants = childReport.participants;
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${newIOUAction.childReportID}`,
                    value: {
                        parentReportID: targetReportID,
                        chatReportID: targetReportID,
                        parentReportActionID: optimisticMoneyRequestReportActionID,
                        policyID: reportID !== CONST.REPORT.UNREPORTED_REPORT_ID && newReport ? newReport.policyID : CONST.POLICY.ID_FAKE,
                        participants: isUnreporting && shouldRemoveOtherParticipants ? {[accountID]: participants?.[accountID]} : participants,
                    },
                });
            } else {
                // We're unreporting someone else's expense and moving it to their selfDM, so we can clear the
                // transaction thread from Onyx since we're losing access to that.
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${newIOUAction.childReportID}`,
                    value: null,
                });
                failureData.push({
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${newIOUAction.childReportID}`,
                    value: childReport,
                });
            }
        }

        if (oldIOUAction) {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${oldIOUAction.childReportID}`,
                value: {
                    parentReportID: isUnreportedExpense ? selfDMReportID : oldReportID,
                    chatReportID: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${oldIOUAction.childReportID}`]?.chatReportID,
                    parentReportActionID: oldIOUAction.reportActionID,
                    policyID: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${oldIOUAction.childReportID}`]?.policyID,
                },
            });
        }

        // 6. (Optional) Create transactionThread if it doesn't exist
        let transactionThreadReportID = newIOUAction.childReportID;
        let transactionThreadCreatedReportActionID;
        if (!transactionThreadReportID && targetReportID) {
            const optimisticTransactionThread = buildTransactionThread(newIOUAction, reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? undefined : newReport, accountID);
            const optimisticCreatedActionForTransactionThread = buildOptimisticCreatedReportAction({emailCreatingAction: email ?? ''});
            transactionThreadReportID = optimisticTransactionThread.reportID;
            transactionThreadCreatedReportActionID = optimisticCreatedActionForTransactionThread.reportActionID;
            newIOUAction.childReportID = transactionThreadReportID;

            optimisticData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThread.reportID}`,
                    value: {...optimisticTransactionThread, parentReportID: targetReportID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThread.reportID}`,
                    value: {[optimisticCreatedActionForTransactionThread.reportActionID]: optimisticCreatedActionForTransactionThread},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
                    value: {[newIOUAction.reportActionID]: {childReportID: optimisticTransactionThread.reportID}},
                },
            );

            successData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThread.reportID}`,
                    value: {pendingAction: null},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThread.reportID}`,
                    value: {[optimisticCreatedActionForTransactionThread.reportActionID]: {pendingAction: null}},
                },
            );

            failureData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThread.reportID}`,
                    value: null,
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThread.reportID}`,
                    value: {[optimisticCreatedActionForTransactionThread.reportActionID]: null},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
                    value: {[newIOUAction.reportActionID]: {childReportID: null}},
                },
            );
        }

        // 7. Add MOVED_TRANSACTION / UNREPORTED_TRANSACTION / UNDELETED_TRANSACTION report actions.
        // The undelete flow always emits the action and attributes it to the caller, including when an admin undeletes another member's expense.
        let movedAction;
        if (isUndelete) {
            movedAction = buildOptimisticUndeletedTransactionAction(transactionThreadReportID);
        } else if (!isUnreportingSomeoneElsesTransaction) {
            if (reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
                movedAction = buildOptimisticUnreportedTransactionAction(transactionThreadReportID, oldReportID);
            } else if (!isOpenReport(newReport)) {
                movedAction = buildOptimisticMovedTransactionAction(transactionThreadReportID, oldReportID);
            }
        }

        if (movedAction) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[movedAction.reportActionID]: movedAction},
            });

            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[movedAction.reportActionID]: {pendingAction: null}},
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[movedAction.reportActionID]: null},
            });
        }

        let modifiedExpenseAction;
        // Someone unreporting another member's expense loses its thread, so only the owner sees the explanation
        if (repricedTransaction && transactionThreadReportID && !isUnreportingSomeoneElsesTransaction) {
            // Use the final transaction so commuter deductions and previously edited values are preserved in the audit message.
            modifiedExpenseAction = buildOptimisticModifiedExpenseReportAction(
                {reportID: transactionThreadReportID},
                transaction,
                {customUnitRateID: repricedTransaction.comment?.customUnit?.customUnitRateID},
                isExpenseReport(newReport),
                policy,
                undefined,
                repricedTransaction,
                false,
                CONST.ACCOUNT_ID.CONCIERGE,
            );
            // The explanation must sort after the move that caused it.
            if (movedAction) {
                modifiedExpenseAction.created = DateUtils.addMillisecondsFromDateTime(movedAction.created, 1);
            }
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[modifiedExpenseAction.reportActionID]: modifiedExpenseAction},
            });
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[modifiedExpenseAction.reportActionID]: {pendingAction: null}},
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[modifiedExpenseAction.reportActionID]: null},
            });
        }

        // Create base transaction data object
        const baseTransactionData = {
            movedReportActionID: movedAction?.reportActionID,
            modifiedExpenseReportActionID: modifiedExpenseAction?.reportActionID,
            moneyRequestPreviewReportActionID: newIOUAction.reportActionID,
            ...(transactionThreadCreatedReportActionID
                ? {
                      transactionThreadReportID,
                      transactionThreadCreatedReportActionID,
                  }
                : {}),
        };

        if (!existingSelfDMReportID && reportID === CONST.REPORT.UNREPORTED_REPORT_ID && selfDMReport && selfDMCreatedReportAction) {
            // Add self DM data to transaction data
            transactionIDToReportActionAndThreadData[transaction.transactionID] = {
                ...baseTransactionData,
                selfDMReportID: selfDMReport.reportID,
                selfDMCreatedReportActionID: selfDMCreatedReportAction.reportActionID,
            };
        } else {
            transactionIDToReportActionAndThreadData[transaction.transactionID] = baseTransactionData;
        }

        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const searchTransaction = {
            ...transactionForViolations,
            reportID,
            comment: isUnreporting ? {...transactionForViolations.comment, hold: null} : transactionForViolations.comment,
            originalAmount: shouldCopyOriginalAmount ? transaction.originalAmount : undefined,
            originalCurrency: shouldCopyOriginalCurrency ? transaction.originalCurrency : undefined,
            reimbursable: transactionReimbursable,
            ...(shouldClearAmount && {convertedAmount: null, convertedTaxAmount: null}),
            policyConvertedAmount: null,
        } as Transaction;

        const searchIOUAction = {
            ...newIOUAction,
            reportID: targetReportID ?? newIOUAction.reportID,
            actorAccountID: newIOUAction.actorAccountID ?? accountID,
        };
        let previousActionReportID;
        if (oldIOUAction) {
            previousActionReportID = isUnreportedExpense ? selfDMReportID : oldReportID;
        }
        const searchUpdate = getSearchOnyxUpdate({
            transaction: searchTransaction,
            participant: {
                accountID,
                login: email,
            },
            currentUserPersonalDetails,
            iouReport: isUnreporting ? undefined : newReport,
            iouAction: searchIOUAction,
            policy: isUnreporting ? undefined : policy,
            transactionThreadReportID,
            previousMoneyRequestAction:
                oldIOUAction && previousActionReportID && !skippedReportIDsSet.has(previousActionReportID)
                    ? {
                          reportID: previousActionReportID,
                          reportActionID: oldIOUAction.reportActionID,
                      }
                    : undefined,
            writtenSnapshotPolicyKeys,
        });
        if (searchUpdate?.optimisticData) {
            optimisticData.push(...searchUpdate.optimisticData);
        }
        if (searchUpdate?.successData) {
            successData.push(...searchUpdate.successData);
        }

        // Build unhold report action only when moving to unreported (self DM) report
        if (isUnreporting && isOwner && isOnHold(transaction)) {
            const unHoldAction = buildOptimisticUnHoldReportAction(delegateAccountID);
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[unHoldAction.reportActionID]: unHoldAction},
            });

            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[unHoldAction.reportActionID]: {pendingAction: null}},
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[unHoldAction.reportActionID]: null},
            });

            transactionIDToReportActionAndThreadData[transaction.transactionID] = {
                ...transactionIDToReportActionAndThreadData[transaction.transactionID],
                unholdReportActionID: unHoldAction.reportActionID,
            };
        }
    }

    if (!transactionsMoved) {
        return;
    }

    // 8. Update the report totals
    for (const [reportIDToUpdate, total] of Object.entries(updatedReportTotals)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {total},
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {total: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.total},
        });
    }
    for (const [reportIDToUpdate, unheldTotal] of Object.entries(updatedReportUnheldTotals)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {unheldTotal},
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {unheldTotal: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.unheldTotal},
        });
    }
    for (const [reportIDToUpdate, transactionCount] of Object.entries(updatedReportTransactionCounts)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {transactionCount},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {transactionCount: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.transactionCount},
        });
    }

    for (const [reportIDToUpdate, total] of Object.entries(updatedReportNonReimbursableTotals)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {nonReimbursableTotal: total},
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {nonReimbursableTotal: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.nonReimbursableTotal},
        });
    }

    for (const [reportIDToUpdate, total] of Object.entries(updatedReportUnheldNonReimbursableTotals)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {unheldNonReimbursableTotal: total},
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {
                unheldNonReimbursableTotal: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.unheldNonReimbursableTotal,
            },
        });
    }

    for (const reportIDToUpdate of Object.keys(updatedReportStateNums)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {
                stateNum: updatedReportStateNums[reportIDToUpdate],
                statusNum: updatedReportStatusNums[reportIDToUpdate],
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {
                stateNum: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.stateNum,
                statusNum: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.statusNum,
            },
        });
    }

    for (const [reportIDToUpdate, total] of Object.entries(updatedReportReimbursableTotals)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {reimbursableTotal: total},
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {reimbursableTotal: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.reimbursableTotal},
        });
    }

    for (const [reportIDToUpdate, total] of Object.entries(updatedReportUnheldReimbursableTotals)) {
        if (skippedReportIDsSet.has(reportIDToUpdate)) {
            continue;
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {unheldReimbursableTotal: total},
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`,
            value: {
                unheldReimbursableTotal: reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDToUpdate}`]?.unheldReimbursableTotal,
            },
        });
    }

    const reportTransactions = getReportTransactions(reportID);
    for (const transaction of reportTransactions) {
        if (!isDestinationGroupPolicy) {
            continue;
        }
        const violationData = ViolationsUtils.getViolationsOnyxData({
            updatedTransaction: transaction,
            transactionViolations: currentTransactionViolations[transaction.transactionID] ?? [],
            policy,
            policyTagList: policyTagList ?? {},
            policyCategories: policyCategories ?? {},
            hasDependentTags: policyHasDependentTags,
            enabledTagsByListName,
            isInvoiceTransaction: false,
            ownerLogin: undefined,
            isVendorMatchingBetaEnabled,
        });
        if (Array.isArray(violationData.value) && hasSubmissionBlockingViolationInList(violationData.value)) {
            shouldFixViolations = true;
        }
    }

    // 9. Update next steps for all affected reports
    const destinationReportID = reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? (existingSelfDMReportID ?? selfDMReport?.reportID) : reportID;
    const affectedReportIDs = new Set<string>();

    for (const reportIDToUpdate of Object.keys(updatedReportTotals)) {
        affectedReportIDs.add(reportIDToUpdate);
    }
    for (const reportIDToUpdate of Object.keys(optimisticPendingFieldsByReport)) {
        affectedReportIDs.add(reportIDToUpdate);
    }
    for (const reportIDToUpdate of staleReportIDs) {
        affectedReportIDs.add(reportIDToUpdate);
    }

    if (destinationReportID) {
        affectedReportIDs.add(destinationReportID);
    }

    for (const affectedReportID of affectedReportIDs) {
        if (skippedReportIDsSet.has(affectedReportID)) {
            continue;
        }
        const affectedReport =
            reports?.[`${ONYXKEYS.COLLECTION.REPORT}${affectedReportID}`] ??
            (affectedReportID === newReport?.reportID ? newReport : undefined) ??
            (affectedReportID === selfDMReport?.reportID ? selfDMReport : undefined);

        if (!affectedReport) {
            continue;
        }

        const updatedTotal = updatedReportTotals[affectedReportID] ?? affectedReport.total;
        const updatedTransactionCount = updatedReportTransactionCounts[affectedReportID] ?? affectedReport.transactionCount;
        const updatedReport = {
            ...affectedReport,
            total: updatedTotal,
            transactionCount: updatedTransactionCount,
            stateNum: updatedReportStateNums[affectedReportID] ?? affectedReport.stateNum,
            statusNum: updatedReportStatusNums[affectedReportID] ?? affectedReport.statusNum,
            reportID: affectedReport.reportID ?? affectedReportID,
        };

        const predictedNextStatus = updatedReport.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN;

        const hasViolations = hasViolationsReportUtils(updatedReport.reportID, allTransactionViolation, accountID, email ?? '');
        const isDestinationReport = affectedReportID === destinationReportID;
        const shouldFixViolationsForReport = isDestinationReport ? shouldFixViolations : false;

        const optimisticNextStepForReport = buildOptimisticNextStep({
            report: updatedReport,
            policy,
            currentUserAccountIDParam: accountID,
            currentUserEmailParam: email,
            hasViolations,
            isASAPSubmitBetaEnabled,
            predictedNextStatus,
            shouldFixViolations: shouldFixViolationsForReport,
            isTrackIntentUser,
            rules,
            personalDetailsByLogins,
        });

        const optimisticPendingFields = {
            ...(affectedReport.pendingFields ?? {}),
            ...(optimisticPendingFieldsByReport[affectedReportID] ?? {}),
            nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        };
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${affectedReportID}`,
            value: {
                nextStep: optimisticNextStepForReport,
                pendingFields: optimisticPendingFields,
            },
        });
        const successPendingFields: Partial<NonNullable<Report['pendingFields']>> = {
            nextStep: null,
        };
        const failurePendingFields: Partial<NonNullable<Report['pendingFields']>> = {
            nextStep: affectedReport.pendingFields?.nextStep ?? null,
        };

        if (optimisticPendingFieldsByReport[affectedReportID]?.total) {
            successPendingFields.total = null;
            failurePendingFields.total = affectedReport.pendingFields?.total ?? null;
        }

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${affectedReportID}`,
            value: {
                pendingFields: successPendingFields,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${affectedReportID}`,
            value: {
                nextStep: affectedReport.nextStep ?? null,
                pendingFields: failurePendingFields,
            },
        });
    }

    return {
        optimisticData,
        successData,
        failureData,
        transactionIDToReportActionAndThreadData,
        updatedReportTotals,
        updatedReportUnheldTotals,
        updatedReportTransactionCounts,
        updatedReportNonReimbursableTotals,
        updatedReportUnheldNonReimbursableTotals,
        updatedReportReimbursableTotals,
        updatedReportUnheldReimbursableTotals,
        movedTransactionIDs,
        movedTransactionIDsByOldReportID,
    };
}

/** Drops moved expenses from a carousel seeded from the report they left. Called by every move entry point. */
function removeMovedTransactionsFromCarousel(movedTransactionIDsByOldReportID: Record<string, string[]> | undefined) {
    for (const [oldReportID, transactionIDs] of Object.entries(movedTransactionIDsByOldReportID ?? {})) {
        removeActiveTransactionIDsForReport(transactionIDs, oldReportID);
    }
}

function changeTransactionsReport(props: Omit<ChangeTransactionsReportProps, 'isUndelete'>) {
    const reportID = props.newReport?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID;

    // Without a hash the move falls back to the explicit list and only the loaded page moves, so surface that
    if (props.jsonQuery && props.hash === undefined) {
        Log.warn('changeTransactionsReport: received an all-matching jsonQuery without a hash; falling back to the explicit transaction list, which only moves the loaded transactions.');
    }

    if (props.jsonQuery && props.hash !== undefined) {
        // The backend moves the full query result while the client only has loaded transactions.
        // Apply normal optimistic updates to loaded transactions, then send the request even if none are loaded.
        const loadedTransactionsOnyxData = getChangeTransactionsReportOnyxData(props);

        const optimisticData = [...(loadedTransactionsOnyxData?.optimisticData ?? [])];
        const successData = [...(loadedTransactionsOnyxData?.successData ?? [])];
        const failureData = [...(loadedTransactionsOnyxData?.failureData ?? [])];

        if (props.newReport) {
            // Unloaded expenses are still moving server-side, so the destination stays pending for the whole request
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${props.newReport.reportID}`,
                value: {pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
            });
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${props.newReport.reportID}`,
                value: {pendingFields: {reportID: null}},
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${props.newReport.reportID}`,
                value: {pendingFields: {reportID: null}},
            });
        }

        const queryParameters: ChangeTransactionsReportParams = {
            // Stays empty so the backend moves every matching expense from the query, not just the loaded page
            transactionList: '',
            reportID,
            // Send the optimistic action and thread IDs so the backend reuses them instead of adding a second moved message
            transactionIDToReportActionAndThreadData: JSON.stringify(loadedTransactionsOnyxData?.transactionIDToReportActionAndThreadData ?? {}),
            jsonQuery: props.jsonQuery,
            hash: props.hash,
        };

        API.write(WRITE_COMMANDS.CHANGE_TRANSACTIONS_REPORT, queryParameters, {optimisticData, successData, failureData});
        removeMovedTransactionsFromCarousel(loadedTransactionsOnyxData?.movedTransactionIDsByOldReportID);
        return;
    }

    const changeTransactionsReportOnyxData = getChangeTransactionsReportOnyxData(props);
    if (!changeTransactionsReportOnyxData) {
        return;
    }
    const {optimisticData, successData, failureData, transactionIDToReportActionAndThreadData, movedTransactionIDs, movedTransactionIDsByOldReportID} = changeTransactionsReportOnyxData;

    // If every selected transaction is already in the destination report, there is nothing to move, so skip the API call.
    if (movedTransactionIDs.length === 0) {
        return;
    }

    const parameters: ChangeTransactionsReportParams = {
        transactionList: movedTransactionIDs.join(','),
        reportID,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
    };

    // The all-matching path above already returned after its own API.write, so only one of the two writes ever runs
    // eslint-disable-next-line rulesdir/no-multiple-api-calls
    API.write(WRITE_COMMANDS.CHANGE_TRANSACTIONS_REPORT, parameters, {
        optimisticData,
        successData,
        failureData,
    });
    removeMovedTransactionsFromCarousel(movedTransactionIDsByOldReportID);
}

/**
 * Restore trashed card expenses to unreported through the dedicated UndeleteTransactions command, so
 * the backend records the caller as the actor on the UNDELETED_TRANSACTION action even when a card
 * admin undeletes another member's expense.
 */
function undeleteTransactions(props: Omit<ChangeTransactionsReportProps, 'isUndelete'>) {
    const undeleteOnyxData = getChangeTransactionsReportOnyxData({...props, isUndelete: true});
    if (!undeleteOnyxData) {
        return;
    }
    const {optimisticData, successData, failureData, transactionIDToReportActionAndThreadData, movedTransactionIDs, movedTransactionIDsByOldReportID} = undeleteOnyxData;

    if (movedTransactionIDs.length === 0) {
        return;
    }

    const parameters: UndeleteTransactionsParams = {
        transactionList: movedTransactionIDs.join(','),
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
    };

    API.write(WRITE_COMMANDS.UNDELETE_TRANSACTIONS, parameters, {
        optimisticData,
        successData,
        failureData,
    });
    removeMovedTransactionsFromCarousel(movedTransactionIDsByOldReportID);
}

/**
 * Reports expenses without naming a destination: the backend puts each one in its owner's latest draft report, or a new
 * report when they have none. Needed when a selection spans submitters, since any report the App picked would belong to
 * just one of them. Carries no optimistic data because every update the normal move builds hangs off a destination only
 * the backend knows.
 */
function autoReportTransactions(transactionIDs: string[]) {
    if (transactionIDs.length === 0) {
        return;
    }

    // There is no optimistic move to roll back, but a failure still has to reach the admin: the screen has closed and
    // the selection is gone by then, so the error is surfaced on the expenses themselves via their red brick road.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = transactionIDs.map((transactionID) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {errors: null},
    }));
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = transactionIDs.map((transactionID) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage')},
    }));

    const parameters: ChangeTransactionsReportParams = {
        transactionList: transactionIDs.join(','),
        reportID: CONST.REPORT.AUTOMATIC_REPORT_ID,
        transactionIDToReportActionAndThreadData: '{}',
    };

    API.write(WRITE_COMMANDS.CHANGE_TRANSACTIONS_REPORT, parameters, {successData, failureData});
}

function getDefaultP2PMileageRate() {
    API.read(READ_COMMANDS.GET_DEFAULT_P2P_MILEAGE_RATE, null);
}

function mergeExpenseAddedGrowlTransactionIDs(data: Record<string, SearchDataTypes | null>) {
    return Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, data);
}

const DUPLICATE_TRANSACTION_DETAILS_TIMEOUT_MS = 10 * 1000;

function getDuplicateTransactionDetails(transactionID?: string) {
    if (!transactionID) {
        return;
    }

    const parameters: GetDuplicateTransactionDetailsParams = {
        transactionID,
    };

    const loadingKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_DUPLICATE_TRANSACTION_DETAILS}${transactionID}` as const;
    // An offline read applies none of its Onyx data, so the flag would stay set until the timeout below.
    const isOffline = getIsOffline();
    API.read(
        READ_COMMANDS.GET_DUPLICATE_TRANSACTION_DETAILS,
        parameters,
        isOffline
            ? {}
            : {
                  optimisticData: [{onyxMethod: Onyx.METHOD.SET, key: loadingKey, value: true}],
                  finallyData: [{onyxMethod: Onyx.METHOD.SET, key: loadingKey, value: false}],
              },
    );
    if (isOffline) {
        return;
    }

    // A read that throws (5xx, 429, socket error) applies neither its success nor its finally data.
    setTimeout(() => {
        Onyx.set(loadingKey, false);
    }, DUPLICATE_TRANSACTION_DETAILS_TIMEOUT_MS);
}

export {
    autoReportTransactions,
    saveWaypoint,
    removeWaypoint,
    getRoute,
    getCommuterExclusionPreview,
    updateWaypoints,
    clearError,
    clearScanError,
    clearErrorWithOriginalTransactionError,
    markAsCash,
    dismissDuplicateTransactionViolation,
    generateTransactionID,
    setReviewDuplicatesKey,
    abandonReviewDuplicateTransactions,
    openDraftDistanceExpense,
    sanitizeWaypointsForAPI,
    stringifyWaypointsForAPI,
    getLastFailedModifiedExpense,
    revert,
    changeTransactionsReport,
    getChangeTransactionsReportOnyxData,
    undeleteTransactions,
    setTransactionReport,
    getDefaultP2PMileageRate,
    mergeExpenseAddedGrowlTransactionIDs,
    getDuplicateTransactionDetails,
    setSelectedRoute,
};
