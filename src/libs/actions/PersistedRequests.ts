import {isClientTheLeader} from '@libs/ActiveClientManager';
import {WRITE_COMMANDS} from '@libs/API/types';
import canPersistRequest from '@libs/canPersistRequest';
import copyFileMetadataToOwnProperties from '@libs/copyFileMetadataToOwnProperties';
import Log from '@libs/Log';
import sanitizeLogParams from '@libs/sanitizeLogParams';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Request} from '@src/types/onyx';
import type {AnyRequest} from '@src/types/onyx/Request';

import type {Connection, OnyxKey} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';
import Onyx from 'react-native-onyx';

let persistedRequests: AnyRequest[] = [];
let ongoingRequest: AnyRequest | null = null;
let pendingSaveOperations: AnyRequest[] = [];
let isInitialized = false;
// Tracks all request indexes this tab has ever seen (from disk init, save(), or other tabs).
// Used to distinguish stale own-write callbacks (ignore) from new requests enqueued
// by other browser tabs (merge into memory).
const knownRequestIDs = new Set<number>();
const knownOngoingRequestIDs = new Set<number>();
const ownRequestIDs = new Set<number>();
type ReportLoadTakenByLeader = {
    linkedReportActionID?: string;
    isAnswered: boolean;
    hasLinkedActionData: boolean;
    reportActionsConnection?: Connection;
};
const reportLoadsTakenByLeader = new Map<string, ReportLoadTakenByLeader>();
// The follower's in-memory queue never gets back a request the leader rolled back for a retry, so read the stored one
let storedRequests: AnyRequest[] = [];
let crossTabRequestsCallback: (() => void) | undefined;
// Tracks the number of unresolved Onyx.set()/Onyx.multiSet() promises initiated
// by this tab. While any own writes are pending, the Onyx callback must NOT
// reconcile deletions, because the callback may have been triggered synchronously
// by broadcastUpdate during our own Onyx.set() call — and that value may become
// stale if a later Onyx.set() has already been called (Issue 4 protection).
// When the counter is 0, any callback must be from a cross-tab storage event,
// so it is safe to reconcile deletions from the leader tab.
let pendingOnyxWrites = 0;

function trackOnyxWrite<T>(promise: Promise<T>): Promise<T> {
    pendingOnyxWrites++;
    return promise.finally(() => {
        pendingOnyxWrites--;
    });
}

function getClientRequestIndex(request: {requestIndex?: number; requestID?: number}): number | undefined {
    return request.requestIndex ?? request.requestID;
}

let initializationCallback: () => void;
function triggerInitializationCallback() {
    if (typeof initializationCallback !== 'function') {
        return;
    }
    return initializationCallback();
}

function onInitialization(callbackFunction: () => void) {
    initializationCallback = callbackFunction;
}

function onCrossTabRequestsMerged(callbackFunction: () => void) {
    crossTabRequestsCallback = callbackFunction;
}

function getLinkedReportActionID(request: AnyRequest): string | undefined {
    const reportActionID = request.data?.reportActionID;
    return typeof reportActionID === 'string' && reportActionID ? reportActionID : undefined;
}

function getOpenReportID(request: AnyRequest): string | undefined {
    if (request.command !== WRITE_COMMANDS.OPEN_REPORT || typeof request.data?.reportID !== 'string' || !request.data.reportID) {
        return undefined;
    }
    return request.data.reportID;
}

function trackOpenReportsTakenByLeader(removedRequests: AnyRequest[]) {
    for (const removedRequest of removedRequests) {
        const requestIndex = getClientRequestIndex(removedRequest);
        const reportID = getOpenReportID(removedRequest);
        if (!reportID || requestIndex == null || !ownRequestIDs.has(requestIndex)) {
            continue;
        }
        const existingLoad = reportLoadsTakenByLeader.get(reportID);
        if (existingLoad) {
            existingLoad.isAnswered = false;
            continue;
        }
        const linkedReportActionID = getLinkedReportActionID(removedRequest);
        reportLoadsTakenByLeader.set(reportID, {
            linkedReportActionID,
            isAnswered: false,
            hasLinkedActionData: false,
            reportActionsConnection: linkedReportActionID ? watchLinkedActionData(reportID, linkedReportActionID) : undefined,
        });
    }
}

