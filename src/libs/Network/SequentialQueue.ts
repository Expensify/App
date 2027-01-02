import {setIsOpenAppFailureModalOpen} from '@libs/actions/isOpenAppFailureModalOpen';
import {
    deleteRequestsByIndices as deletePersistedRequestsByIndices,
    endRequestAndRemoveFromQueue as endPersistedRequestAndRemoveFromQueue,
    getAll as getAllPersistedRequests,
    getCommands,
    getOngoingRequest as getPersistedOngoingRequest,
    onCrossTabRequestsMerged as onPersistedRequestsCrossTabMerge,
    onInitialization as onPersistedRequestsInitialization,
    processNextRequest as processNextPersistedRequest,
    rollbackOngoingRequest as rollbackOngoingPersistedRequest,
    save as savePersistedRequest,
    update as updatePersistedRequest,
} from '@libs/actions/PersistedRequests';
import {flushQueue, getCurrentAccountID, isEmpty} from '@libs/actions/QueuedOnyxUpdates';
import {isClientTheLeader} from '@libs/ActiveClientManager';
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import {WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import {getIsOffline as isOfflineNetwork, subscribe as subscribeToNetworkState} from '@libs/NetworkState';
import {processWithMiddleware} from '@libs/Request';
import RequestThrottle from '@libs/RequestThrottle';
import {logReceiptEnqueued, logReceiptGaveUp, logReceiptRolledBack, RECEIPT_BEARING_COMMANDS} from '@libs/telemetry/ReceiptObservability';
import type {QueuedReceipt} from '@libs/telemetry/ReceiptObservability';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type OnyxRequest from '@src/types/onyx/Request';
import type {AnyOnyxUpdate, AnyRequest, ConflictData} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import isUnauthorizedSupportalResponse from './isUnauthorizedSupportalResponse';

let shouldFailAllRequests: boolean;
const reportsWithProcessedOfflineComments = new Map<string, string>();
const OFFLINE_COMMENT_COMMANDS = new Set<string>([WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.ADD_ATTACHMENT, WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT]);

// Read when a response resolves rather than during render, so there is no component to pass it in from
// and no render pass for useOnyx to hook into.
let hasLoadedApp = false;
Onyx.connectWithoutView({
    key: ONYXKEYS.HAS_LOADED_APP,
    callback: (value) => {
        hasLoadedApp = value ?? false;
    },
});

/** Retires a local Concierge turn when its queued write is dropped instead of reaching the server. */
function completeFailedConciergeTurn(request: AnyRequest) {
    if (!request.conciergeProcessingReportID || typeof request.data?.reportActionID !== 'string') {
        return;
    }
    AgentZeroOptimisticStore.completeTurn(request.data.reportActionID);
}

// None of the prompting modules leave a mark on the response, so each branch below names the one that owns the prompt.
function hasResponseAlreadyPromptedUser<TKey extends OnyxKey>(response: Response<TKey> | void): boolean {
    const jsonCode = response?.jsonCode;

    // A middleware consumed the response instead of passing it on, the way handleDeletedAccount does when it signs the user out.
    if (!jsonCode) {
        return true;
    }

    // HttpUtils.alertUser shows the update prompt.
    if (jsonCode === CONST.JSON_CODE.UPDATE_REQUIRED) {
        return true;
    }

    // SupportalPermission shows the supportal denial.
    return isUnauthorizedSupportalResponse(response);
}

function shouldShowOpenAppFailureModal<TKey extends OnyxKey>({command, shouldOfferRetryOnFailure}: AnyRequest, response: Response<TKey> | void): boolean {
    return (
        command === WRITE_COMMANDS.OPEN_APP && (!hasLoadedApp || !!shouldOfferRetryOnFailure) && response?.jsonCode !== CONST.JSON_CODE.SUCCESS && !hasResponseAlreadyPromptedUser(response)
    );
}

// Use connectWithoutView since this is for network data and don't affect to any UI
Onyx.connectWithoutView({
    key: ONYXKEYS.NETWORK,
    callback: (network) => {
        if (!network) {
            return;
        }
        shouldFailAllRequests = !!network.shouldFailAllRequests;
    },
});

type RequestError = Error & {
    name?: string;
    message?: string;
    status?: string;
};

let resolveIsReadyPromise: (() => void) | undefined;
let isReadyPromise: Promise<void> = Promise.resolve();
let isReadyPromisePending = false;

/**
 * Marks isReadyPromise as pending so any READ that consults waitForIdle() parks behind us.
 * Idempotent: if already pending, no-op (avoids orphaning subscribers from prior pushes).
 * Called from push()'s sync prelude before the first await, so READs on the next sync line
 * see the pending promise.
 */
function setIsReadyPromisePending() {
    if (isReadyPromisePending) {
        return;
    }
    isReadyPromise = new Promise<void>((resolve) => {
        resolveIsReadyPromise = () => {
            isReadyPromisePending = false;
            resolve();
        };
    });
    isReadyPromisePending = true;
}

// A deferred write (API.writeWhenReady) isn't on the queue yet, so nothing else holds the gate for it.
let deferredWriteClaims = 0;
let deferredWritesLanded: Promise<void> = Promise.resolve();
let resolveDeferredWritesLanded: (() => void) | undefined;
// Bumped by resetQueue() so claims it wiped can't decrement a later one's count.
let deferredWriteGeneration = 0;
let pendingNetworkStateChange: Promise<void> | undefined;
let unsubscribePendingNetworkStateChange: (() => void) | undefined;

/** One shared wake-up for every READ parked on the gate, rather than a subscription per caller. */
function whenNetworkStateChanges(): Promise<void> {
    pendingNetworkStateChange ??= new Promise<void>((resolve) => {
        const unsubscribe = subscribeToNetworkState(() => {
            unsubscribe();
            unsubscribePendingNetworkStateChange = undefined;
            pendingNetworkStateChange = undefined;
            resolve();
        });
        unsubscribePendingNetworkStateChange = unsubscribe;
    });

    return pendingNetworkStateChange;
}

/**
 * Sole writer of the count, so deferredWritesLanded is pending exactly while claims are outstanding -
 * resolving it early would spin waitForIdle().
 */
function setDeferredWriteClaims(count: number) {
    if (count > 0 && deferredWriteClaims === 0) {
        deferredWritesLanded = new Promise<void>((resolve) => {
            resolveDeferredWritesLanded = resolve;
        });
    }

    deferredWriteClaims = Math.max(0, count);

    if (deferredWriteClaims === 0) {
        resolveDeferredWritesLanded?.();
        resolveDeferredWritesLanded = undefined;
        deferredWritesLanded = Promise.resolve();
    }
}

/**
 * Holds the read gate for a write that hasn't been pushed yet. Returns a callback to run once the write
 * has reached the queue - or definitely won't - after which the queue's own gate takes over.
 */
function claimReadGateForDeferredWrite(): () => void {
    const generation = deferredWriteGeneration;
    setDeferredWriteClaims(deferredWriteClaims + 1);
    Log.info('[SequentialQueue] Deferred write claimed the read gate', false, {claims: deferredWriteClaims});

    let hasSettled = false;
    return () => {
        if (hasSettled || generation !== deferredWriteGeneration) {
            return;
        }
        hasSettled = true;
        setDeferredWriteClaims(deferredWriteClaims - 1);
        Log.info('[SequentialQueue] Deferred write released the read gate', false, {claims: deferredWriteClaims});
    };
}

let isSequentialQueueRunning = false;
let currentRequestPromise: Promise<void> | null = null;
let isQueuePaused = false;
let pauseWatchdogTimeoutID: ReturnType<typeof setTimeout> | null = null;
// Identifies which pause() call the watchdog is armed for, so a stale race handler can't touch a later pause.
let pauseGeneration = 0;
let lastSeenUpdateID = 0;
let lastUpdateIDAppliedToClient = 0;
let pauseStartTime = 0;
const sequentialQueueRequestThrottle = new RequestThrottle('SequentialQueue');

function clearPauseWatchdog() {
    if (!pauseWatchdogTimeoutID) {
        return;
    }
    clearTimeout(pauseWatchdogTimeoutID);
    pauseWatchdogTimeoutID = null;
}

type PauseWatchdogEscalation = () => Promise<unknown>;
let pauseWatchdogEscalation: PauseWatchdogEscalation | undefined;

/** Gap-closing step the watchdog runs before unpausing. Registered by OnyxUpdateManager — importing it here would be a dependency cycle. */
function registerPauseWatchdogEscalation(escalation: PauseWatchdogEscalation) {
    pauseWatchdogEscalation = escalation;
}

/**
 * unpause() is not guaranteed to follow pause() — the async gap-resolution chain can die mid-way, stranding
 * the app on a skeleton until refresh. Recover when a paused queue applies no newer update for the full
 * window; progress re-arms the timer, so a slow catch-up never trips it.
 *
 * Re-arming is capped by an absolute ceiling measured from pause(). The re-arm signal only means "some update was
 * applied", not "the gap that paused us is closing" — commands in requestsToIgnoreLastUpdateID advance that key
 * with the gap still open — so without the ceiling a stuck pause could renew itself indefinitely.
 */
function armPauseWatchdog() {
    clearPauseWatchdog();

    if (isOfflineNetwork()) {
        return;
    }

    const generation = pauseGeneration;
    const remainingUntilCeiling = CONST.NETWORK.MAX_PAUSE_WATCHDOG_ABSOLUTE_TIME_MS - (Date.now() - pauseStartTime);
    const delay = Math.max(0, Math.min(CONST.NETWORK.MAX_PAUSE_WATCHDOG_TIME_MS, remainingUntilCeiling));
    pauseWatchdogTimeoutID = setTimeout(() => {
        pauseWatchdogTimeoutID = null;
        if (!isQueuePaused) {
            return;
        }
        Log.alert('[SequentialQueue] Pause watchdog fired — queue stuck paused with no progress, recovering');

        // Close the update gap first, then unpause — capped and failure-swallowed so a hung escalation can't re-deadlock the queue.
        const escalation = pauseWatchdogEscalation?.().catch(() => undefined) ?? Promise.resolve();
        let escalationCapTimeoutID: ReturnType<typeof setTimeout>;
        const escalationCap = new Promise<void>((resolve) => {
            escalationCapTimeoutID = setTimeout(resolve, CONST.NETWORK.MAX_PAUSE_WATCHDOG_ESCALATION_TIME_MS);
        });
        Promise.race([escalation, escalationCap]).then(() => {
            // Whoever won, the cap has no work left — leaving it armed leaks a pending timer.
            clearTimeout(escalationCapTimeoutID);

            // The normal chain may have unpaused meanwhile, or a fresh pause may have started since.
            if (!isQueuePaused || pauseGeneration !== generation) {
                return;
            }
            unpause();
        });
    }, delay);
}

let wasOfflineForPauseWatchdog = false;
let hasSubscribedToNetworkStateForPauseWatchdog = false;

/** Subscribed on the first pause rather than at import: NetworkState imports Log, which reaches back here, so its listener set doesn't exist yet at module-init time. */
function subscribeToNetworkStateForPauseWatchdog() {
    if (hasSubscribedToNetworkStateForPauseWatchdog) {
        return;
    }
    hasSubscribedToNetworkStateForPauseWatchdog = true;
    wasOfflineForPauseWatchdog = isOfflineNetwork();

    subscribeToNetworkState(() => {
        const isOffline = isOfflineNetwork();
        if (isOffline === wasOfflineForPauseWatchdog) {
            return;
        }
        wasOfflineForPauseWatchdog = isOffline;
        if (!isQueuePaused) {
            return;
        }
        if (isOffline) {
            clearPauseWatchdog();
            return;
        }
        pauseStartTime = Date.now();
        armPauseWatchdog();
    });
}

// Progress while paused re-arms the watchdog. Gated on leadership + an actual advance — this key syncs
// cross-tab on web, so a demoted tab would otherwise be re-armed forever by the new leader's progress.
// Use connectWithoutView since this only drives the network queue's watchdog timer and OpenApp tracking, and doesn't affect any UI.
Onyx.connectWithoutView({
    key: ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT,
    callback: (value) => {
        lastUpdateIDAppliedToClient = value ?? 0;
        if (value === undefined) {
            return;
        }
        const didAdvance = value > lastSeenUpdateID;
        lastSeenUpdateID = value;
        if (!isQueuePaused || !didAdvance || !isClientTheLeader()) {
            return;
        }
        armPauseWatchdog();
    },
});

/**
 * Puts the queue into a paused state so that no requests will be processed
 */
function pause() {
    if (isQueuePaused) {
        Log.info('[SequentialQueue] Queue already paused');
        return;
    }

    Log.info('[SequentialQueue] Pausing the queue');
    isQueuePaused = true;
    pauseGeneration++;
    pauseStartTime = Date.now();
    subscribeToNetworkStateForPauseWatchdog();
    armPauseWatchdog();
}

/**
 * Gets the current Onyx queued updates, apply them and clear the queue if the queue is not paused.
 */
function flushOnyxUpdatesQueue() {
    // The only situation where the queue is paused is if we found a gap between the app current data state and our server's. If that happens,
    // we'll trigger async calls to make the client updated again. While we do that, we don't want to insert anything in Onyx.
    if (isQueuePaused) {
        Log.info('[SequentialQueue] Queue already paused');
        return;
    }
    return flushQueue();
}

let queueFlushedDataToStore: AnyOnyxUpdate[] = [];

type PendingOpenAppStorage = {
    promise: Promise<boolean>;
    resolve: (didStore: boolean) => void;
    accountID: number | undefined;

    /** The update its data ends at, or 0 when the server sent none */
    lastUpdateID: number;

    /** Whether the client can lack updates after that one, which an incremental reconnect wouldn't bring */
    hasGap: boolean;
    timeLimit: ReturnType<typeof setTimeout>;
};

// Only answered OpenApps belong here. Waiting for a request that hasn't answered would prevent recovery from retrying it.
const pendingOpenAppStorage = new Set<PendingOpenAppStorage>();

// Answered OpenApps that no save has picked up yet. Each save ends only its own, so one that stores other responses can't end the wait early.
let openAppsToStore: PendingOpenAppStorage[] = [];

/** Resolves once the answered OpenApps are stored, failed to store or ran out of time. Undefined when there is nothing to wait for. */
function getPendingOpenAppStorage(): Promise<{didStore: boolean; lastUpdateID: number; hasGap: boolean}> | undefined {
    const pending = [...pendingOpenAppStorage].filter((storage) => storage.accountID === getCurrentAccountID());
    if (pending.length === 0) {
        return;
    }
    return Promise.all(pending.map((storage) => storage.promise)).then((results) => ({
        didStore: results.every(Boolean),
        lastUpdateID: Math.max(...pending.map((storage) => storage.lastUpdateID)),
        hasGap: pending.some((storage) => storage.hasGap),
    }));
}

/** Call it when a response moves the client to the given update without saying which update came before it. */
function markGapAfterOpenApp(lastUpdateID: number) {
    for (const storage of pendingOpenAppStorage) {
        storage.hasGap ||= lastUpdateID > storage.lastUpdateID;
    }
}

function finishOpenAppStorage(storage: PendingOpenAppStorage, didStore: boolean) {
    clearTimeout(storage.timeLimit);
    pendingOpenAppStorage.delete(storage);
    storage.resolve(didStore);
}

function trackOpenAppStorage(lastUpdateID: number) {
    let resolveStorage: (didStore: boolean) => void = () => {};
    const promise = new Promise<boolean>((resolve) => {
        resolveStorage = resolve;
    });
    const storage: PendingOpenAppStorage = {
        promise,
        resolve: resolveStorage,
        accountID: getCurrentAccountID(),
        lastUpdateID,

        // A response outside the queue can be applied before OpenApp is answered
        hasGap: lastUpdateIDAppliedToClient > lastUpdateID,

        // A save can hang, and a tab that loses the lead while paused never stores, so reconnects can't wait forever.
        timeLimit: setTimeout(() => {
            Log.hmmm('[OnyxUpdateManagerError] OpenApp was not stored in time, reconnects stop waiting for it', {lastUpdateID, isQueuePaused});
            finishOpenAppStorage(storage, false);
        }, CONST.NETWORK.MAX_OPEN_APP_STORAGE_TIME_MS),
    };
    pendingOpenAppStorage.add(storage);
    openAppsToStore.push(storage);
}

// Use connectWithoutView since this is for network queue and don't affect to any UI
Onyx.connectWithoutView({
    key: ONYXKEYS.QUEUE_FLUSHED_DATA,
    callback: (val) => {
        if (!val) {
            return;
        }
        queueFlushedDataToStore = val;
    },
});

function saveQueueFlushedData<TKey extends OnyxKey>(...onyxUpdates: Array<OnyxUpdate<TKey>>) {
    const newValue = [...queueFlushedDataToStore, ...onyxUpdates];
    // eslint-disable-next-line rulesdir/prefer-actions-set-data
    return Onyx.set(ONYXKEYS.QUEUE_FLUSHED_DATA, newValue).then(() => {
        Log.info('[SequentialQueue] QueueFlushedData has been stored.', false, {newValue});
    });
}
function clearQueueFlushedData() {
    // eslint-disable-next-line rulesdir/prefer-actions-set-data
    return Onyx.set(ONYXKEYS.QUEUE_FLUSHED_DATA, null).then(() => {
        queueFlushedDataToStore.length = 0;
        Log.info('[SequentialQueue] QueueFlushedData has been cleared.');
    });
}
function getQueueFlushedData() {
    return queueFlushedDataToStore;
}

async function applyQueueFlushedData(): Promise<void> {
    const queueFlushedData = getQueueFlushedData();
    if (queueFlushedData.length === 0) {
        Log.info('[SequentialQueue] No queueFlushedData to apply');
        return;
    }
    Log.info('[SequentialQueue] Applying queueFlushedData', false, {
        queueFlushedDataLength: queueFlushedData.length,
    });
    try {
        await Onyx.update(queueFlushedData);
    } catch (error) {
        Log.alert('[OnyxUpdateManagerError] Failed to store queueFlushedData', {error: error instanceof Error ? error.message : String(error)});
        throw error;
    }
    Log.info('[SequentialQueue] QueueFlushedData has been applied and stored', false, {
        queueFlushedDataLength: queueFlushedData.length,
    });
    clearQueueFlushedData();
}

/** Stores the responses of a drained queue, then the data that has to land after them, like HAS_LOADED_APP. */
async function storeQueuedData({isAfterPause = false} = {}): Promise<void> {
    // Nothing is stored while paused. unpause() does it later, so the OpenApps stay pending until then.
    if (isQueuePaused) {
        Log.info('[SequentialQueue] Queue already paused');
        return;
    }
    const openApps = openAppsToStore;
    openAppsToStore = [];
    if (isAfterPause) {
        // An update applied during the pause is about to be overwritten by the older OpenApp data
        markGapAfterOpenApp(lastUpdateIDAppliedToClient);
    }
    let didStore = false;
    try {
        await flushOnyxUpdatesQueue();
        if (!isAfterPause || isClientTheLeader()) {
            await applyQueueFlushedData();
        }
        didStore = true;
    } catch {
        // Both steps log their own failure.
    } finally {
        for (const openApp of openApps) {
            finishOpenAppStorage(openApp, didStore);
        }
    }
}

/**
 * Process any persisted requests, when online, one at a time until the queue is empty.
 *
 * If a request fails due to some kind of network error, such as a request being throttled or when our backend is down, then we retry it with an exponential back off process until a response
 * is successfully returned. The first time a request fails we set a random, small, initial wait time. After waiting, we retry the request. If there are subsequent failures the request wait
 * time is doubled creating an exponential back off in the frequency of requests hitting the server. Since the initial wait time is random and it increases exponentially, the load of
 * requests to our backend is evenly distributed and it gradually decreases with time, which helps the servers catch up.
 */
function process(): Promise<void> {
    // A sleeping retry always wakes up back into process(), so these two guards are where the throttle
    // stops. One throttle serves every command, so shed this run's retry count and backoff here rather
    // than charging them to whichever command runs next.

    // When the queue is paused, return early. This prevents any new requests from happening.
    // The queue will be flushed again when the queue is unpaused.
    if (isQueuePaused) {
        Log.info('[SequentialQueue] Unable to process. Queue is paused.');
        sequentialQueueRequestThrottle.clear();
        return Promise.resolve();
    }

    if (isOfflineNetwork()) {
        Log.info('[SequentialQueue] Unable to process. We are offline.');
        sequentialQueueRequestThrottle.clear();
        return Promise.resolve();
    }

    const persistedRequests = getAllPersistedRequests();
    const ongoingRequest = getPersistedOngoingRequest();

    Log.info('[SequentialQueue] process() called', false, {
        persistedRequestsLength: persistedRequests.length,
        hasOngoingRequest: !!ongoingRequest,
        isSequentialQueueRunning,
    });

    if (persistedRequests.length === 0 && !ongoingRequest) {
        Log.info('[SequentialQueue] Unable to process. No requests to process.');
        return Promise.resolve();
    }

    const requestToProcess = processNextPersistedRequest();
    if (!requestToProcess) {
        Log.info('[SequentialQueue] Unable to process. No next request to handle.');
        return Promise.resolve();
    }

    // Messages sent offline get their real time from the server on replay, which is newer than the time the
    // queued read carries. That leaves the report unread, so move the read up to our own message's time.
    // Out of scope: a read queued before the comment (it stays ahead in the queue), a message from someone
    // else in the same window, and losing the change below if the app is killed before the request is sent.
    if (requestToProcess.command === WRITE_COMMANDS.READ_NEWEST_ACTION && requestToProcess.initiatedOffline) {
        const reportID = requestToProcess.data?.reportID;

        // Marking a message unread must always win, so skip everything while one is queued for this report.
        const hasPendingSameReportMarkAsUnread =
            typeof reportID === 'string' && getAllPersistedRequests().some((request) => request.command === WRITE_COMMANDS.MARK_AS_UNREAD && request.data?.reportID === reportID);
        if (typeof reportID === 'string' && !hasPendingSameReportMarkAsUnread && reportsWithProcessedOfflineComments.has(reportID)) {
            const recordedTime = reportsWithProcessedOfflineComments.get(reportID);
            const currentLastReadTime = typeof requestToProcess.data?.lastReadTime === 'string' ? requestToProcess.data.lastReadTime : '';
            if (recordedTime && recordedTime > currentLastReadTime) {
                requestToProcess.data = {
                    ...requestToProcess.data,
                    lastReadTime: recordedTime,
                };

                // eslint-disable-next-line rulesdir/prefer-actions-set-data -- fixing this queue's own request value, not general report state
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {lastReadTime: recordedTime});
            }

            // Keep the entry: a retried request comes back with the old time and needs fixing again.
        }
    }

    Log.info('[SequentialQueue] Starting to process request', false, {
        command: requestToProcess.command,
        isRollback: requestToProcess.isRollback ?? false,
        persistWhenOngoing: requestToProcess.persistWhenOngoing ?? false,
    });

    // Set the current request to a promise awaiting its processing so that getCurrentRequest can be used to take some action after the current request has processed.
    currentRequestPromise = processWithMiddleware(requestToProcess, true)
        .then((response) => {
            if (requestToProcess.command === WRITE_COMMANDS.OPEN_APP && response?.jsonCode === CONST.JSON_CODE.SUCCESS) {
                trackOpenAppStorage(Number(response.lastUpdateID ?? CONST.DEFAULT_NUMBER_ID));
            }

            // Remember the server time of messages sent offline, for the read above.
            if (requestToProcess.initiatedOffline && OFFLINE_COMMENT_COMMANDS.has(requestToProcess.command)) {
                const reportID = requestToProcess.data?.reportID;
                const reportActionID = requestToProcess.data?.reportActionID;
                if (typeof reportID === 'string' && typeof reportActionID === 'string') {
                    let serverTimestamp = '';

                    // Match our own reportActionID, not the report's lastVisibleActionCreated, which can be
                    // someone else's newer action. No match means we record nothing.
                    for (const update of response?.onyxData ?? []) {
                        if (update.key !== `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`) {
                            continue;
                        }
                        const value: unknown = update.value;
                        if (!value || typeof value !== 'object') {
                            continue;
                        }
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the value is a map of report actions, and the action we read is checked below
                        const actionValue: unknown = (value as Record<string, unknown>)[reportActionID];
                        if (!actionValue || typeof actionValue !== 'object' || !('created' in actionValue)) {
                            continue;
                        }
                        const created = actionValue.created;
                        if (typeof created === 'string' && created > serverTimestamp) {
                            serverTimestamp = created;
                        }
                    }

                    const currentMax = reportsWithProcessedOfflineComments.get(reportID) ?? '';
                    if (serverTimestamp && serverTimestamp > currentMax) {
                        reportsWithProcessedOfflineComments.set(reportID, serverTimestamp);
                    }
                }
            }

            Log.info('[SequentialQueue] Request processed successfully', false, {
                command: requestToProcess.command,
                shouldPauseQueue: response?.shouldPauseQueue ?? false,
                hasQueueFlushedData: !!requestToProcess.queueFlushedData,
            });

            // A response might indicate that the queue should be paused. This happens when a gap in onyx updates is detected between the client and the server and
            // that gap needs resolved before the queue can continue.
            if (response?.shouldPauseQueue) {
                Log.info("[SequentialQueue] Handled 'shouldPauseQueue' in response. Pausing the queue.");
                pause();
            }

            Log.info('[SequentialQueue] Removing persisted request because it was processed successfully.', false, {
                command: requestToProcess.command,
                remainingRequests: getAllPersistedRequests().length,
            });
            endPersistedRequestAndRemoveFromQueue(requestToProcess);

            // Only commit queueFlushedData (e.g. HAS_LOADED_APP: true) on success — HttpUtils resolves (not rejects) app-level
            // failures, so committing on a failed-but-resolved OpenApp/ReconnectApp would wrongly mark the app as loaded and
            // break self-healing on the next boot. A response that pauses the queue is deferred until the update gap closes, so
            // OnyxUpdateManager saves its flush data once it applies that response, otherwise the flush data could land first.
            if (requestToProcess.queueFlushedData && response?.jsonCode === CONST.JSON_CODE.SUCCESS && !response.shouldPauseQueue) {
                Log.info('[SequentialQueue] Will store queueFlushedData.', false, {
                    command: requestToProcess.command,
                    queueFlushedDataLength: requestToProcess.queueFlushedData.length,
                });
                saveQueueFlushedData(...requestToProcess.queueFlushedData);
            } else if (shouldShowOpenAppFailureModal(requestToProcess, response)) {
                Log.info('[SequentialQueue] OpenApp resolved with an app-level error, showing the failure modal', false, {jsonCode: response?.jsonCode});
                setIsOpenAppFailureModalOpen(true);
            }

            sequentialQueueRequestThrottle.clear();
            Log.info('[SequentialQueue] Continuing to process next request');
            return process();
        })
        .catch((error: RequestError) => {
            Log.info('[SequentialQueue] Request failed with error', false, {
                command: requestToProcess.command,
                errorName: error.name ?? 'unknown',
                errorMessage: error.message ?? 'unknown',
                errorStatus: error.status ?? 'unknown',
                shouldFailAllRequests,
            });

            // On sign out we cancel any in flight requests from the user. Since that user is no longer signed in their requests should not be retried.
            // Duplicate records don't need to be retried as they just mean the record already exists on the server
            if (error.name === CONST.ERROR.REQUEST_CANCELLED || error.message === CONST.ERROR.DUPLICATE_RECORD || shouldFailAllRequests) {
                if (error.name === CONST.ERROR.REQUEST_CANCELLED || shouldFailAllRequests) {
                    completeFailedConciergeTurn(requestToProcess);
                }
                if (shouldFailAllRequests) {
                    const onyxUpdates = [...(requestToProcess.failureData ?? []), ...(requestToProcess.finallyData ?? [])] as AnyOnyxUpdate[];
                    logReceiptRolledBack({command: requestToProcess.command, data: requestToProcess.data, failureData: requestToProcess.failureData, trigger: 'failAll'});
                    Log.info('[SequentialQueue] Applying failure and finally data because shouldFailAllRequests', false, {
                        command: requestToProcess.command,
                        updatesCount: onyxUpdates.length,
                    });
                    Onyx.update(onyxUpdates);
                }
                Log.info("[SequentialQueue] Removing persisted request because it failed and doesn't need to be retried.", false, {
                    command: requestToProcess.command,
                    errorName: error.name,
                    errorMessage: error.message,
                });
                endPersistedRequestAndRemoveFromQueue(requestToProcess);
                sequentialQueueRequestThrottle.clear();
                return process();
            }

            if (error.message === CONST.ERROR.ALREADY_CREATED) {
                const onyxUpdates = [...(requestToProcess.successData ?? []), ...(requestToProcess.finallyData ?? [])] as AnyOnyxUpdate[];
                Log.info('[SequentialQueue] Applying success and finally data on ALREADY_CREATED — resource already exists server-side', false, {
                    command: requestToProcess.command,
                    updatesCount: onyxUpdates.length,
                });
                Onyx.update(onyxUpdates);
                Log.info('[SequentialQueue] Removing persisted request because the resource was already created server-side.', false, {
                    command: requestToProcess.command,
                    errorMessage: error.message,
                });
                endPersistedRequestAndRemoveFromQueue(requestToProcess);
                sequentialQueueRequestThrottle.clear();
                return process();
            }
            // For rate limiting errors (429) on ResendValidateCode, don't retry to prevent spam
            if (error.message === CONST.ERROR.THROTTLED && requestToProcess.command === WRITE_COMMANDS.RESEND_VALIDATE_CODE) {
                Log.info('[SequentialQueue] RESEND_VALIDATE_CODE throttled, not retrying', false, {
                    command: requestToProcess.command,
                });
                Onyx.update(requestToProcess.failureData ?? []);
                endPersistedRequestAndRemoveFromQueue(requestToProcess);
                sequentialQueueRequestThrottle.clear();
                return process();
            }

            Log.info('[SequentialQueue] Will retry request after rollback and throttle delay', false, {
                command: requestToProcess.command,
                errorMessage: error.message,
            });

            rollbackOngoingPersistedRequest();
            return sequentialQueueRequestThrottle
                .sleep(error, requestToProcess.command)
                .then(() => {
                    Log.info('[SequentialQueue] Throttle delay completed, retrying request', false, {
                        command: requestToProcess.command,
                    });
                    return process();
                })
                .catch(() => {
                    Log.info('[SequentialQueue] Request failed too many times, giving up', false, {
                        command: requestToProcess.command,
                        errorMessage: error.message,
                    });
                    const receiptData = (requestToProcess.data ?? {}) as {transactionID?: string; receipt?: {receiptTraceId?: string}};
                    if (RECEIPT_BEARING_COMMANDS.has(requestToProcess.command) && receiptData.receipt) {
                        logReceiptGaveUp({
                            receiptTraceId: receiptData.receipt.receiptTraceId,
                            transactionID: receiptData.transactionID,
                            command: requestToProcess.command,
                            errorMessage: error.message,
                            errorName: error.name,
                        });
                    }
                    logReceiptRolledBack({command: requestToProcess.command, data: requestToProcess.data, failureData: requestToProcess.failureData, trigger: 'gaveUp'});
                    completeFailedConciergeTurn(requestToProcess);
                    Onyx.update(requestToProcess.failureData ?? []);
                    endPersistedRequestAndRemoveFromQueue(requestToProcess);
                    sequentialQueueRequestThrottle.clear();
                    if (requestToProcess.command === WRITE_COMMANDS.OPEN_APP) {
                        setIsOpenAppFailureModalOpen(true);
                    }
                    return process();
                });
        });

    return currentRequestPromise;
}

