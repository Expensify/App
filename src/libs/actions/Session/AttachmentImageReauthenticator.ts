import {isEmpty as isQueuedOnyxUpdatesEmpty} from '@libs/actions/QueuedOnyxUpdates';
import {reconnect} from '@libs/actions/Reconnect';
import {WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import {getIsOffline} from '@libs/NetworkState';
import reauthenticate from '@libs/Reauthentication';

import {getAllIncludingOngoing} from '@userActions/PersistedRequests';

import ONYXKEYS from '@src/ONYXKEYS';
import type Session from '@src/types/onyx/Session';

import Onyx from 'react-native-onyx';

let active = false;
let currentActiveSession: Session = {};
let timer: NodeJS.Timeout;
let isWaitingForReconnect = false;
let appDataRefreshID: string | undefined;
// Gives normal flows, like the Reauthentication middleware, time to refresh the session before we ask for it
const TIMING_BEFORE_RECONNECT_MS = 3500; // 3.5s

// We subscribe to sessions changes
// We do not depend on updates on the UI to call the `deactivate` function
// So we can use `connectWithoutView` here.
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        if (!value || isSameSession(value) || !active) {
            return;
        }
        deactivate();
    },
});

// Only used to know when OpenApp or ReconnectApp succeeded, not by the UI, so we can use `connectWithoutView`
Onyx.connectWithoutView({
    key: ONYXKEYS.APP_DATA_REFRESH_ID,
    callback: (refreshID) => {
        // Reset and refresh clears the ID while keeping the session, and only the next successful answer refreshes it
        const hasRefreshed = !!refreshID && refreshID !== appDataRefreshID;
        appDataRefreshID = refreshID;
        if (!hasRefreshed || !isWaitingForReconnect) {
            return;
        }
        isWaitingForReconnect = false;
        // The new session from the same answer can reach the session callback right after this one
        timer = setTimeout(tryReauthenticate, 0);
    },
});

function isSameSession(session: Session): boolean {
    return (
        currentActiveSession.authToken === session.authToken &&
        currentActiveSession.encryptedAuthToken === session.encryptedAuthToken &&
        currentActiveSession.creationDate === session.creationDate
    );
}

function deactivate() {
    active = false;
    isWaitingForReconnect = false;
    currentActiveSession = {};
    clearInterval(timer);
}

function hasQueueDroppedReconnect(): boolean {
    // A ReconnectApp that left the queue can still have its answer waiting for the queue to drain
    return (
        isWaitingForReconnect &&
        isQueuedOnyxUpdatesEmpty() &&
        !getAllIncludingOngoing().some((request) => request.command === WRITE_COMMANDS.RECONNECT_APP || request.command === WRITE_COMMANDS.OPEN_APP)
    );
}

/**
 * The reauthenticator is currently only used by attachment images and only when the current session is expired.
 * It will only reconnect, and then reauthenticate if needed, once between two receptions of different sessions from Onyx
 * @param session the current session
 * @returns
 */
function activate(session: Session) {
    // A ReconnectApp the queue dropped never refreshes the app data, so reopening the receipt tries again
    if (!session || (isSameSession(session) && !hasQueueDroppedReconnect()) || getIsOffline()) {
        return;
    }
    isWaitingForReconnect = false;
    currentActiveSession = session;
    active = true;
    timer = setTimeout(tryReconnect, TIMING_BEFORE_RECONNECT_MS);
}

function tryReconnect() {
    if (getIsOffline()) {
        // The image asks again once the device is back online, so it has to start over then
        deactivate();
        return;
    }
    if (!active) {
        return;
    }

    // The server sends back a new session while it still accepts this one, so SAML users aren't sent to their identity provider
    // A slow answer, or one held while the app is in the background, can still bring the new session, so wait for it
    isWaitingForReconnect = true;
    reconnect();
}

function tryReauthenticate() {
    if (getIsOffline()) {
        deactivate();
        return;
    }
    if (!active) {
        return;
    }
    reauthenticate().catch((error) => {
        Log.hmmm('Could not reauthenticate attachment image or receipt', {error});
    });
}

export default activate;