/**
 * Other tabs can get the leader's "request done" before its report actions, so ending the load then makes the linked action look missing.
 * Wait until the linked action is here or the report actions change, which is the response landing even when the action was deleted.
 */
function watchLinkedActionData(reportID: string, linkedReportActionID: string): Connection {
    let isInitialValue = true;
    // We have opted for connectWithoutView here as this module is strictly non-UI
    return Onyx.connectWithoutView({
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        callback: (reportActions) => {
            const load = reportLoadsTakenByLeader.get(reportID);
            if (load && (!isInitialValue || !!reportActions?.[linkedReportActionID])) {
                load.hasLinkedActionData = true;
            }
            isInitialValue = false;
            endReportLoadIfDone(reportID);
        },
    });
}

function endReportLoadIfDone(reportID: string) {
    const load = reportLoadsTakenByLeader.get(reportID);
    if (!load?.isAnswered || (load.linkedReportActionID && !load.hasLinkedActionData)) {
        return;
    }
    if (load.reportActionsConnection) {
        load.reportActionsConnection.unsubscribe();
    }
    reportLoadsTakenByLeader.delete(reportID);
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {isLoadingInitialReportActions: false});
}

/** Memory-only keys don't sync between tabs, so the leader's answer never clears this tab's loading flag. We don't know if it succeeded, so write only what failureData writes. */
function endInitialReportLoadsAnsweredByLeader() {
    if (reportLoadsTakenByLeader.size === 0) {
        return;
    }
    const inFlightRequests = ongoingRequest ? [...storedRequests, ongoingRequest] : storedRequests;
    const inFlightReportIDs = new Set(inFlightRequests.map(getOpenReportID));
    for (const [reportID, load] of reportLoadsTakenByLeader) {
        if (inFlightReportIDs.has(reportID)) {
            continue;
        }
        load.isAnswered = true;
        endReportLoadIfDone(reportID);
    }
}

function adoptLeaderDeletions(diskRequests: AnyRequest[]) {
    if (isClientTheLeader()) {
        return;
    }
    const diskIDs = new Set<number>();
    for (const r of diskRequests) {
        const requestIndex = getClientRequestIndex(r);
        if (requestIndex != null) {
            diskIDs.add(requestIndex);
        }
    }
    const previousLength = persistedRequests.length;
    const removedRequests: AnyRequest[] = [];
    persistedRequests = persistedRequests.filter((r) => {
        const requestIndex = getClientRequestIndex(r);
        const isKept = requestIndex == null || diskIDs.has(requestIndex);
        if (!isKept) {
            removedRequests.push(r);
        }
        return isKept;
    });
    if (persistedRequests.length !== previousLength) {
        Log.info('[PersistedRequests] Reconciled deletions from leader tab', false, {
            removedCount: previousLength - persistedRequests.length,
            remainingCount: persistedRequests.length,
            removedCommands: getCommands(removedRequests),
            removedRequestIDs: removedRequests.map((r) => getClientRequestIndex(r)),
        });
        trackOpenReportsTakenByLeader(removedRequests);
    }
}