/**
 * @param shouldResetPromise Determines whether the isReadyPromise should be reset.
 * A READ request will wait until all the WRITE requests are done, using the isReadyPromise promise.
 * Resetting can cause unresolved READ requests to hang if tied to the old promise,
 * so some cases (e.g., unpausing) require skipping the reset to maintain proper behavior.
 */
function flush(shouldResetPromise = true) {
    // When the queue is paused, return early. This will keep an requests in the queue and they will get flushed again when
    // the queue is unpaused
    if (isQueuePaused) {
        Log.info('[SequentialQueue] Unable to flush. Queue is paused.');
        return;
    }

    if (isOfflineNetwork()) {
        Log.info('[SequentialQueue] Unable to flush. We are offline.');
        return;
    }

    if (isSequentialQueueRunning) {
        Log.info('[SequentialQueue] Unable to flush. Queue is already running.');
        return;
    }

    const currentPersistedRequests = getAllPersistedRequests();
    const currentOngoingRequest = getPersistedOngoingRequest();
    const persistedRequestsLength = currentPersistedRequests.length;
    const hasOnyxUpdates = !isEmpty();

    Log.info('[SequentialQueue] flush() called', false, {
        shouldResetPromise,
        persistedRequestsLength,
        hasOngoingRequest: !!currentOngoingRequest,
        hasQueuedOnyxUpdates: hasOnyxUpdates,
        isClientTheLeader: isClientTheLeader(),
    });

    if (persistedRequestsLength === 0 && !currentOngoingRequest && !hasOnyxUpdates) {
        Log.info('[SequentialQueue] Unable to flush. No requests or queued Onyx updates to process.');
        // push() may have marked isReadyPromise pending in its sync prelude (e.g. a conflict
        // resolver deleted the only request without pushing a replacement). Resolve here so READs
        // parked on waitForIdle() don't hang until unrelated queue activity releases them.
        resolveIsReadyPromise?.();
        return;
    }

    Log.info('[SequentialQueue] Checking if client is leader', false, {
        persistedRequestsLength,
        hasOngoingRequest: !!currentOngoingRequest,
        hasOnyxUpdates,
    });

    // ONYXKEYS.PERSISTED_REQUESTS is shared across clients, thus every client/tab will have a copy
    // It is very important to only process the queue from leader client otherwise requests will be duplicated.
    if (!isClientTheLeader()) {
        Log.info('[SequentialQueue] Unable to flush. Client is not the leader.', false, {
            persistedRequestsLength,
            hasOngoingRequest: !!currentOngoingRequest,
        });
        // push() may have marked isReadyPromise pending in its sync prelude. Followers never
        // process the queue, so resolve here — otherwise READs parked on waitForIdle() would
        // hang forever on this tab after any write.
        resolveIsReadyPromise?.();
        return;
    }

    Log.info('[SequentialQueue] Starting queue processing', false, {
        persistedRequestsLength,
        hasOngoingRequest: !!currentOngoingRequest,
        persistedCommands: getCommands(currentPersistedRequests),
    });

    isSequentialQueueRunning = true;

    if (shouldResetPromise) {
        // Mark isReadyPromise as pending so READs (waitForIdle) park behind us.
        // Idempotent — safe if push() already marked it pending in its sync prelude.
        setIsReadyPromisePending();
    }

    // Ensure persistedRequests are read from storage before proceeding with the queue
    // Use connectWithoutView since this is for network queue and don't affect to any UI
    const connection = Onyx.connectWithoutView({
        key: ONYXKEYS.PERSISTED_REQUESTS,
        callback: () => {
            Log.info('[SequentialQueue] PERSISTED_REQUESTS loaded, starting process()', false, {
                requestsLength: getAllPersistedRequests().length,
                ongoingCommand: getPersistedOngoingRequest()?.command ?? 'null',
            });
            connection.unsubscribe();
            process().finally(() => {
                const remainingPersistedRequests = getAllPersistedRequests().length;
                const hasOngoingRequest = !!getPersistedOngoingRequest();
                const hasRemainingRequests = remainingPersistedRequests > 0 || hasOngoingRequest;
                Log.info('[SequentialQueue] Finished processing queue.', false, {
                    remainingRequests: remainingPersistedRequests,
                    isOffline: isOfflineNetwork(),
                    willResolvePromise: isOfflineNetwork() || !hasRemainingRequests,
                });

                isSequentialQueueRunning = false;

                if (!hasRemainingRequests) {
                    reportsWithProcessedOfflineComments.clear();
                }

                // Use isOfflineNetwork() — not isQueuePaused — to decide whether to resolve isReadyPromise.
                // isQueuePaused is true for both offline pauses AND shouldPauseQueue (data gap sync).
                // For shouldPauseQueue, WRITEs are still pending so READs must wait (don't resolve).
                // For offline, the queue can't process anyway so READs should proceed (resolve).
                if (isOfflineNetwork() || !hasRemainingRequests) {
                    Log.info('[SequentialQueue] Resolving isReadyPromise', false, {
                        reason: isOfflineNetwork() ? 'offline' : 'queue empty',
                    });
                    resolveIsReadyPromise?.();
                }
                currentRequestPromise = null;

                // The queue can be paused when we sync the data with backend so we should only update the Onyx data when the queue is empty
                if (!hasRemainingRequests) {
                    Log.info('[SequentialQueue] Queue is empty, flushing Onyx updates');
                    storeQueuedData();
                } else {
                    Log.info('[SequentialQueue] Queue still has requests, NOT flushing Onyx updates', false, {
                        remainingRequests: remainingPersistedRequests,
                        hasOngoingRequest,
                    });
                }
            });
        },
    });
}

