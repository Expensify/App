import {isClientTheLeader} from '@libs/ActiveClientManager';
import Log from '@libs/Log';
import {setAuthToken} from '@libs/Network/NetworkStore';
import {getCurrentRequest, registerPauseWatchdogEscalation, unpause as unpauseSequentialQueue} from '@libs/Network/SequentialQueue';
import {isRecord} from '@libs/ObjectUtils';

import {finalReconnectAppAfterActivatingReliableUpdates, getMissingOnyxUpdates, reconnectApp, reconnectAppWithSideEffects} from '@userActions/App';
import {getEffectiveLastUpdateID, getPersistedLastUpdateID} from '@userActions/OnyxUpdates';
import {getOngoingRequest} from '@userActions/PersistedRequests';
import {getCurrentAccountID, getCurrentFlushPromise} from '@userActions/QueuedOnyxUpdates';
import {isReconnectFamilyRequest, reconnectCoverageFrom} from '@userActions/RequestConflictUtils';
import updateSessionAuthTokens from '@userActions/Session/updateSessionAuthTokens';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxUpdatesFromServer} from '@src/types/onyx';
import type {OnyxServerUpdate} from '@src/types/onyx/OnyxUpdatesFromServer';
import {isValidOnyxUpdateFromServer} from '@src/types/onyx/OnyxUpdatesFromServer';

