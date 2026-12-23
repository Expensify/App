import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import {buildReadPaginationUpdates, isPaginatedRequest} from '@libs/Middleware/Pagination';
import {isRecord} from '@libs/ObjectUtils';
import Pusher from '@libs/Pusher';
import PusherUtils from '@libs/PusherUtils';
import reconcileFailureDataWithServerErrors from '@libs/reconcileFailureDataWithServerErrors';
import {endOperation, startOperation} from '@libs/telemetry/frameDrops/frameDropTimeline';
import {logReceiptRolledBack} from '@libs/telemetry/ReceiptObservability';
import {trackExpenseApiError} from '@libs/telemetry/trackExpenseCreationError';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AnyOnyxUpdatesFromServer, OnyxUpdateEvent, OnyxUpdatesFromServer, Request} from '@src/types/onyx';
import type {AnyOnyxUpdate, AnyRequest, PaginatedRequest} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';
import type {Merge} from 'type-fest';

import Onyx from 'react-native-onyx';

import {getResetSignInFlowUpdate, signOutFromOldDot} from './HybridApp';
import notifySearchOfTransactionWrites from './notifySearchOfTransactionWrites';
import {getAllIncludingOngoing} from './PersistedRequests';
import {getCurrentFlushPromise, isEmpty as isQueuedOnyxUpdatesEmpty, getOngoingFlushPromise, queueOnyxUpdates} from './QueuedOnyxUpdates';

// This key needs to be separate from ONYXKEYS.ONYX_UPDATES_FROM_SERVER so that it can be updated without triggering the callback when the server IDs are updated. If that
// callback were triggered it would lead to duplicate processing of server updates.
let lastUpdateIDAppliedToClient: number | undefined = 0;

// Highest update ID staged for the deferred WRITE flush but not yet persisted. Gap detection treats these as
// applied so queued WRITE responses don't look like gaps; reset if the flush fails so recovery can kick in.
let lastUpdateIDPendingWriteFlush = 0;

let lastUpdateIDPendingPusherApply = 0;

let highestFailedUpdateID = 0;

function getEffectiveLastUpdateID(): number {
    if (highestFailedUpdateID) {
        return lastUpdateIDAppliedToClient ?? 0;
    }

    return Math.max(lastUpdateIDAppliedToClient ?? 0, lastUpdateIDPendingWriteFlush);
}

function getPersistedLastUpdateID(): number {
    return lastUpdateIDAppliedToClient ?? 0;
}

// We have used `connectWithoutView` here because OnyxUpdates is not connected to any UI
Onyx.connectWithoutView({
    key: ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT,
    callback: (val) => {
        lastUpdateIDAppliedToClient = val;

        // The persisted watermark is only ever cleared by Onyx.clear (sign-out), so drop the pending marker
        // too — a stale value from the previous session would mask real gaps after signing back in.
        if (val === undefined) {
            lastUpdateIDPendingWriteFlush = 0;
            lastUpdateIDPendingPusherApply = 0;
            highestFailedUpdateID = 0;
        }
    },
});

// This promise is used to ensure pusher events are always processed in the order they are received,
// even when such events are received over multiple separate pusher updates.
let pusherEventsPromise = Promise.resolve();

let airshipEventsPromise = Promise.resolve();

/**
 * A clear from the server ends the session, so on HybridApp the sign-in flow restarts, the same as after a client sign-out. Onyx runs a batch's clear first and the
 * rest of the batch only once the clear succeeds, so the reset joins that batch: it lands whenever the clear does, even if a later write fails, and never when the
 * clear itself fails, because the old session would still be there to sign OldDot back in with. Returns undefined when there is no clear to handle.
 */
function getUpdatesWithSignInFlowReset(updates: AnyOnyxUpdate[] | undefined): AnyOnyxUpdate[] | undefined {
    // Every Pusher and Airship event passes through here before its handler, and handlers like reconnectApp's never read their data, so it isn't always an array.
    if (!CONFIG.IS_HYBRID_APP || !Array.isArray(updates) || !updates.some((update) => update.onyxMethod === Onyx.METHOD.CLEAR)) {
        return undefined;
    }
    return [...updates, getResetSignInFlowUpdate()];
}