/**
 * Unpauses the queue and flushes all the requests that were in it or were added to it while paused
 */
function unpause() {
    if (!isQueuePaused) {
        Log.info('[SequentialQueue] Unable to unpause queue. We are already processing.');
        return;
    }

    const currentPersistedRequests = getAllPersistedRequests();
    const currentOngoingRequest = getPersistedOngoingRequest();
    const numberOfPersistedRequests = currentPersistedRequests.length;
    const persistedCommands = getCommands(currentPersistedRequests);

    Log.info('[SequentialQueue] Unpausing the queue', false, {
        numberOfPersistedRequests,
        hasOngoingRequest: !!currentOngoingRequest,
        persistedCommands,
    });

    isQueuePaused = false;
    clearPauseWatchdog();

    // If there are no persisted requests, we need to flush the Onyx updates queue
    if (numberOfPersistedRequests === 0 && !currentOngoingRequest) {
        Log.info('[SequentialQueue] No persisted requests, flushing Onyx updates queue');
        // The queue drained while paused, so it skipped the flush data then. The flush data is shared by all tabs, and a tab
        // that lost leadership while paused can still get here through the pause watchdog, so leave it to the leader.
        storeQueuedData({isAfterPause: true});
    }

    // We pass shouldResetPromise=false to preserve the existing isReadyPromise so that
    // pending READ requests (waiting via waitForIdle()) resolve correctly after WRITEs complete.
    Log.info('[SequentialQueue] Calling flush(false) to start processing', false, {
        numberOfPersistedRequests,
    });
    flush(false);
}

