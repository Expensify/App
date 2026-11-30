/**
 * Decides when onboarding can be decided after the app is reopened with cached data.
 * Only OpenApp returns hasNonPersonalPolicy, so an account that could still get onboarding waits for a successful OpenApp.
 */
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * - undecided: AuthScreens hasn't picked its first request yet, so onboarding waits
 * - waitingForOpenApp: AuthScreens sent OpenApp to find out whether the user was invited
 * - ready: the cached data can be trusted, or an OpenApp succeeded
 */
type AppDataState = 'undecided' | 'waitingForOpenApp' | 'ready';

let appDataState: AppDataState = 'undecided';
const listeners = new Set<() => void>();

function setAppDataState(state: AppDataState) {
    if (appDataState === state) {
        return;
    }
    appDataState = state;
    for (const listener of listeners) {
        listener();
    }
}

let hasHydrated = false;

// The navigation guard and actions read this outside React, so `Onyx.connectWithoutView` is appropriate.
// The ID is persisted because only the leader tab sends requests, and the other tabs learn about the result through Onyx.
Onyx.connectWithoutView({
    key: ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID,
    callback: (value) => {
        // The first value is what the last session left on disk. Onyx only calls back again when an OpenApp writes a new ID.
        if (!hasHydrated) {
            hasHydrated = true;
            return;
        }
        if (value) {
            setAppDataState('ready');
        }
    },
});

/** Whether onboarding can be decided from the data the app has now */
function canDecideOnboarding(): boolean {
    return appDataState === 'ready';
}

/** Makes onboarding wait for a successful OpenApp. Call it before sending that OpenApp. */
function requireOpenApp() {
    setAppDataState('waitingForOpenApp');
}

/**
 * Lets onboarding be decided from the cached data. AuthScreens only sends ReconnectApp for accounts that onboarding skips anyway
 * (finished, invited, a workspace member or migrated), so there is nothing to wait for.
 */
function trustCachedAppData() {
    setAppDataState('ready');
}

/** Whether an OpenApp that onboarding depends on has not succeeded yet */
function isWaitingForRequiredOpenApp(): boolean {
    return appDataState === 'waitingForOpenApp';
}

function subscribeToAppData(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function resetAppDataSync() {
    setAppDataState('undecided');
}

export {canDecideOnboarding, requireOpenApp, trustCachedAppData, isWaitingForRequiredOpenApp, subscribeToAppData, resetAppDataSync};