// We have opted for connectWithoutView here as this module is strictly non-UI
Onyx.connectWithoutView({
    key: ONYXKEYS.PERSISTED_REQUESTS,
    callback: (val) => {
        Log.info('[PersistedRequests] hit Onyx connect callback', false, {isValNullish: val == null, isInitialized});
        storedRequests = val ?? [];

        if (isInitialized && val == null && persistedRequests.length > 0) {
            Log.hmmm('[PersistedRequests] Onyx.clear dropped queued requests', {droppedCommands: getCommands(persistedRequests)});
        }

        // After initialization, in-memory is authoritative — ignore stale disk
        // callbacks to prevent out-of-order Onyx.set() from overwriting the
        // correct in-memory state (Bug #80759 Issue 4).
        // Exception 1: Onyx.clear() fires callback with null — allow through.
        // Exception 2: Other browser tabs can enqueue requests. We detect these
        // by checking for request indexes not in knownRequestIDs, and merge them in.
        if (isInitialized && val != null) {
            const newFromOtherTabs = val.filter((r) => {
                const requestIndex = getClientRequestIndex(r);
                return requestIndex != null && !knownRequestIDs.has(requestIndex);
            });
            if (newFromOtherTabs.length > 0) {
                Log.info('[PersistedRequests] Merging requests from other tabs', false, {
                    newCount: newFromOtherTabs.length,
                    newCommands: getCommands(newFromOtherTabs),
                });
                for (const r of newFromOtherTabs) {
                    const requestIndex = getClientRequestIndex(r);
                    if (requestIndex != null) {
                        knownRequestIDs.add(requestIndex);
                    }
                }
                persistedRequests = [...persistedRequests, ...newFromOtherTabs];
                crossTabRequestsCallback?.();
                return;
            }

            const isCrossTabWrite = pendingOnyxWrites === 0;
            if (isCrossTabWrite) {
                adoptLeaderDeletions(val);
            }
            return;
        }

        const previousInMemoryRequests = [...persistedRequests];
        const diskRequests = val ?? [];
        persistedRequests = diskRequests;
        for (const r of diskRequests) {
            const requestIndex = getClientRequestIndex(r);
            if (requestIndex == null) {
                continue;
            }
            knownRequestIDs.add(requestIndex);
        }

        Log.info('[PersistedRequests] DISK vs MEMORY comparison', false, {
            diskRequestsLength: diskRequests.length,
            previousMemoryRequestsLength: previousInMemoryRequests.length,
            diskCommands: getCommands(diskRequests),
            previousMemoryCommands: getCommands(previousInMemoryRequests),
            mismatch: diskRequests.length !== previousInMemoryRequests.length,
        });

        // Process any pending save operations that were queued before initialization
        if (pendingSaveOperations.length > 0) {
            Log.info(`[PersistedRequests] Processing pending save operations, size: ${pendingSaveOperations.length}`, false, {
                pendingCommands: getCommands(pendingSaveOperations),
            });
            for (const r of pendingSaveOperations) {
                const requestIndex = getClientRequestIndex(r);
                if (requestIndex != null) {
                    knownRequestIDs.add(requestIndex);
                }
            }
            const requests = [...persistedRequests, ...pendingSaveOperations];
            persistedRequests = requests;
            trackOnyxWrite(Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, requests));
            pendingSaveOperations = [];
        }

        if (ongoingRequest && persistedRequests.length > 0) {
            const nextRequestToProcess = persistedRequests.at(0);

            Log.info('[PersistedRequests] Checking for duplicate ongoingRequest', false, {
                ongoingRequestCommand: ongoingRequest.command,
                nextRequestCommand: nextRequestToProcess?.command,
                areEqual: deepEqual(nextRequestToProcess, ongoingRequest),
            });

            // We try to remove the next request from the persistedRequests if it is the same as ongoingRequest
            // so we don't process it twice.
            if (deepEqual(nextRequestToProcess, ongoingRequest)) {
                persistedRequests = persistedRequests.slice(1);
                Log.info('[PersistedRequests] Removed duplicate ongoingRequest from queue', false);
            }
        }

        if (!isInitialized && (persistedRequests.length > 0 || !!ongoingRequest)) {
            Log.info('[PersistedRequests] Triggering initialization callback', false);
            triggerInitializationCallback();
        }
        isInitialized = true;
    },
});
// We have opted for connectWithoutView here as this module is strictly non-UI
Onyx.connectWithoutView({
    key: ONYXKEYS.PERSISTED_ONGOING_REQUESTS,
    callback: (val) => {
        const requestIndex = val ? getClientRequestIndex(val) : undefined;
        if (requestIndex != null && knownOngoingRequestIDs.has(requestIndex)) {
            Log.info('[PersistedRequests] Ignoring ongoingRequest that is an own-write', false, {
                ongoingCommand: val?.command,
            });
            return;
        }

        const previousOngoingRequest = ongoingRequest;
        ongoingRequest = val ?? null;

        Log.info('[PersistedRequests] ONGOING_REQUEST changed', false, {
            previousOngoingCommand: previousOngoingRequest?.command ?? 'null',
            newOngoingCommand: ongoingRequest?.command ?? 'null',
            diskValue: val?.command ?? 'null',
            changed: previousOngoingRequest !== ongoingRequest,
        });

        endInitialReportLoadsAnsweredByLeader();

        if (isInitialized && ongoingRequest && previousOngoingRequest !== ongoingRequest) {
            Log.info('[PersistedRequests] Triggering initialization callback from ongoing request', false);
            triggerInitializationCallback();
        }
    },
});

/**
 * This promise is only used by tests. DO NOT USE THIS PROMISE IN THE APPLICATION CODE
 */