function isRunning(): boolean {
    return isSequentialQueueRunning;
}

function isPaused(): boolean {
    return isQueuePaused;
}

// Flush the queue when the persisted requests are initialized
onPersistedRequestsInitialization(flush);

// Flush the queue when another tab enqueues new requests
onPersistedRequestsCrossTabMerge(flush);

async function handleConflictActions<TKey extends OnyxKey>(conflictAction: ConflictData, newRequest: OnyxRequest<TKey>): Promise<void> {
    Log.info('[SequentialQueue] handleConflictActions', false, {
        conflictType: conflictAction.type,
        newCommand: newRequest.command,
        currentQueueLength: getAllPersistedRequests().length,
    });

    if (conflictAction.type === 'push') {
        Log.info('[SequentialQueue] Conflict resolution: PUSH', false, {
            command: newRequest.command,
        });
        await savePersistedRequest(newRequest);
    } else if (conflictAction.type === 'replace') {
        Log.info('[SequentialQueue] Conflict resolution: REPLACE', false, {
            command: newRequest.command,
            replaceIndex: conflictAction.index,
            replacementRequest: conflictAction.request?.command ?? newRequest.command,
        });
        await updatePersistedRequest(conflictAction.index, conflictAction.request ?? (newRequest as AnyRequest));
    } else if (conflictAction.type === 'delete') {
        Log.info('[SequentialQueue] Conflict resolution: DELETE', false, {
            command: newRequest.command,
            deleteIndices: conflictAction.indices,
            willPushNewRequest: conflictAction.pushNewRequest ?? false,
            hasNextAction: !!conflictAction.nextAction,
        });
        const deletion = deletePersistedRequestsByIndices(conflictAction.indices);
        if (conflictAction.pushNewRequest) {
            Log.info('[SequentialQueue] Pushing new request after delete', false, {
                command: newRequest.command,
            });
            // Both calls update the queue in memory before returning. Append before awaiting persistence so a request
            // queued in the meantime cannot be saved and sent ahead of this one.
            await Promise.all([deletion, savePersistedRequest(newRequest)]);
        } else {
            await deletion;
        }
        if (conflictAction.nextAction) {
            Log.info('[SequentialQueue] Processing next conflict action', false, {
                command: newRequest.command,
                nextActionType: conflictAction.nextAction.type,
            });
            await handleConflictActions(conflictAction.nextAction, newRequest);
        }
    } else {
        Log.info('[SequentialQueue] No action performed, request ignored', false, {
            command: newRequest.command,
            conflictType: conflictAction.type,
        });
    }
}