import type {OnyxEntry, OnyxKey, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {AnyDeferredUpdatesDictionary} from './types';

import {isFetchQueuedBehindStagedWrites, settleDroppedRequests, validateAndApplyDeferredUpdates} from './utils';
import {
    clear as clearDeferredOnyxUpdates,
    enqueue as enqueueDeferredOnyxUpdates,
    getMissingOnyxUpdatesQueryPromise,
    getUpdates as getDeferredOnyxUpdates,
    isEmpty as isEmptyDeferredOnyxUpdates,
    setMissingOnyxUpdatesQueryPromise,
} from './utils/DeferredOnyxUpdates';

// This file is in charge of looking at the updateIDs coming from the server and comparing them to the last updateID that the client has.
// If the client is behind the server, then we need to
// 1. Pause all sequential queue requests
// 2. Pause all Onyx updates from Pusher
// 3. Get the missing updates from the server
// 4. Apply those updates
// 5. Apply the original update that triggered this request (it could have come from either HTTPS or Pusher)
// 6. Restart the sequential queue
// 7. Restart the Onyx updates from Pusher
// This will ensure that the client is up-to-date with the server and all the updates have been applied in the correct order.
// It's important that this file is separate and not imported by OnyxUpdates.js, so that there are no circular dependencies.
// Onyx is used as a pub/sub mechanism to break out of the circular dependency.
// The circular dependency happens because this file calls API.GetMissingOnyxUpdates() which uses the SaveResponseInOnyx.js file (as a middleware).
// Therefore, SaveResponseInOnyx.js can't import and use this file directly.

let isLoadingApp = false;
// `isLoadingApp` is not dependent on any changes on the UI,
// so it is okay to use `connectWithoutView` here.
Onyx.connectWithoutView({
    key: ONYXKEYS.IS_LOADING_APP,
    callback: (value) => {
        isLoadingApp = value ?? false;
    },
});

let resolveQueryPromiseWrapper: () => void;
const createQueryPromiseWrapper = () =>
    new Promise<void>((resolve) => {
        resolveQueryPromiseWrapper = resolve;
    });
// eslint-disable-next-line import/no-mutable-exports
let queryPromiseWrapper = createQueryPromiseWrapper();
let isFetchingForPendingUpdates = false;

// A successful fetch of missing updates must move the client past the update ID it was fired from.
// When a 200 doesn't, the server can't serve that range right now and refetching won't help
// (production traces showed this loop firing about once per incoming Pusher update). So the first
// such response escalates to a single incremental ReconnectApp, whose response applies even with
// the gap open and normally catches the client up. Further fetches from the same client state back
// off, until the client advances or a minute passes; then the normal flow fetches and escalates again.
let stalledFetch: {clientUpdateID: number; time: number} | undefined;

const resetDeferralLogicVariables = () => {
    clearDeferredOnyxUpdates({shouldUnpauseSequentialQueue: false});
    stalledFetch = undefined;
};

function escalateIfFetchStalled(response: Awaited<ReturnType<typeof getMissingOnyxUpdates>>, lastUpdateIDFromClient: number): boolean {
    // A failed or unanswered fetch proves nothing about the server's ability to serve the range,
    // so leave it to the existing retry paths.
    if (!response || response.jsonCode !== 200) {
        return false;
    }

    if (getPersistedLastUpdateID() > lastUpdateIDFromClient) {
        return false;
    }

    stalledFetch = {clientUpdateID: lastUpdateIDFromClient, time: Date.now()};
    Log.alert('[OnyxUpdateManager] GetMissingOnyxMessages did not advance the client, escalating to an incremental ReconnectApp', {
        lastUpdateIDFromClient,
        responseLastUpdateID: response.lastUpdateID,
        responsePreviousUpdateID: response.previousUpdateID,
    });
    reconnectApp(lastUpdateIDFromClient);
    return true;
}

// A fetch from this client state recently stalled and escalated to a ReconnectApp. Give that reconnect
// its back-off window instead of repeating a fetch the server has shown it cannot serve.
function isFetchAlreadyStalled(lastUpdateIDFromClient: number): boolean {
    if (!stalledFetch || stalledFetch.clientUpdateID !== lastUpdateIDFromClient) {
        return false;
    }
    if (Date.now() - stalledFetch.time >= CONST.NETWORK.STALLED_UPDATES_FETCH_BACKOFF_TIME_MS) {
        stalledFetch = undefined;
        return false;
    }
    setMissingOnyxUpdatesQueryPromise(Promise.resolve());
    return true;
}

// Watchdog recovery: close the gap with an out-of-queue incremental ReconnectApp before unpausing.
// Registered here because SequentialQueue can't import App (cycle). Shares the stalled-fetch back-off
// so a client thrashing on GetMissingOnyxMessages isn't handed another reconnect.
registerPauseWatchdogEscalation(() => {
    const lastUpdateIDFromClient = getEffectiveLastUpdateID();

    // Only the leader closes gaps over the network (see handleMissingOnyxUpdates); escalating on a follower
    // would fire a duplicate out-of-queue ReconnectApp.
    if (!isClientTheLeader()) {
        Log.info('[OnyxUpdateManager] Pause watchdog escalation skipped — not the leader client', false, {lastUpdateIDFromClient});
        return Promise.resolve();
    }

    // Without a client update ID there is no incremental range to ask for, so the reconnect would return the full app
    // payload and apply it outside the queue with WRITEs still pending. handleMissingOnyxUpdates owns this state (its
    // `!lastUpdateIDFromClient` flow, guarded against concurrent reconnects) — just unpause and let it run.
    if (!lastUpdateIDFromClient) {
        Log.info('[OnyxUpdateManager] Pause watchdog escalation skipped — no client update ID to reconnect from', false, {lastUpdateIDFromClient});
        return Promise.resolve();
    }

    if (stalledFetch && Date.now() - stalledFetch.time < CONST.NETWORK.STALLED_UPDATES_FETCH_BACKOFF_TIME_MS) {
        Log.info('[OnyxUpdateManager] Pause watchdog escalation skipped — within the stalled-fetch back-off window', false, {lastUpdateIDFromClient});
        return Promise.resolve();
    }

    stalledFetch = {clientUpdateID: lastUpdateIDFromClient, time: Date.now()};
    Log.info('[OnyxUpdateManager] Pause watchdog escalation — firing an incremental ReconnectApp outside the queue to close the update gap before unpausing', false, {
        lastUpdateIDFromClient,
    });
    return reconnectAppWithSideEffects(lastUpdateIDFromClient);
});

// Fetches the missing updates and afterwards validates and applies the deferred updates, which recurses
// while the deferred updates still have gaps. When the fetch settles without progress, escalateIfFetchStalled
// takes over and the deferred updates are skipped: they sit behind the unclosed gap and could never apply.
// A catch-up queued behind staged WRITE updates holds them back without escalating, until it flushes.
function fetchMissingUpdates(lastUpdateIDFromClient: number, updateIDTo: number | string | undefined, clientLastUpdateID?: number) {
    setMissingOnyxUpdatesQueryPromise(
        getMissingOnyxUpdates(lastUpdateIDFromClient, updateIDTo).then((response) => {
            if (isFetchQueuedBehindStagedWrites(response, lastUpdateIDFromClient)) {
                Log.info('[OnyxUpdateManager] GetMissingOnyxMessages response is queued behind staged WRITE updates, holding back deferred updates until it flushes', false, {
                    lastUpdateIDFromClient,
                    responseLastUpdateID: response?.lastUpdateID,
                });
                replayDeferredUpdatesAfterFlush(getDeferredOnyxUpdates());
                return;
            }
            if (escalateIfFetchStalled(response, lastUpdateIDFromClient)) {
                return settleDroppedRequests(getDeferredOnyxUpdates());
            }
            return validateAndReplayHeldUpdates(clientLastUpdateID);
        }),
    );
}

// A gap fetch inside validation can also get queued behind staged WRITE updates; replay what it held back after the flush.
function validateAndReplayHeldUpdates(clientLastUpdateID?: number) {
    return validateAndApplyDeferredUpdates(clientLastUpdateID).then((heldUpdates) => {
        if (!heldUpdates) {
            return;
        }
        replayDeferredUpdatesAfterFlush(heldUpdates);
    });
}

// The flush only runs once this manager finishes and unpauses the SequentialQueue, so this must not be awaited.
function replayDeferredUpdatesAfterFlush(updates: AnyDeferredUpdatesDictionary) {
    const accountID = getCurrentAccountID();
    getCurrentFlushPromise()
        // flushQueue already logs the failure. Replay anyway: validation then fetches the range again from the persisted ID.
        .catch(() => {})
        .then(() => replayDeferredUpdatesWhenIdle(updates, accountID));
}

function replayDeferredUpdatesWhenIdle(updates: AnyDeferredUpdatesDictionary, accountID: number | undefined) {
    // Signed out or switched accounts in the meantime, so the held updates belong to the previous session. The
    // watermark can't tell: the flush advances it back from the queued catch-up even after a sign-out.
    if (getCurrentAccountID() !== accountID || Object.keys(updates).length === 0) {
        return;
    }

    // A running cycle has already picked the updates it applies and clears the rest when it finishes, so wait it out.
    const runningCycle = getMissingOnyxUpdatesQueryPromise();
    if (runningCycle) {
        runningCycle.catch(() => {}).then(() => replayDeferredUpdatesWhenIdle(updates, accountID));
        return;
    }

    enqueueDeferredOnyxUpdates(updates);
    setMissingOnyxUpdatesQueryPromise(validateAndReplayHeldUpdates());
    getMissingOnyxUpdatesQueryPromise()?.finally(finalizeUpdatesAndResumeQueue);
}

// This function will reset the query variables, unpause the SequentialQueue and log an info to the user.
function finalizeUpdatesAndResumeQueue() {
    console.debug('[OnyxUpdateManager] Done applying all updates');

    resolveQueryPromiseWrapper();
    queryPromiseWrapper = createQueryPromiseWrapper();

    clearDeferredOnyxUpdates();
    isFetchingForPendingUpdates = false;
}

/**
 * Triggers the fetching process of either pending or missing updates.
 *
 * @param onyxUpdatesFromServer the current update that is supposed to be applied
 * @param clientLastUpdateID an optional override for the lastUpdateIDAppliedToClient
 *
 * @returns a promise that resolves when all Onyx updates are done being processed
 */
function handleMissingOnyxUpdates<TKey extends OnyxKey>(onyxUpdatesFromServer: OnyxEntry<OnyxUpdatesFromServer<TKey>>, clientLastUpdateID?: number): Promise<void> {
    // If isLoadingApp is positive it means that OpenApp command hasn't finished yet, and in that case
    // we don't have base state of the app (reports, policies, etc.) setup. If we apply this update,
    // we'll only have them overwritten by the openApp response. So let's skip it and return.
    if (isLoadingApp) {
        // If one of these onyx updates is for the authToken, update it now because our current authToken is probably invalid.
        updateAuthTokenIfNecessary(onyxUpdatesFromServer);

        // OpenApp's response replaces the dropped server data, but not the finallyData that tells a caller its request settled.
        if (isClientTheLeader() && isValidOnyxUpdateFromServer(onyxUpdatesFromServer)) {
            settleDroppedRequests({[Number(onyxUpdatesFromServer.lastUpdateID)]: onyxUpdatesFromServer}).catch((error: unknown) =>
                Log.hmmm('[OnyxUpdateManager] Failed to settle a request dropped while OpenApp loads', {error: error instanceof Error ? error.message : String(error)}),
            );
        }

        // Nothing reads this key again once we return, but it is persisted, so a restart would replay it and
        // could write a now-stale authToken over a newer session. Drop the consumed copy.
        Onyx.set(ONYXKEYS.ONYX_UPDATES_FROM_SERVER, null);

        // When ONYX_UPDATES_FROM_SERVER is set, we pause the queue. Let's unpause
        // it so the app is not stuck forever without processing requests.
        unpauseSequentialQueue();
        console.debug(`[OnyxUpdateManager] Ignoring Onyx updates while OpenApp hasn't finished yet.`);
        return Promise.resolve();
    }
    // This key is shared across clients, thus every client/tab will have a copy and try to execute this method.
    // It is very important to only process the missing onyx updates from leader client otherwise requests we'll execute
    // several duplicated requests that are not controlled by the SequentialQueue.
    if (!isClientTheLeader()) {
        return Promise.resolve();
    }

    // When there is no value or an invalid value, there's nothing to process, so let's return early.
    if (!isValidOnyxUpdateFromServer(onyxUpdatesFromServer)) {
        return Promise.resolve();
    }

    // Check if one of these onyx updates is for the authToken. If it is, let's update our authToken now because our
    // current authToken is probably invalid.
    updateAuthTokenIfNecessary(onyxUpdatesFromServer);

    const shouldFetchPendingUpdates = onyxUpdatesFromServer?.shouldFetchPendingUpdates ?? false;
    const lastUpdateIDFromServer = onyxUpdatesFromServer.lastUpdateID;
    const previousUpdateIDFromServer = onyxUpdatesFromServer.previousUpdateID;
    const lastUpdateIDFromClient = clientLastUpdateID ?? getEffectiveLastUpdateID();

    // Check if the client needs to send a backend request to fetch missing or pending updates and/or queue deferred updates.
    // Returns a boolean indicating whether we should execute the finally block after the promise is done,
    // in which the OnyxUpdateManager finishes its work and the SequentialQueue will is unpaused.
    const checkIfClientNeedsToBeUpdated = (): boolean => {
        // The OnyxUpdateManager can handle different types of re-fetch processes. Either there are pending updates,
        // that we need to fetch manually, or we detected gaps in the previously fetched updates.
        // Each of the flows below sets a promise through `DeferredOnyxUpdates.setMissingOnyxUpdatesQueryPromise`, which we further process.
        if (shouldFetchPendingUpdates) {
            // This flow handles the case where the server didn't send updates because the payload was too big.
            // We need to call the GetMissingOnyxUpdates query to fetch the missing updates up to the pendingLastUpdateID.
            const pendingUpdateID = Number(lastUpdateIDFromServer);

            isFetchingForPendingUpdates = true;

            // If the pendingUpdateID is not newer than the last locally applied update, we don't need to fetch the missing updates.
            if (pendingUpdateID <= lastUpdateIDFromClient) {
                setMissingOnyxUpdatesQueryPromise(Promise.resolve());
                return true;
            }

            if (isFetchAlreadyStalled(lastUpdateIDFromClient)) {
                return true;
            }

            console.debug(`[OnyxUpdateManager] Client is fetching pending updates from the server, from updates ${lastUpdateIDFromClient} to ${Number(pendingUpdateID)}`);
            Log.info('There are pending updates from the server, so fetching incremental updates', true, {
                pendingUpdateID,
                lastUpdateIDFromClient,
            });

            fetchMissingUpdates(lastUpdateIDFromClient, lastUpdateIDFromServer, clientLastUpdateID);

            return true;
        }

        if (!lastUpdateIDFromClient) {
            // This is the first time we're receiving an lastUpdateID, so we need to do a final ReconnectApp query before
            // This flow is setting the promise to a ReconnectApp query.

            // If there is a ReconnectApp query in progress, we should not start another one.
            if (getMissingOnyxUpdatesQueryPromise()) {
                return false;
            }

            Log.info('Client has not gotten reliable updates before so reconnecting the app to start the process');

            // A full reconnectApp does not apply the triggering update here; it comes back in the reconnect response.
            // We still drain the deferred queue afterwards so an update enqueued while the reconnect is in flight is applied
            // in order instead of being cleared by finalizeUpdatesAndResumeQueue.
            setMissingOnyxUpdatesQueryPromise(finalReconnectAppAfterActivatingReliableUpdates().then(() => validateAndReplayHeldUpdates(clientLastUpdateID)));

            return true;
        }

        // This client already has the reliable updates mode enabled, but it's missing some updates and it needs to fetch those.
        // Therefore, we are calling the GetMissingOnyxUpdates query, to fetch the missing updates.

        // Checked before enqueueing: a skipped cycle finalizes right away, which would wipe the just-deferred update anyway.
        if (isFetchAlreadyStalled(lastUpdateIDFromClient)) {
            // Not awaited: a cycle held open for this write would clear an update that arrives before it lands.
            settleDroppedRequests({[Number(lastUpdateIDFromServer)]: onyxUpdatesFromServer}).catch((error: unknown) =>
                Log.hmmm('[OnyxUpdateManager] Failed to settle a request dropped during the stalled-fetch back-off', {error: error instanceof Error ? error.message : String(error)}),
            );
            return true;
        }

        const areDeferredUpdatesQueued = !isEmptyDeferredOnyxUpdates();

        // Add the new update to the deferred updates
        enqueueDeferredOnyxUpdates(onyxUpdatesFromServer, {shouldPauseSequentialQueue: false});

        // If a fetch is already in progress, we don't need to start another one.
        if (areDeferredUpdatesQueued || isFetchingForPendingUpdates || getMissingOnyxUpdatesQueryPromise()) {
            return false;
        }

        const ongoingCatchUp = getOngoingRequest();
        if (isReconnectFamilyRequest(ongoingCatchUp) && reconnectCoverageFrom(ongoingCatchUp) <= lastUpdateIDFromClient) {
            Log.info('Gap detected in update IDs from the server, but an in-flight reconnect already covers it, so waiting for its response', false, {
                lastUpdateIDFromClient,
                previousUpdateIDFromServer,
                ongoingCommand: ongoingCatchUp.command,
                reconnectCoverageFrom: reconnectCoverageFrom(ongoingCatchUp),
            });

            setMissingOnyxUpdatesQueryPromise(getCurrentRequest().then(() => validateAndReplayHeldUpdates(clientLastUpdateID)));

            return true;
        }

        console.debug(`[OnyxUpdateManager] Client is fetching missing updates from the server, from updates ${lastUpdateIDFromClient} to ${Number(previousUpdateIDFromServer)}`);
        Log.info('Gap detected in update IDs from the server so fetching incremental updates', false, {
            lastUpdateIDFromClient,
            lastUpdateIDFromServer,
            previousUpdateIDFromServer,
        });

        fetchMissingUpdates(lastUpdateIDFromClient, previousUpdateIDFromServer, clientLastUpdateID);

        return true;
    };
    const shouldFinalizeAndResume = checkIfClientNeedsToBeUpdated();
    const missingOnyxUpdatesQueryPromise = getMissingOnyxUpdatesQueryPromise();

    if (shouldFinalizeAndResume && missingOnyxUpdatesQueryPromise) {
        return missingOnyxUpdatesQueryPromise.finally(finalizeUpdatesAndResumeQueue);
    }

    return Promise.resolve();
}

function updateAuthTokenIfNecessary<TKey extends OnyxKey>(onyxUpdatesFromServer: OnyxEntry<OnyxUpdatesFromServer<TKey>>): void {
    // Consolidate all of the given Onyx updates
    const onyxUpdates: Array<OnyxServerUpdate<TKey> | OnyxUpdate<TKey>> = [];
    if (onyxUpdatesFromServer?.updates) {
        for (const updateEvent of onyxUpdatesFromServer.updates) {
            onyxUpdates.push(...updateEvent.data);
        }
    }
    onyxUpdates.push(...(onyxUpdatesFromServer?.response?.onyxData ?? []));

    // Find any session updates
    const sessionUpdates = onyxUpdates?.filter((onyxUpdate) => onyxUpdate.key === ONYXKEYS.SESSION);

    // If any of the updates changes the authToken, let's update it now
    if (sessionUpdates) {
        for (const sessionUpdate of sessionUpdates) {
            const session: unknown = sessionUpdate.value;
            const newAuthToken = isRecord(session) && typeof session.authToken === 'string' ? session.authToken : '';
            if (!newAuthToken) {
                continue;
            }

            Log.info('[OnyxUpdateManager] Found an authToken update while handling an Onyx update gap. Updating the authToken.');
            updateSessionAuthTokens(newAuthToken);
            setAuthToken(newAuthToken);
        }
    }
}

export default () => {
    console.debug('[OnyxUpdateManager] Listening for updates from the server');
    // `Onyx updates` are not dependent on any changes on the UI,
    // so it is okay to use `connectWithoutView` here.
    Onyx.connectWithoutView({
        key: ONYXKEYS.ONYX_UPDATES_FROM_SERVER,
        callback: (value) => {
            handleMissingOnyxUpdates(value);
        },
    });
};

export {handleMissingOnyxUpdates, queryPromiseWrapper as queryPromise, resetDeferralLogicVariables};
