import Log from '@libs/Log';
import {endOperation, startOperation} from '@libs/telemetry/frameDrops/frameDropTimeline';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import type {OnyxKey, OnyxUpdate, OnyxValue} from 'react-native-onyx';

import {fastMerge} from 'expensify-common';
import Onyx from 'react-native-onyx';

// In this file we manage a queue of Onyx updates while the SequentialQueue is processing. There are functions to get the updates and clear the queue after saving the updates in Onyx.

let queuedOnyxUpdates: AnyOnyxUpdate[] = [];
let currentAccountID: number | undefined;

// Queued WRITE updates only land in Onyx when flushQueue() runs, so we track a promise that settles with that
// flush. OnyxUpdates.apply uses it to hold the lastUpdateID watermark back until the data is actually applied.
let flushPromise: Promise<void> | null = null;
let resolveFlushPromise: (() => void) | undefined;
let rejectFlushPromise: ((error: unknown) => void) | undefined;

// Settles once every flush that left the queue is written to Onyx, whether it succeeded or not. Flushes can finish in a different order than they started.
let ongoingFlushPromise: Promise<void> | null = null;

// How many flushes are still being written. It goes down before a flush's own promise settles, so the last flush to finish can tell that none are left.
let ongoingFlushCount = 0;

// We use `connectWithoutView` because it is not connected to any UI component.
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (session) => {
        currentAccountID = session?.accountID;
    },
});

/**
 * @param updates Onyx updates to queue for later
 */
function queueOnyxUpdates<TKey extends OnyxKey>(updates: Array<OnyxUpdate<TKey>>): Promise<void> {
    queuedOnyxUpdates = queuedOnyxUpdates.concat(updates);

    if (!flushPromise) {
        flushPromise = new Promise<void>((resolve, reject) => {
            resolveFlushPromise = resolve;
            rejectFlushPromise = reject;
        });
        // Not every queued batch has a watermark waiting on it, so keep a no-op handler to avoid unhandled rejections.
        flushPromise.catch(() => {});
    }

    return Promise.resolve();
}

/**
 * Returns a promise that settles when the currently queued updates are flushed to Onyx, or an already-resolved
 * promise when nothing is queued.
 */
function getCurrentFlushPromise(): Promise<void> {
    return flushPromise ?? Promise.resolve();
}

/** Returns a promise that settles once all flushes that are still being written to Onyx are done, or null. Doesn't cover updates that are still queued. */
function getOngoingFlushPromise(): Promise<void> | null {
    return ongoingFlushPromise;
}

function hasQueuedUpdates(key: OnyxKey): boolean {
    return queuedOnyxUpdates.some((update) => update.key === key);
}

/** Whether updates are queued, or left the queue in a flush that is still being written to Onyx */
function hasUnwrittenUpdates(): boolean {
    return queuedOnyxUpdates.length > 0 || ongoingFlushCount > 0;
}

function flushQueue(): Promise<void> {
    let copyUpdates = [...queuedOnyxUpdates];
    const resolveCurrentFlush = resolveFlushPromise;
    const rejectCurrentFlush = rejectFlushPromise;

    // Clear queue immediately to prevent race conditions with new updates during Onyx processing
    queuedOnyxUpdates = [];
    flushPromise = null;
    resolveFlushPromise = undefined;
    rejectFlushPromise = undefined;

    if (!currentAccountID && !CONFIG.IS_TEST_ENV) {
        const preservedKeys = new Set<string>([
            ONYXKEYS.NVP_TRY_NEW_DOT,
            ONYXKEYS.NVP_TRY_FOCUS_MODE,
            ONYXKEYS.PREFERRED_THEME,
            ONYXKEYS.NVP_PREFERRED_LOCALE,
            ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING,
            ONYXKEYS.SESSION,
            ONYXKEYS.IS_LOADING_APP,
            ONYXKEYS.HAS_LOADED_APP,
            ONYXKEYS.CREDENTIALS,
            ONYXKEYS.RAM_ONLY_IS_SIDEBAR_LOADED,
            ONYXKEYS.ACCOUNT,
            ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM,
            ONYXKEYS.MODAL,
            ONYXKEYS.NETWORK,
            ONYXKEYS.PRESERVED_USER_SESSION,
        ]);

        copyUpdates = copyUpdates.filter((update) => typeof update.key === 'string' && preservedKeys.has(update.key));
    }
    // Each request's operation (see Request.ts) ended when its response was queued, and applying the queued updates is separate work that can cause frame drops, so it needs its own operation.
    const frameDropOperationID = copyUpdates.length > 0 ? startOperation(CONST.TELEMETRY.FRAME_DROPS.OPERATION_QUEUED_UPDATES) : undefined;
    // WRITE requests gate their lastUpdateID watermark advance on this flush (see OnyxUpdates.apply), so a
    // failure here keeps the watermark back and the next reconnect can refetch and reapply the missed updates.
    ongoingFlushCount++;
    const currentFlush = Onyx.update(copyUpdates)
        .finally(() => {
            endOperation(frameDropOperationID);
            ongoingFlushCount--;
        })
        .then(() => resolveCurrentFlush?.())
        .catch((error: unknown) => {
            Log.alert('[OnyxUpdateManagerError] Deferred WRITE Onyx update failed to apply, not advancing lastUpdateID so the client can recover on the next reconnect', {
                error: error instanceof Error ? error.message : String(error),
            });
            rejectCurrentFlush?.(error);
            throw error;
        });

    const allFlushes = Promise.allSettled([ongoingFlushPromise, currentFlush]).then(() => {
        if (ongoingFlushPromise !== allFlushes) {
            return;
        }
        ongoingFlushPromise = null;
    });
    ongoingFlushPromise = allFlushes;

    return currentFlush;
}

/** Includes staged SET and MERGE updates for one key without storing a second copy of the queue. */
function getQueuedOnyxValue<TKey extends OnyxKey>(key: TKey, cachedValue: OnyxValue<TKey>): OnyxValue<TKey> {
    let value: unknown = cachedValue;
    for (const update of queuedOnyxUpdates) {
        if (update.key !== key || update.value === undefined) {
            continue;
        }
        if (update.onyxMethod === Onyx.METHOD.SET) {
            value = update.value;
        } else if (update.onyxMethod === Onyx.METHOD.MERGE) {
            value = fastMerge(value, update.value, true);
        }
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- matching the key preserves its value type, but the queue's union type loses that relationship
    return (value ?? undefined) as OnyxValue<TKey>;
}

function isEmpty() {
    return queuedOnyxUpdates.length === 0;
}

function getCurrentAccountID() {
    return currentAccountID;
}

export {queueOnyxUpdates, flushQueue, getCurrentFlushPromise, getCurrentAccountID, getQueuedOnyxValue, hasQueuedUpdates, hasUnwrittenUpdates, isEmpty, getOngoingFlushPromise};