function clear() {
    ongoingRequest = null;
    persistedRequests = [];
    pendingSaveOperations = [];
    knownRequestIDs.clear();
    knownOngoingRequestIDs.clear();
    ownRequestIDs.clear();
    for (const load of reportLoadsTakenByLeader.values()) {
        if (load.reportActionsConnection) {
            load.reportActionsConnection.unsubscribe();
        }
    }
    reportLoadsTakenByLeader.clear();
    storedRequests = [];
    Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
    return trackOnyxWrite(Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
}

function getLength(): number {
    // Making it backwards compatible with the old implementation
    return persistedRequests.length + (ongoingRequest ? 1 : 0);
}

function save<TKey extends OnyxKey>(requestToPersist: Request<TKey>): Promise<void> {
    Log.info('[PersistedRequests] Saving request to queue started', false, {
        command: requestToPersist.command,
        currentQueueLength: persistedRequests.length,
        ongoingRequest: ongoingRequest?.command ?? 'null',
        isInitialized,
    });

    const ownRequestIndex = getClientRequestIndex(requestToPersist);
    if (ownRequestIndex != null) {
        ownRequestIDs.add(ownRequestIndex);
    }

    // A receipt that comes back from disk after a restart is uploaded from its name and type, so they must be stored with it
    for (const value of Object.values(requestToPersist.data ?? {})) {
        if (typeof Blob !== 'undefined' && value instanceof Blob) {
            copyFileMetadataToOwnProperties(value);
        }
    }

    // If not initialized yet, queue the request for later processing
    if (!isInitialized) {
        Log.info('[PersistedRequests] Queueing request until initialization completes', false, {
            pendingSaveOperationsLength: pendingSaveOperations.length,
        });
        pendingSaveOperations.push(requestToPersist as AnyRequest);
        return Promise.resolve();
    }

    // If the command is not in the keepLastInstance array, add the new request as usual
    const requests = [...persistedRequests, requestToPersist];
    const previousLength = persistedRequests.length;
    persistedRequests = requests as AnyRequest[];
    const requestIndex = getClientRequestIndex(requestToPersist as AnyRequest);
    if (requestIndex != null) {
        knownRequestIDs.add(requestIndex);
    }

    Log.info('[PersistedRequests] Request added to memory, persisting to disk', false, {
        command: requestToPersist.command,
        previousQueueLength: previousLength,
        newQueueLength: requests.length,
    });

    return trackOnyxWrite(Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, requests as AnyRequest[]))
        .then(() => {
            Log.info('[PersistedRequests] Request successfully persisted to disk', false, {
                command: requestToPersist.command,
                queueLength: getLength(),
            });
        })
        .catch((error) => {
            // Disk-write failure risks losing this request on a crash — alert as a storage emergency.
            Log.alert('[PersistedRequests] ERROR: Failed to persist request to disk', {
                command: requestToPersist.command,
                queueLength: getLength(),
                error,
            });
        });
}

function endRequestAndRemoveFromQueue<TKey extends OnyxKey>(requestToRemove: Request<TKey>) {
    Log.info('[PersistedRequests] endRequestAndRemoveFromQueue called', false, {
        commandToRemove: requestToRemove.command,
        currentOngoingCommand: ongoingRequest?.command ?? 'null',
        currentQueueLength: persistedRequests.length,
    });

    const previousOngoingRequest = ongoingRequest;
    ongoingRequest = null;

    Log.info('[PersistedRequests] Cleared ongoingRequest', false, {
        previousOngoingCommand: previousOngoingRequest?.command ?? 'null',
    });

    /**
     * We only remove the first matching request because the order of requests matters.
     * If we were to remove all matching requests, we can end up with a final state that is different than what the user intended.
     */
    const requests = [...persistedRequests];
    const index = requests.findIndex((persistedRequest) => deepEqual(persistedRequest, requestToRemove));

    Log.info('[PersistedRequests] Searching for request in queue', false, {
        commandToRemove: requestToRemove.command,
        foundIndex: index,
        wasInQueue: index !== -1,
    });

    if (index !== -1) {
        requests.splice(index, 1);
        Log.info('[PersistedRequests] Removed request from queue', false, {
            command: requestToRemove.command,
            removedAtIndex: index,
        });
    } else {
        Log.info('[PersistedRequests] Request NOT found in queue (expected if it was ongoingRequest)', false, {
            command: requestToRemove.command,
        });
    }

    persistedRequests = requests;

    Log.info('[PersistedRequests] Persisting updated queue and clearing ongoingRequest to disk', false, {
        newQueueLength: persistedRequests.length,
    });

    trackOnyxWrite(
        Onyx.multiSet({
            [ONYXKEYS.PERSISTED_REQUESTS]: persistedRequests,
            [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null,
        }),
    ).then(() => {
        Log.info('[PersistedRequests] Successfully persisted request removal to disk', false, {
            command: requestToRemove.command,
            newQueueLength: getLength(),
        });
    });
}

function deleteRequestsByIndices(indices: number[]): Promise<void> {
    // Create a Set from the indices array for efficient lookup
    const indicesSet = new Set(indices);

    // Create a new array excluding elements at the specified indices
    persistedRequests = persistedRequests.filter((_, index) => !indicesSet.has(index));

    // Update the persisted requests in storage or state as necessary
    return trackOnyxWrite(Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, persistedRequests))
        .then(() => {
            Log.info(`Multiple (${indices.length}) requests removed from the queue. Queue length is ${persistedRequests.length}`);
        })
        .catch((error) => {
            // Swallow so the conflict promise resolves (in-memory queue is the source of truth); alert as a storage emergency.
            Log.alert('[PersistedRequests] ERROR: Failed to persist request deletion to disk', {
                indicesCount: indices.length,
                queueLength: getLength(),
                error,
            });
        });
}