async function push<TKey extends OnyxKey>(newRequest: OnyxRequest<TKey>): Promise<void> {
    const currentRequests = getAllPersistedRequests();
    Log.info('[SequentialQueue] push() called', false, {
        command: newRequest.command,
        hasConflictChecker: !!newRequest.checkAndFixConflictingRequest,
        currentQueueLength: currentRequests.length,
        isOffline: isOfflineNetwork(),
        isSequentialQueueRunning,
    });

    if (RECEIPT_BEARING_COMMANDS.has(newRequest.command)) {
        const data = (newRequest.data ?? {}) as {
            transactionID?: string;
            receipt?: QueuedReceipt;
        };
        if (data.receipt) {
            data.receipt.receiptEnqueuedAt = Date.now();
            logReceiptEnqueued({
                receipt: data.receipt,
                transactionID: data.transactionID,
                command: newRequest.command,
                persistedQueueLength: currentRequests.length,
            });
        }
    }

    let persistencePromise: Promise<void>;

    if (newRequest.checkAndFixConflictingRequest) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The queue can contain different Onyx keys, but the resolver expects the new request's key. Filtering would change conflict indices.
        const {conflictAction} = newRequest.checkAndFixConflictingRequest(currentRequests as Array<OnyxRequest<TKey>>);
        Log.info('[SequentialQueue] Conflict action determined', false, {
            command: newRequest.command,
            conflictType: conflictAction.type,
        });

        // don't try to serialize a function.
        // eslint-disable-next-line no-param-reassign
        delete newRequest.checkAndFixConflictingRequest;
        persistencePromise = handleConflictActions(conflictAction, newRequest);
    } else {
        persistencePromise = savePersistedRequest(newRequest);
    }

    if (isOfflineNetwork()) {
        Log.info('[SequentialQueue] Request persisted but not flushing — we are offline', false, {
            command: newRequest.command,
            queueLength: getAllPersistedRequests().length,
        });
        await persistencePromise;
        return;
    }

    // Mark the ready-promise pending sync (before the first await) so any READ that fires on
    // the next synchronous line via waitForIdle() correctly parks behind this write.
    setIsReadyPromisePending();

    // Block until the Onyx disk commit lands so flush() → XHR cannot race the disk write —
    // a process kill in that window would lose the request on next launch.
    try {
        await persistencePromise;
    } catch {
        // Backstop: persistence alerts+swallows on failure, so this shouldn't reject. If it ever does,
        // flush anyway (the request is already in the in-memory queue) rather than stranding isReadyPromise.
        Log.info('[SequentialQueue] Persist rejected — flushing anyway', false, {command: newRequest.command});
    }

    // The network may have flipped offline while we awaited the disk write. flush() would
    // early-return on its offline check without resolving isReadyPromise, leaving READs parked
    // on waitForIdle() until an unrelated reconnect drains the queue. Resolve here so READs
    // proceed — consistent with flush() resolving isReadyPromise when offline.
    if (isOfflineNetwork()) {
        Log.info('[SequentialQueue] Went offline during persist — resolving isReadyPromise without flushing', false, {
            command: newRequest.command,
        });
        resolveIsReadyPromise?.();
        return;
    }

    if (isSequentialQueueRunning) {
        Log.info('[SequentialQueue] Queue is running. Will flush when the current request is finished.', false, {
            command: newRequest.command,
        });
        isReadyPromise.then(() => flush(false));
        return;
    }

    Log.info('[SequentialQueue] Queue is not running. Flushing the queue.', false, {
        command: newRequest.command,
    });
    flush(false);
}