function getCompletedBulkArchivePolicy(value: unknown, isAuthoritativeSnapshot: boolean) {
    if (!isRecord(value)) {
        return;
    }

    // Reconnect can replay an active workspace before the worker sends the archive date or an error.
    const isArchived = typeof value.archivedDate === 'string' && value.archivedDate.length > 0;
    if (isAuthoritativeSnapshot || isArchived || (value.pendingAction === null && isRecord(value.errors))) {
        return {...value, isPendingBulkArchive: null};
    }
}

function getCompletedBulkArchivePolicies(value: unknown, isHistoryFallback: boolean, queuedArchiveKeys: ReadonlySet<string> | undefined) {
    if (!isRecord(value)) {
        return;
    }

    let reconciledPolicies: Record<string, unknown> | undefined;
    for (const [key, policy] of Object.entries(value)) {
        const reconciledPolicy = getCompletedBulkArchivePolicy(policy, isHistoryFallback && !queuedArchiveKeys?.has(key));
        if (!reconciledPolicy) {
            continue;
        }
        reconciledPolicies ??= {...value};
        reconciledPolicies[key] = reconciledPolicy;
    }
    return reconciledPolicies;
}

function getQueuedBulkArchivePolicyKeys() {
    const keys = new Set<string>();
    for (const request of getAllIncludingOngoing()) {
        const policyIDList = request.data?.policyIDList;
        if (request.command !== WRITE_COMMANDS.QUEUE_BULK_ARCHIVE_POLICY || typeof policyIDList !== 'string') {
            continue;
        }
        for (const policyID of policyIDList.split(',')) {
            keys.add(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
        }
    }
    return keys;
}

function reconcileBulkArchiveUpdates(updates: AnyOnyxUpdate[], isHistoryFallback = false): AnyOnyxUpdate[] {
    // Recovery can return before locally queued archive requests reach the server.
    const queuedArchiveKeys = isHistoryFallback ? getQueuedBulkArchivePolicyKeys() : undefined;
    let reconciledUpdates: AnyOnyxUpdate[] | undefined;
    for (const [index, update] of updates.entries()) {
        const key: unknown = update.key;
        if (typeof key !== 'string' || !key.startsWith(ONYXKEYS.COLLECTION.POLICY)) {
            continue;
        }

        // Active snapshots include the policy ID and a null archive date. A partial update can also have a null date.
        const isActivePolicySnapshot =
            isHistoryFallback &&
            !queuedArchiveKeys?.has(key) &&
            isRecord(update.value) &&
            update.value.id === key.slice(ONYXKEYS.COLLECTION.POLICY.length) &&
            update.value.archivedDate === null;
        const value =
            key === ONYXKEYS.COLLECTION.POLICY
                ? getCompletedBulkArchivePolicies(update.value, isHistoryFallback, queuedArchiveKeys)
                : getCompletedBulkArchivePolicy(update.value, isActivePolicySnapshot);
        if (!value) {
            continue;
        }
        reconciledUpdates ??= [...updates];
        reconciledUpdates[index] = {...update, value};
    }
    return reconciledUpdates ?? updates;
}

/** Pusher and Airship deliver updates as events, and any of them can carry the server's clear */
function preparePushUpdates<TKey extends OnyxKey>(updates: Array<OnyxUpdateEvent<TKey>>, type: typeof CONST.ONYX_UPDATE_TYPES.PUSHER | typeof CONST.ONYX_UPDATE_TYPES.AIRSHIP) {
    let hasServerClear = false;
    const updatesToApply = updates.map((update) => {
        const dataWithSignInFlowReset = getUpdatesWithSignInFlowReset(update.data);
        if (dataWithSignInFlowReset) {
            hasServerClear = true;
        }
        const data = dataWithSignInFlowReset ?? update.data;
        // Airship carries Onyx batches directly. Pusher can also carry events like reconnect requests.
        if (Array.isArray(data) && (type === CONST.ONYX_UPDATE_TYPES.AIRSHIP || update.eventType === Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE)) {
            return {eventType: update.eventType, data: reconcileBulkArchiveUpdates(data)};
        }
        return {eventType: update.eventType, data};
    });
    return {updatesToApply, hasServerClear};
}

/**
 * Call once the batch carrying the server's clear has settled. The server has already ended the session, so OldDot signs out even when that batch failed.
 */
function signOutFromOldDotAfterServerClear(source: string) {
    Log.info('[HybridApp] The server cleared Onyx. Performing sign-out on OldDot side', false, {source});
    try {
        signOutFromOldDot();
    } catch (error) {
        Log.alert('[HybridApp] Sign-out on OldDot side failed after the server cleared Onyx', {source, error: error instanceof Error ? error.message : String(error)});
    }
}

const SINGLE_UPDATE_COMMANDS = new Set<string>([READ_COMMANDS.SEARCH, READ_COMMANDS.GET_INSIGHTS, READ_COMMANDS.GET_INSIGHTS_DETAILS]);

/** The request's success or failure data for this response, then its finally data. All of it runs after the request, so it is applied together. */
function getRequestUpdates<TKey extends OnyxKey>(request: Request<TKey>, response: Response<TKey>): Array<OnyxUpdate<TKey>> {
    const finallyData = request.finallyData ?? [];
    if (response.jsonCode === CONST.JSON_CODE.SUCCESS) {
        return [...(request.successData ?? []), ...finallyData];
    }
    if (!request.failureData) {
        return finallyData;
    }

    // 460 jsonCode in Expensify world means "admin required".
    // Typically, this would only happen if a user attempts an API command that requires policy admin access when they aren't an admin.
    // In this case, we don't want to apply failureData because it will likely result in a RedBrickRoad error on a policy field which is not accessible.
    // Meaning that there's a red dot you can't dismiss.
    if (response.jsonCode === CONST.JSON_CODE.ADMIN_REQUIRED) {
        Log.info('[OnyxUpdateManager] Received 460 status code, not applying failure data');
        return finallyData;
    }

    trackExpenseApiError({
        command: request.command,
        jsonCode: response.jsonCode ?? 0,
        message: response.message,
        errorUUID: response.UUID,
        requestData: request.data,
    });
    logReceiptRolledBack({command: request.command, data: request.data, failureData: request.failureData, trigger: 'serverError'});

    return [...reconcileFailureDataWithServerErrors(request.command, request.failureData, response.onyxData), ...finallyData];
}

function isCatchUpRequest<TKey extends OnyxKey>(request: Request<TKey> | undefined): boolean {
    return request?.command === SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES || (request?.command === SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP && !!request.data?.updateIDFrom);
}

// READs write their pages one after another, because each page list has to build on the previous one.
let paginationUpdatesPromise: Promise<void> = Promise.resolve();

async function writePaginationUpdates<TKey extends OnyxKey>(request: PaginatedRequest<TKey>, response: Response<TKey>): Promise<void> {
    // The pages of a flush that is still being written are in neither the queue nor Onyx.
    const ongoingFlushPromise = getOngoingFlushPromise();
    if (ongoingFlushPromise) {
        await ongoingFlushPromise;
        // Another flush can have started in the meantime.
        return writePaginationUpdates(request, response);
    }

    const {updates, queuedUpdates} = buildReadPaginationUpdates(request, response);
    if (queuedUpdates) {
        queueOnyxUpdates(queuedUpdates);
    }
    await Onyx.update(updates);
}

/** Writes a READ's pages. Call it only after the items are stored, because pages without their items would hide that the items are missing. */
function applyPaginationUpdates<TKey extends OnyxKey>(request: PaginatedRequest<TKey>, response: Response<TKey>): Promise<void> {
    const writePromise = paginationUpdatesPromise.then(() => writePaginationUpdates(request, response));
    paginationUpdatesPromise = writePromise.catch(() => {});
    return writePromise;
}

function applyHTTPSOnyxUpdates<TKey extends OnyxKey>(
    request: Request<TKey>,
    response: Response<TKey>,
    lastUpdateID: number,
    shouldQueueUpdates = request?.data?.apiRequestType === CONST.API_REQUEST_TYPE.WRITE,
) {
    Log.info('[OnyxUpdateManager] Applying https update', false, {lastUpdateID});
    // For most requests we can immediately update Onyx. For write requests we queue the updates and apply them after the sequential queue has flushed to prevent a replay effect in
    // the UI. See https://github.com/Expensify/App/issues/12775 for more info.
    const updateHandler: <TUpdateKey extends OnyxKey>(updates: Array<OnyxUpdate<TUpdateKey>>) => Promise<unknown> = shouldQueueUpdates ? queueOnyxUpdates : Onyx.update;

    const finishApplying = () => {
        Log.info('[OnyxUpdateManager] Done applying HTTPS update', false, {lastUpdateID});
        return Promise.resolve(response);
    };

    // First apply any onyx data updates that are being sent back from the API. We wait for this to complete and then
    // apply successData or failureData. This ensures that we do not update any pending, loading, or other UI states contained
    // in successData/failureData until after the component has received and API data.
    const onyxDataWithSignInFlowReset = getUpdatesWithSignInFlowReset(response.onyxData);
    const serverUpdates = onyxDataWithSignInFlowReset ?? response.onyxData;
    // If the server could not replay missed updates, its policy snapshot replaces pending results that may have been lost.
    const isHistoryFallback = request.isRecoveringExpiredOnyxUpdates || (isCatchUpRequest(request) && !Number(response.previousUpdateID));
    const onyxData = serverUpdates && reconcileBulkArchiveUpdates(serverUpdates, isHistoryFallback);

    // Search, GetInsights and GetInsightsDetails write their results and their request's data to the same snapshots, so one update renders and stores them once
    if (SINGLE_UPDATE_COMMANDS.has(request.command) && !onyxDataWithSignInFlowReset) {
        return updateHandler([...(onyxData ?? []), ...getRequestUpdates(request, response)]).then(finishApplying);
    }

    const onyxDataUpdatePromise = onyxData ? updateHandler(onyxData) : Promise.resolve();

    if (onyxDataWithSignInFlowReset) {
        // Queued updates land only when the SequentialQueue flushes, and that flush waits for this request, so returning the flush promise would deadlock.
        (shouldQueueUpdates ? getCurrentFlushPromise() : onyxDataUpdatePromise)
            // The failure still reaches whoever applied the batch.
            .catch(() => {})
            .then(() => signOutFromOldDotAfterServerClear(request.command));
    }

    return onyxDataUpdatePromise
        .then(() => {
            // Onyx applies the updates of one batch concurrently, so pages sent together with their items could be written first.
            // Pages are skipped whenever onyxData is, and a WRITE already carries them in its onyxData.
            if (response.onyxData && !shouldQueueUpdates && isPaginatedRequest(request)) {
                return applyPaginationUpdates(request, response);
            }
            return Promise.resolve();
        })
        .then(() => {
            const requestUpdates = getRequestUpdates(request, response);
            return requestUpdates.length > 0 ? updateHandler(requestUpdates) : Promise.resolve();
        })
        .then(finishApplying);
}

function applyPusherOnyxUpdates<TKey extends OnyxKey>(updates: Array<OnyxUpdateEvent<TKey>>, lastUpdateID: number) {
    let frameDropOperationID: number | undefined;
    pusherEventsPromise = pusherEventsPromise.then(() => {
        frameDropOperationID = startOperation(CONST.TELEMETRY.FRAME_DROPS.OPERATION_PUSHER);
        Log.info('[OnyxUpdateManager] Applying pusher update', false, {lastUpdateID});
    });

    const {updatesToApply, hasServerClear} = preparePushUpdates(updates, CONST.ONYX_UPDATE_TYPES.PUSHER);
    const appliedPromise = updatesToApply
        .reduce((promise, update) => promise.then(() => PusherUtils.triggerMultiEventHandler(update.eventType, update.data)), pusherEventsPromise)
        .then(() => {
            Log.info('[OnyxUpdateManager] Done applying Pusher update', false, {lastUpdateID});
            // Changes made elsewhere (another device, SmartScan, a posted card transaction) reach Search through here or through Airship pushes on native.
            notifySearchOfTransactionWrites(updates.flatMap((update) => (update.eventType === Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE ? update.data : [])));
        });
    const applyPromise = hasServerClear ? appliedPromise.finally(() => signOutFromOldDotAfterServerClear(CONST.ONYX_UPDATE_TYPES.PUSHER)) : appliedPromise;

    // Attached to applyPromise itself, so the operation ends before the caller's continuations run.
    const endFrameDropOperation = () => endOperation(frameDropOperationID);
    applyPromise.then(endFrameDropOperation, endFrameDropOperation);

    pusherEventsPromise = applyPromise.catch(() => {});

    return applyPromise;
}

function applyAirshipOnyxUpdates<TKey extends OnyxKey>(updates: Array<OnyxUpdateEvent<TKey>>, lastUpdateID: number) {
    airshipEventsPromise = airshipEventsPromise.then(() => {
        Log.info('[OnyxUpdateManager] Applying Airship updates', false, {lastUpdateID});
    });

    const {updatesToApply, hasServerClear} = preparePushUpdates(updates, CONST.ONYX_UPDATE_TYPES.AIRSHIP);
    const appliedPromise = updatesToApply
        .reduce((promise, update) => promise.then(() => Onyx.update(update.data)), airshipEventsPromise)
        .then(() => {
            Log.info('[OnyxUpdateManager] Done applying Airship updates', false, {lastUpdateID});
            notifySearchOfTransactionWrites(updates.flatMap((update) => update.data));
        });
    // A push in the background lets the OS suspend the app once this resolves, so the OldDot sign-out is requested before it does
    const applyPromise = hasServerClear ? appliedPromise.finally(() => signOutFromOldDotAfterServerClear(CONST.ONYX_UPDATE_TYPES.AIRSHIP)) : appliedPromise;

    airshipEventsPromise = applyPromise.catch(() => {});

    return applyPromise;
}

/** Whether the request carries local Onyx data that still has to be applied when the client already has its response's server data */
function hasRequestOnyxData(request: Pick<AnyRequest, 'successData' | 'failureData' | 'finallyData'> | undefined): boolean {
    return !!request && (!isEmptyObject(request.successData) || !isEmptyObject(request.failureData) || !isEmptyObject(request.finallyData));
}

/**
 * @param [updateParams.request] Exists if updateParams.type === 'https'
 * @param [updateParams.response] Exists if updateParams.type === 'https'
 * @param [updateParams.updates] Exists if updateParams.type === 'pusher'
 */
function apply<TKey extends OnyxKey>({
    lastUpdateID,
    type,
    request,
    response,
    updates,
}: Merge<OnyxUpdatesFromServer<TKey>, {updates: Array<OnyxUpdateEvent<TKey>>; type: 'pusher'}>): Promise<void>;
function apply<TKey extends OnyxKey>({
    lastUpdateID,
    type,
    request,
    response,
    updates,
}: Merge<OnyxUpdatesFromServer<TKey>, {request: Request<TKey>; response: Response<TKey>; type: 'https'}>): Promise<Response<TKey>>;
function apply<TKey extends OnyxKey>({lastUpdateID, type, request, response, updates}: OnyxUpdatesFromServer<TKey>): Promise<Response<TKey>>;
function apply<TKey extends OnyxKey>({lastUpdateID, previousUpdateID, type, request, response, updates}: OnyxUpdatesFromServer<TKey>): Promise<void | Response<TKey>> | undefined {
    Log.info(`[OnyxUpdateManager] Applying update type: ${type} with lastUpdateID: ${lastUpdateID}`, false, {command: request?.command});

    const isCatchUp = isCatchUpRequest(request);
    const effectiveLastUpdateID = isCatchUp ? (lastUpdateIDAppliedToClient ?? 0) : getEffectiveLastUpdateID();
    const isUpdateOld = lastUpdateID && effectiveLastUpdateID && Number(lastUpdateID) <= effectiveLastUpdateID;
    const isOpenAppRequest = request?.command === WRITE_COMMANDS.OPEN_APP;
    const isFullReconnectRequest = request?.command === SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP && !request?.data?.updateIDFrom;

    if (isUpdateOld && !isOpenAppRequest && !isFullReconnectRequest) {
        Log.info('[OnyxUpdateManager] Update received was older than or the same as current state, returning without applying the updates other than successData and failureData', false, {
            lastUpdateID,
            lastUpdateIDAppliedToClient,
            effectiveLastUpdateID,
            command: request?.command,
        });

        // In this case, we're already received the OnyxUpdate included in the response, so we don't need to apply it again.
        // However, we do need to apply the successData and failureData from the request
        if (type === CONST.ONYX_UPDATE_TYPES.HTTPS && request && response && hasRequestOnyxData(request)) {
            Log.info('[OnyxUpdateManager] Applying success or failure data from request without onyxData from response');

            // We use a spread here instead of delete because we don't want to change the response for other middlewares
            const {onyxData, ...responseWithoutOnyxData} = response;
            return applyHTTPSOnyxUpdates(request, responseWithoutOnyxData, Number(lastUpdateID));
        }

        return Promise.resolve(response);
    }
    const previousLastUpdateIDAppliedToClient = lastUpdateIDAppliedToClient;
    const shouldAdvanceLastUpdateID = !!lastUpdateID && (lastUpdateIDAppliedToClient === undefined || Number(lastUpdateID) > lastUpdateIDAppliedToClient);

    // Advance the watermark only after the updates are successfully applied. If we advanced first and applying
    // then failed (e.g. a storage write error), the updates would be silently lost and the client would go stale.
    // Keeping the watermark where it is lets the next reconnect refetch and reapply the missed updates.
    const advanceLastUpdateIDAfterApply = <T>(promise: Promise<T>): Promise<T> =>
        promise
            .then((result) => {
                if (highestFailedUpdateID) {
                    const doesResponseCoverFromWatermark =
                        isFullReconnectRequest ||
                        isOpenAppRequest ||
                        (isCatchUp
                            ? Number(request?.data?.updateIDFrom ?? 0) <= getPersistedLastUpdateID()
                            : Number(previousUpdateID) > 0 && Number(previousUpdateID) <= getPersistedLastUpdateID());

                    if (!doesResponseCoverFromWatermark) {
                        lastUpdateIDPendingPusherApply = 0;
                        lastUpdateIDPendingWriteFlush = 0;

                        Log.info('[OnyxUpdateManager] Not advancing past an update whose apply failed', false, {lastUpdateID, highestFailedUpdateID});
                        return result;
                    }

                    if (Number(lastUpdateID) >= highestFailedUpdateID) {
                        highestFailedUpdateID = 0;
                    }
                }

                // Deferred updates apply concurrently (Promise.all) and can settle out of order, so re-check the
                // live watermark and only ever move it forward. Otherwise a slower, older update could overwrite a
                // newer one, moving the watermark backwards and making gap detection refetch already-applied updates.
                // The in-memory value is updated synchronously so concurrent settles in the same batch stay monotonic.
                if (shouldAdvanceLastUpdateID && (lastUpdateIDAppliedToClient === undefined || Number(lastUpdateID) > lastUpdateIDAppliedToClient)) {
                    lastUpdateIDAppliedToClient = Number(lastUpdateID);
                    Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, Number(lastUpdateID));
                }
                // The persisted watermark now covers the staged WRITE updates, so the pending marker is no longer needed
                if (lastUpdateIDPendingWriteFlush && lastUpdateIDPendingWriteFlush <= Number(lastUpdateID)) {
                    lastUpdateIDPendingWriteFlush = 0;
                }
                if (lastUpdateIDPendingPusherApply && lastUpdateIDPendingPusherApply <= Number(lastUpdateID)) {
                    lastUpdateIDPendingPusherApply = 0;
                }
                return result;
            })
            .catch((error) => {
                // Intentionally cleared for any failed apply, including HTTPS and Airship: the marker is a flat max, so
                // keeping it after an unrelated lower-ID failure would mask that gap. Errs toward a redundant refetch.
                lastUpdateIDPendingPusherApply = 0;

                if (shouldAdvanceLastUpdateID) {
                    if (Number(lastUpdateID) > getPersistedLastUpdateID()) {
                        highestFailedUpdateID = Math.max(highestFailedUpdateID, Number(lastUpdateID));
                    }

                    Log.alert('[OnyxUpdateManagerError] Applying the updates failed, not advancing lastUpdateID so the client can recover on the next reconnect', {
                        type,
                        command: request?.command,
                        lastUpdateID,
                        previousLastUpdateIDAppliedToClient,
                        highestFailedUpdateID,
                        error: error instanceof Error ? error.message : String(error),
                    });
                }
                throw error;
            });

    if (type === CONST.ONYX_UPDATE_TYPES.HTTPS && request && response) {
        // A catch-up response newer than the staged WRITE updates joins them in the queue, so the deferred flush applies
        // them in server order instead of rewinding keys the catch-up already moved forward.
        const shouldQueueBehindStagedWrites = isCatchUp && !isQueuedOnyxUpdatesEmpty() && Number(lastUpdateID) >= lastUpdateIDPendingWriteFlush;
        const shouldQueueUpdates = request.data?.apiRequestType === CONST.API_REQUEST_TYPE.WRITE || shouldQueueBehindStagedWrites;
        const applyPromise = applyHTTPSOnyxUpdates(request, response, Number(lastUpdateID), shouldQueueUpdates).then((appliedResponse) => {
            // Reconnects deliver the server changes this client missed, so they tell Search about them like Pusher would.
            if (isCatchUp || isFullReconnectRequest) {
                notifySearchOfTransactionWrites(response.onyxData);
            }
            return appliedResponse;
        });

        // WRITE requests only stage their updates in memory here — the real Onyx write happens later in
        // QueuedOnyxUpdates.flushQueue(). Gate the watermark on that flush, but detached from the returned promise:
        // SequentialQueue only flushes after this promise settles, so awaiting the flush here would deadlock.
        if (shouldQueueUpdates) {
            if (shouldAdvanceLastUpdateID) {
                lastUpdateIDPendingWriteFlush = Math.max(lastUpdateIDPendingWriteFlush, Number(lastUpdateID));
            }
            advanceLastUpdateIDAfterApply(applyPromise.then(() => getCurrentFlushPromise())).catch(() => {
                // The staged updates never applied, so stop counting them as pending — the next gap check
                // then sees the missing range against the persisted watermark and triggers recovery.
                lastUpdateIDPendingWriteFlush = 0;
            });
            return applyPromise;
        }
        return advanceLastUpdateIDAfterApply(applyPromise);
    }
    if (type === CONST.ONYX_UPDATE_TYPES.PUSHER && updates) {
        if (shouldAdvanceLastUpdateID) {
            lastUpdateIDPendingPusherApply = Math.max(lastUpdateIDPendingPusherApply, Number(lastUpdateID));
        }

        return advanceLastUpdateIDAfterApply(applyPusherOnyxUpdates(updates, Number(lastUpdateID)));
    }
    if (type === CONST.ONYX_UPDATE_TYPES.AIRSHIP && updates) {
        return advanceLastUpdateIDAfterApply(applyAirshipOnyxUpdates(updates, Number(lastUpdateID)));
    }
}