function update<TKey extends OnyxKey>(oldRequestIndex: number, newRequest: Request<TKey>): Promise<void> {
    const requests = [...persistedRequests];
    const oldRequest = requests.at(oldRequestIndex);
    Log.info('[PersistedRequests] Updating a request', false, {oldRequest: sanitizeLogParams(oldRequest), newRequest: sanitizeLogParams(newRequest), oldRequestIndex});
    requests.splice(oldRequestIndex, 1, newRequest as AnyRequest);
    persistedRequests = requests;
    const requestIndex = getClientRequestIndex(newRequest as AnyRequest);
    if (requestIndex != null) {
        knownRequestIDs.add(requestIndex);
        ownRequestIDs.add(requestIndex);
    }
    return trackOnyxWrite(Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, requests)).catch((error) => {
        // Swallow so the conflict promise resolves (in-memory queue is the source of truth); alert as a storage emergency.
        Log.alert('[PersistedRequests] ERROR: Failed to persist updated request to disk', {
            command: newRequest.command,
            queueLength: getLength(),
            error,
        });
    });
}

function updateOngoingRequest<TKey extends OnyxKey>(newRequest: Request<TKey>) {
    Log.info('[PersistedRequests] Updating the ongoing request', false, {ongoingRequest: sanitizeLogParams(ongoingRequest), newRequest: sanitizeLogParams(newRequest)});
    ongoingRequest = newRequest as AnyRequest;

    const ongoingRequestIndex = getClientRequestIndex(newRequest);
    if (ongoingRequestIndex != null) {
        knownOngoingRequestIDs.add(ongoingRequestIndex);
    }
    if (canPersistRequest(ongoingRequest)) {
        trackOnyxWrite(Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, newRequest as AnyRequest));
        return;
    }

    trackOnyxWrite(Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null)).finally(() => {
        ongoingRequest = newRequest as AnyRequest;
    });
}