function getCurrentRequest(): Promise<void> {
    if (currentRequestPromise === null) {
        return Promise.resolve();
    }
    return currentRequestPromise;
}

/**
 * Resolves when the queue is done processing all persisted write requests, deferred writes included.
 * Skipped while offline, where the queue can't run and push()/flush() open the gate for the same reason.
 */
async function waitForIdle(): Promise<unknown> {
    while (deferredWriteClaims > 0 && !isOfflineNetwork()) {
        Log.info('[SequentialQueue] READ is waiting on a deferred write', false, {claims: deferredWriteClaims});
        // The waits are deliberately sequential, each one re-checks the claim count and the
        // network, so going offline releases READs and coming back re-parks them.
        // eslint-disable-next-line no-await-in-loop
        await Promise.race([deferredWritesLanded, whenNetworkStateChanges()]);
    }

    // Read after the wait, the deferred write's push() has re-closed the gate by now.
    return isReadyPromise;
}

/**
 * Clear any pending requests during test runs
 * This is to prevent previous requests interfering with other tests
 */
function resetQueue(): void {
    for (const storage of pendingOpenAppStorage) {
        finishOpenAppStorage(storage, false);
    }
    openAppsToStore = [];
    isSequentialQueueRunning = false;
    currentRequestPromise = null;
    isQueuePaused = false;
    lastSeenUpdateID = 0;
    lastUpdateIDAppliedToClient = 0;
    clearPauseWatchdog();
    isReadyPromise = Promise.resolve();
    isReadyPromisePending = false;
    resolveIsReadyPromise = undefined;
    deferredWriteGeneration += 1;
    setDeferredWriteClaims(0);
    unsubscribePendingNetworkStateChange?.();
    unsubscribePendingNetworkStateChange = undefined;
    pendingNetworkStateChange = undefined;
}

export {
    claimReadGateForDeferredWrite,
    flush,
    getCurrentRequest,
    getPendingOpenAppStorage,
    isPaused,
    isRunning,
    markGapAfterOpenApp,
    pause,
    push,
    registerPauseWatchdogEscalation,
    resetQueue,
    sequentialQueueRequestThrottle,
    unpause,
    waitForIdle,
    getQueueFlushedData,
    saveQueueFlushedData,
    clearQueueFlushedData,
};
export type {RequestError};