/**
 * @param [updateParams.request] Exists if updateParams.type === 'https'
 * @param [updateParams.response] Exists if updateParams.type === 'https'
 * @param [updateParams.updates] Exists if updateParams.type === 'pusher'
 */
function saveUpdateInformation<TKey extends OnyxKey>(updateParams: OnyxUpdatesFromServer<TKey>) {
    let modifiedUpdateParams = updateParams;
    // We don't want to store the data in the updateParams if it's a HTTPS update since it is useless anyways
    // and it causes serialization issues when storing in Onyx
    if (updateParams.type === CONST.ONYX_UPDATE_TYPES.HTTPS && updateParams.request) {
        modifiedUpdateParams = {...modifiedUpdateParams, request: {...updateParams.request, data: {apiRequestType: updateParams.request?.data?.apiRequestType}}};
    }
    // Always use set() here so that the updateParams are never merged and always unique to the request that came in

    Onyx.set(ONYXKEYS.ONYX_UPDATES_FROM_SERVER, modifiedUpdateParams as AnyOnyxUpdatesFromServer);
}

type DoesClientNeedToBeUpdatedParams = {
    clientLastUpdateID?: number;
    previousUpdateID?: number;
    updateType?: AnyOnyxUpdatesFromServer['type'];
};

function isSerializedBehindPusherApply(updateType?: AnyOnyxUpdatesFromServer['type']): boolean {
    return updateType === CONST.ONYX_UPDATE_TYPES.PUSHER;
}