function processNextRequest(): AnyRequest | null {
    if (ongoingRequest) {
        Log.info('[PersistedRequests] Ongoing Request already set, returning same one', false, {
            command: ongoingRequest.command,
            commandName: ongoingRequest.commandName,
        });
        return ongoingRequest;
    }

    Log.info('[PersistedRequests] processNextRequest called', false, {
        queueLength: persistedRequests.length,
    });

    // You must handle the case where there are no requests to process
    if (persistedRequests.length === 0) {
        Log.info('[PersistedRequests] ERROR: No requests to process but processNextRequest was called');
        throw new Error('No requests to process');
    }

    const nextRequest = persistedRequests.at(0) ?? null;
    ongoingRequest = nextRequest;
    const nextRequestIndex = nextRequest ? getClientRequestIndex(nextRequest) : undefined;
    if (nextRequestIndex != null) {
        knownOngoingRequestIDs.add(nextRequestIndex);
    }

    Log.info('[PersistedRequests] Setting new ongoingRequest', false, {
        command: ongoingRequest?.command ?? 'null',
        persistWhenOngoing: ongoingRequest?.persistWhenOngoing ?? false,
        remainingQueueLength: persistedRequests.length - 1,
    });

    // Create a new array without the first element
    const newPersistedRequests = persistedRequests.slice(1);
    persistedRequests = newPersistedRequests;

    Log.info('[PersistedRequests] Queue updated after moving request to ongoing', false, {
        ongoingCommand: ongoingRequest?.command ?? 'null',
        newQueueLength: persistedRequests.length,
    });

    // Persist both the updated queue and the ongoing request to disk atomically.
    // This ensures that if the app crashes mid-flight, the ongoing request is not
    // lost (Bug #80759 Issue 3a) and the queue on disk matches memory (Issue 3c).
    // On web a request holding a File can't be stored, see canPersistRequest.
    if (canPersistRequest(ongoingRequest)) {
        trackOnyxWrite(
            Onyx.multiSet({
                [ONYXKEYS.PERSISTED_REQUESTS]: persistedRequests,
                [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: ongoingRequest,
            }),
        );
    } else {
        trackOnyxWrite(
            Onyx.multiSet({
                [ONYXKEYS.PERSISTED_REQUESTS]: persistedRequests,
                [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null,
            }),
        ).finally(() => {
            ongoingRequest = nextRequest;
        });
    }

    // Return the local reference, not `ongoingRequest`. The Onyx.multiSet above
    // triggers a synchronous callback (Onyx 3.0.46+) that overwrites `ongoingRequest`
    // with a JSON-serialized copy — which destroys non-serializable values like File
    // objects. The local `nextRequest` still holds the original object.
    return nextRequest;
}

function rollbackOngoingRequest() {
    Log.info('[PersistedRequests] rollbackOngoingRequest called', false, {
        hasOngoingRequest: !!ongoingRequest,
        ongoingCommand: ongoingRequest?.command ?? 'null',
        currentQueueLength: persistedRequests.length,
    });

    if (!ongoingRequest) {
        Log.info('[PersistedRequests] No ongoingRequest to rollback');
        return;
    }

    const requestToRollback = {...ongoingRequest, isRollback: true};

    Log.info('[PersistedRequests] Rolling back request to front of queue', false, {
        command: ongoingRequest.command,
        wasMarkedAsRollback: true,
    });

    // Prepend ongoingRequest to persistedRequests
    persistedRequests.unshift(requestToRollback);

    // Clear the ongoingRequest
    ongoingRequest = null;

    Log.info('[PersistedRequests] Rollback complete', false, {
        rolledBackCommand: requestToRollback.command,
        newQueueLength: persistedRequests.length,
        ongoingRequestCleared: true,
    });

    // Persist both changes to disk so a crash after rollback doesn't lose
    // the rolled-back request or leave a stale ongoingRequest on disk.
    trackOnyxWrite(
        Onyx.multiSet({
            [ONYXKEYS.PERSISTED_REQUESTS]: persistedRequests,
            [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null,
        }),
    );
}

function getAll(): AnyRequest[] {
    return persistedRequests;
}

function getCommands(requests: AnyRequest[]): string[] {
    return requests.map((r) => r.command);
}

function getOngoingRequest(): AnyRequest | null {
    return ongoingRequest;
}

/** The request being sent comes first, since it was taken from the front of the queue, and saves made before the queue loaded come last */
function getAllIncludingOngoing(): AnyRequest[] {
    return [...(ongoingRequest ? [ongoingRequest] : []), ...persistedRequests, ...pendingSaveOperations];
}

/**
 * Reset the pending Onyx write counter. Used ONLY in tests to simulate
 * a clean state before cross-tab event simulations. In production,
 * cross-tab updates arrive via storage events which are independent of
 * the Onyx.set promise lifecycle, so the counter is always 0 at that point.
 */
function resetPendingWritesForTest() {
    pendingOnyxWrites = 0;
}

export {
    clear,
    save,
    getAll,
    getAllIncludingOngoing,
    getClientRequestIndex,
    getCommands,
    endRequestAndRemoveFromQueue,
    update,
    getLength,
    getOngoingRequest,
    processNextRequest,
    updateOngoingRequest,
    rollbackOngoingRequest,
    deleteRequestsByIndices,
    onInitialization,
    onCrossTabRequestsMerged,
    resetPendingWritesForTest,
};
