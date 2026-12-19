import Log from '@libs/Log';
import {isUpdateOfReports} from '@libs/PreexistingReportIDMapping';
import {endOperation, startOperation} from '@libs/telemetry/frameDrops/frameDropTimeline';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

// In this file we manage a queue of Onyx updates while the SequentialQueue is processing. There are functions to get the updates and clear the queue after saving the updates in Onyx.

const REPORT_COLLECTIONS = [ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_METADATA, ONYXKEYS.COLLECTION.REPORT_ACTIONS];

let queuedOnyxUpdates: AnyOnyxUpdate[] = [];
let queuedRollbackUpdates = new Set<AnyOnyxUpdate>();
let queuedCreatedReportIDs = new Set<string>();
let currentAccountID: number | undefined;

type PreexistingReportsMove = (updates: AnyOnyxUpdate[], rollbackUpdates: ReadonlySet<AnyOnyxUpdate>) => AnyOnyxUpdate[];
let moveToPreexistingReports: PreexistingReportsMove | undefined;

/** Registered at startup, because importing it here would be a dependency cycle. */
function registerPreexistingReportsMove(move: PreexistingReportsMove) {
    moveToPreexistingReports = move;
}

// Queued WRITE updates only land in Onyx when flushQueue() runs, so we track a promise that settles with that
// flush. OnyxUpdates.apply uses it to hold the lastUpdateID watermark back until the data is actually applied.
let flushPromise: Promise<void> | null = null;
let resolveFlushPromise: (() => void) | undefined;
let rejectFlushPromise: ((error: unknown) => void) | undefined;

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

/** Queues the updates of a rejected request, so the flush can tell a report removed by its rollback from one that was deleted. */
function queueRollbackOnyxUpdates<TKey extends OnyxKey>(updates: Array<OnyxUpdate<TKey>>): Promise<void> {
    for (const update of updates) {
        queuedRollbackUpdates.add(update);
    }
    return queueOnyxUpdates(updates);
}

/** Records the reports an accepted request created, which are the ones it would have removed if the server had rejected it. */
function queueCreatedReports(failureData: AnyOnyxUpdate[] | undefined) {
    for (const update of failureData ?? []) {
        const key = String(update.key);
        if (update.value !== null || !key.startsWith(ONYXKEYS.COLLECTION.REPORT)) {
            continue;
        }
        queuedCreatedReportIDs.add(key.slice(ONYXKEYS.COLLECTION.REPORT.length));
    }
}

/** Expenses duplicated together all create the same chat, so a rejected one must not remove the chat that an accepted one created. */
function isRollbackOfCreatedReport(update: AnyOnyxUpdate, rollbackUpdates: ReadonlySet<AnyOnyxUpdate>, createdReportIDs: ReadonlySet<string>): boolean {
    return update.value === null && rollbackUpdates.has(update) && REPORT_COLLECTIONS.some((collectionKey) => isUpdateOfReports(update, collectionKey, createdReportIDs));
}

/**
 * Returns a promise that settles when the currently queued updates are flushed to Onyx, or an already-resolved
 * promise when nothing is queued.
 */
function getCurrentFlushPromise(): Promise<void> {
    return flushPromise ?? Promise.resolve();
}

function flushQueue(): Promise<void> {
    let copyUpdates = [...queuedOnyxUpdates];
    const rollbackUpdates = queuedRollbackUpdates;
    const createdReportIDs = queuedCreatedReportIDs;
    const resolveCurrentFlush = resolveFlushPromise;
    const rejectCurrentFlush = rejectFlushPromise;

    // Clear queue immediately to prevent race conditions with new updates during Onyx processing
    queuedOnyxUpdates = [];
    queuedRollbackUpdates = new Set();
    queuedCreatedReportIDs = new Set();
    flushPromise = null;
    resolveFlushPromise = undefined;
    rejectFlushPromise = undefined;

    if (!currentAccountID && !CONFIG.IS_TEST_ENV) {
        const preservedKeys = new Set<OnyxKey>([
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

        copyUpdates = copyUpdates.filter((update) => preservedKeys.has(update.key as OnyxKey));
    }
    copyUpdates = copyUpdates.filter((update) => !isRollbackOfCreatedReport(update, rollbackUpdates, createdReportIDs));
    copyUpdates = moveToPreexistingReports?.(copyUpdates, rollbackUpdates) ?? copyUpdates;
    // Each request's operation (see Request.ts) ended when its response was queued, and applying the queued updates is separate work that can cause frame drops, so it needs its own operation.
    const frameDropOperationID = copyUpdates.length > 0 ? startOperation(CONST.TELEMETRY.FRAME_DROPS.OPERATION_QUEUED_UPDATES) : undefined;
    // WRITE requests gate their lastUpdateID watermark advance on this flush (see OnyxUpdates.apply), so a
    // failure here keeps the watermark back and the next reconnect can refetch and reapply the missed updates.
    return Onyx.update(copyUpdates)
        .finally(() => endOperation(frameDropOperationID))
        .then(() => resolveCurrentFlush?.())
        .catch((error: unknown) => {
            Log.alert('[OnyxUpdateManagerError] Deferred WRITE Onyx update failed to apply, not advancing lastUpdateID so the client can recover on the next reconnect', {
                error: error instanceof Error ? error.message : String(error),
            });
            rejectCurrentFlush?.(error);
            throw error;
        });
}

function isEmpty() {
    return queuedOnyxUpdates.length === 0;
}

function getCurrentAccountID() {
    return currentAccountID;
}

export {queueOnyxUpdates, queueRollbackOnyxUpdates, queueCreatedReports, flushQueue, getCurrentFlushPromise, getCurrentAccountID, isEmpty, registerPreexistingReportsMove};
