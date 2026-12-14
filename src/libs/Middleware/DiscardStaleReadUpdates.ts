/**
 * API.read() waits for pending WRITEs before it sends a READ, but a READ that is already in flight when the user saves can return data from
 * before that WRITE and overwrite its optimistic data. For the READs listed below, this drops only the updates for keys that a WRITE changed
 * while the READ was in flight. The rest of the response still applies, and the READ is sent again once the WRITEs have finished.
 */
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import {waitForIdle as waitForSequentialQueueIdle} from '@libs/Network/SequentialQueue';
import {processWithMiddleware} from '@libs/Request';

import type OnyxRequest from '@src/types/onyx/Request';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type Middleware from './types';

type InFlightRead = {
    keysWrittenSinceSent: Set<string>;
    resendCount: number;
};

type OnyxDataWrittenOnClient = {
    optimisticData?: AnyOnyxUpdate[];
    successData?: AnyOnyxUpdate[];
    finallyData?: AnyOnyxUpdate[];
};

// Add a READ here only when it is known to bring back data from before a WRITE this way.
const readsToCheckForStaleUpdates = new Set<string>([READ_COMMANDS.SEARCH_FOR_TODOS]);

// OpenReport runs on almost every report open and only loads the report, so a READ already in flight when it is made
// still has current data. Counting it would drop that READ's updates and send the READ again for no reason.
const writesThatKeepReadsCurrent = new Set<string>([WRITE_COMMANDS.OPEN_REPORT]);

// A WRITE can be made during every send, for example ReadNewestAction on a busy report, so the READ is not sent again forever.
const MAX_STALE_READ_RESEND_COUNT = 2;

const methodsWithKeysInValue = new Set<string>([Onyx.METHOD.MERGE_COLLECTION, Onyx.METHOD.MULTI_SET]);

const inFlightReads = new Map<WeakKey, InFlightRead>();

function getValueEntries(update: AnyOnyxUpdate): Array<[string, unknown]> | undefined {
    const value: unknown = update.value;
    if (!methodsWithKeysInValue.has(update.onyxMethod) || typeof value !== 'object' || value === null) {
        return undefined;
    }
    return Object.entries(value);
}

/** Starts collecting the keys that WRITEs change while this READ is in flight. Call it right before the READ is sent. */
function trackWritesDuringRead(request: {command: string}, resendCount = 0) {
    if (!readsToCheckForStaleUpdates.has(request.command)) {
        return;
    }
    inFlightReads.set(request, {keysWrittenSinceSent: new Set(), resendCount});
}

/** Records the keys a WRITE changes on the client, so in-flight READs do not overwrite them with older data. */
function recordWriteDuringReads(command: string, {optimisticData, successData, finallyData}: OnyxDataWrittenOnClient) {
    if (inFlightReads.size === 0 || writesThatKeepReadsCurrent.has(command)) {
        return;
    }
    for (const update of [...(optimisticData ?? []), ...(successData ?? []), ...(finallyData ?? [])]) {
        const keys = getValueEntries(update)?.map(([key]) => key) ?? [String(update.key)];
        for (const {keysWrittenSinceSent} of inFlightReads.values()) {
            for (const key of keys) {
                keysWrittenSinceSent.add(key);
            }
        }
    }
}

function removeWrittenKeys<TUpdate extends AnyOnyxUpdate>(update: TUpdate, writtenKeys: Set<string>): TUpdate | undefined {
    const valueEntries = getValueEntries(update);
    if (!valueEntries) {
        return writtenKeys.has(String(update.key)) ? undefined : update;
    }
    const currentEntries = valueEntries.filter(([key]) => !writtenKeys.has(key));
    if (currentEntries.length === valueEntries.length) {
        return update;
    }
    return currentEntries.length > 0 ? {...update, value: Object.fromEntries(currentEntries)} : undefined;
}

async function resendReadAfterWrites<TKey extends OnyxKey>(request: OnyxRequest<TKey>, resendCount: number) {
    await waitForSequentialQueueIdle();
    // A copy keeps the new send apart from the original one, because Request tracks each send by its request object and the original may still be finishing.
    const resentRequest = {...request};
    trackWritesDuringRead(resentRequest, resendCount);
    processWithMiddleware(resentRequest);
}

async function applyOnlyCurrentUpdates<TKey extends OnyxKey>(
    requestResponse: Promise<Response<TKey> | void>,
    request: OnyxRequest<TKey>,
    {keysWrittenSinceSent, resendCount}: InFlightRead,
): Promise<Response<TKey> | void> {
    let response: Response<TKey> | void;
    try {
        response = await requestResponse;
    } finally {
        inFlightReads.delete(request);
    }

    if (!response?.onyxData || keysWrittenSinceSent.size === 0) {
        return response;
    }

    let hasStaleUpdates = false;
    const currentUpdates: typeof response.onyxData = [];
    for (const update of response.onyxData) {
        const currentUpdate = removeWrittenKeys(update, keysWrittenSinceSent);
        hasStaleUpdates ||= currentUpdate !== update;
        if (currentUpdate) {
            currentUpdates.push(currentUpdate);
        }
    }

    if (!hasStaleUpdates) {
        return response;
    }

    // Past the limit the stale updates are still dropped, because applying them would bring back the bug.
    const shouldResend = resendCount < MAX_STALE_READ_RESEND_COUNT;
    Log.info('[DiscardStaleReadUpdates] Dropping READ updates for keys that a newer WRITE changed', false, {command: request.command, resendCount, shouldResend});
    if (shouldResend) {
        resendReadAfterWrites(request, resendCount + 1);
    }
    return {...response, onyxData: currentUpdates};
}

const discardStaleReadUpdates: Middleware = (requestResponse, request) => {
    const inFlightRead = inFlightReads.get(request);
    if (!inFlightRead) {
        return requestResponse;
    }
    return applyOnlyCurrentUpdates(requestResponse, request, inFlightRead);
};

export default discardStaleReadUpdates;
export {recordWriteDuringReads, trackWritesDuringRead};