/**
 * This function will receive the previousUpdateID from any request/pusher update that has it, compare to our current app state
 * and return if an update is needed
 * @param previousUpdateID The previousUpdateID contained in the response object
 * @param clientLastUpdateID an optional override for the lastUpdateIDAppliedToClient
 * @param updateType the transport the update being checked arrived on
 */
function doesClientNeedToBeUpdated({previousUpdateID, clientLastUpdateID, updateType}: DoesClientNeedToBeUpdatedParams): boolean {
    // If no previousUpdateID is sent, this is not a WRITE request so we don't need to update our current state
    if (!previousUpdateID) {
        return false;
    }

    // QueuedOnyxUpdates defers the Onyx write for WRITE requests, so their own responses arrive before the watermark moves.
    const lastUpdateIDFromClient = Math.max(
        clientLastUpdateID ?? lastUpdateIDAppliedToClient ?? 0,
        lastUpdateIDPendingWriteFlush,
        isSerializedBehindPusherApply(updateType) ? lastUpdateIDPendingPusherApply : 0,
    );

    // If we don't have any value in lastUpdateIDFromClient, this is the first time we're receiving anything, so we need to do a last reconnectApp
    if (!lastUpdateIDFromClient) {
        Log.info('We do not have lastUpdateIDFromClient, client needs updating');
        return true;
    }
    if (lastUpdateIDFromClient < previousUpdateID) {
        Log.info('lastUpdateIDFromClient is less than the previousUpdateID received, client needs updating', false, {lastUpdateIDFromClient, previousUpdateID});
        return true;
    }

    return false;
}

export {apply, doesClientNeedToBeUpdated, getEffectiveLastUpdateID, getPersistedLastUpdateID, hasRequestOnyxData, saveUpdateInformation};
/** @public Read only through `jest.requireActual` in tests, which knip cannot see. Remove this tag together with the last such call. */
export {applyHTTPSOnyxUpdates as INTERNAL_DO_NOT_USE_applyHTTPSOnyxUpdates};
export type {DoesClientNeedToBeUpdatedParams as ManualOnyxUpdateCheckIds};
