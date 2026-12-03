import type {AnyDeferredUpdatesDictionary} from '@libs/actions/OnyxUpdateManager/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AnyOnyxUpdatesFromServer} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {applyUpdates} from './applyUpdates';

// HTTPS updates dropped before a catch-up reached them. The catch-up brings back their server data, but their
// successData, failureData and finallyData exist only on the client, so they wait here until the watermark covers them.
// This copy is the source of truth while the app runs. The stored one only carries it over an app restart.
let heldUpdates: AnyDeferredUpdatesDictionary = {};
let lastUpdateIDAppliedToClient: OnyxEntry<number>;

function hasRequestData(update: AnyOnyxUpdatesFromServer): boolean {
    const request = update.request;
    return (
        update.type === CONST.ONYX_UPDATE_TYPES.HTTPS &&
        !!request &&
        !!update.response &&
        (!isEmptyObject(request.successData) || !isEmptyObject(request.failureData) || !isEmptyObject(request.finallyData))
    );
}

// The catch-up brings back the server data, so only what the request data needs is kept.
function withoutServerData(update: AnyOnyxUpdatesFromServer): AnyOnyxUpdatesFromServer {
    if (!update.request || !update.response) {
        return update;
    }
    const {onyxData, paginationOnyxData, ...response} = update.response;
    const {optimisticData, ...request} = update.request;
    return {...update, request, response};
}

function applyCoveredUpdates() {
    if (!lastUpdateIDAppliedToClient) {
        return;
    }

    const coveredUpdates: AnyDeferredUpdatesDictionary = {};
    const removedUpdates: Record<number, null> = {};
    for (const [lastUpdateID, update] of Object.entries(heldUpdates)) {
        if (Number(lastUpdateID) <= lastUpdateIDAppliedToClient) {
            coveredUpdates[Number(lastUpdateID)] = update;
            removedUpdates[Number(lastUpdateID)] = null;
            delete heldUpdates[Number(lastUpdateID)];
        }
    }

    if (isEmptyObject(coveredUpdates)) {
        return;
    }
    Onyx.merge(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA, removedUpdates);

    // OnyxUpdates.apply sees these as old, so it applies only their request data on top of the server data.
    applyUpdates(coveredUpdates);
}

function hold(updates: AnyDeferredUpdatesDictionary) {
    const updatesToHold: AnyDeferredUpdatesDictionary = {};
    for (const [lastUpdateID, update] of Object.entries(updates)) {
        if (hasRequestData(update)) {
            updatesToHold[Number(lastUpdateID)] = withoutServerData(update);
        }
    }

    if (isEmptyObject(updatesToHold)) {
        return;
    }
    heldUpdates = {...heldUpdates, ...updatesToHold};
    Onyx.merge(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA, updatesToHold);
    applyCoveredUpdates();
}

function clear() {
    heldUpdates = {};
    Onyx.set(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA, null);
}

// Not tied to any UI. Only the first value, from storage, is read, because every later write goes through this module.
let hasReadStoredHeldUpdates = false;
Onyx.connectWithoutView({
    key: ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA,
    callback: (storedHeldUpdates) => {
        if (hasReadStoredHeldUpdates) {
            return;
        }
        hasReadStoredHeldUpdates = true;
        heldUpdates = {...storedHeldUpdates, ...heldUpdates};
        applyCoveredUpdates();
    },
});

// Not tied to any UI. Reacts to the catch-ups that move the watermark.
Onyx.connectWithoutView({
    key: ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT,
    callback: (value) => {
        lastUpdateIDAppliedToClient = value;

        // The watermark is cleared only on sign-out, which also clears the stored copy, and the held data belongs to that session.
        if (!value) {
            heldUpdates = {};
            return;
        }
        applyCoveredUpdates();
    },
});

export {clear, hasRequestData, hold};
