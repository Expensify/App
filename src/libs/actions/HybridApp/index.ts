import Navigation from '@libs/Navigation/Navigation';
import {isRecord} from '@libs/ObjectUtils';
import {suspendFrameDropMonitor} from '@libs/telemetry/frameDrops/frameDropMonitor';
import {isLockedToNewApp, isTryNewDotLoading, shouldBlockOldAppExit} from '@libs/TryNewDotUtils';

import {setIsGPSInProgressModalOpen} from '@userActions/isGPSInProgressModalOpen';

import CONFIG from '@src/CONFIG';
import ONYXKEYS from '@src/ONYXKEYS';
import type {HybridApp, Session, TryNewDot} from '@src/types/onyx';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import HybridAppModule from '@expensify/react-native-hybrid-app';
import Onyx from 'react-native-onyx';

import type HybridAppSettings from './types';

let currentTryNewDot: OnyxEntry<TryNewDot>;
let currentSessionAccountID: Session['accountID'];
let isLoadingApp = true;
let isLoadingTryNewDot = true;
let hasReceivedTryNewDotUpdate = false;

function getSessionAccountID(session: OnyxEntry<Session>): Session['accountID'] {
    return session?.accountID;
}

function updateTryNewDotLoadingState() {
    // Wait for the NVP subscription before trusting an earlier app-loading update.
    isLoadingTryNewDot = isTryNewDotLoading(currentTryNewDot, !hasReceivedTryNewDotUpdate, isLoadingApp);
}

Onyx.connectWithoutView({
    key: ONYXKEYS.NVP_TRY_NEW_DOT,
    callback: (tryNewDot) => {
        hasReceivedTryNewDotUpdate = true;
        currentTryNewDot = tryNewDot;
        updateTryNewDotLoadingState();
    },
});

Onyx.connectWithoutView({
    key: ONYXKEYS.IS_LOADING_APP,
    callback: (loadingApp) => {
        isLoadingApp = loadingApp ?? true;
        updateTryNewDotLoadingState();
    },
});

Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (session) => {
        const nextSessionAccountID = getSessionAccountID(session);
        if (nextSessionAccountID === currentSessionAccountID) {
            return;
        }

        const isInitialSessionLoad = currentSessionAccountID === undefined;
        currentSessionAccountID = nextSessionAccountID;

        if (isInitialSessionLoad) {
            return;
        }

        currentTryNewDot = undefined;
        // Storage is still initialized; OpenApp may finish without another optional NVP update.
        isLoadingTryNewDot = nextSessionAccountID !== undefined || isLoadingApp !== false;
    },
});

/*
 * Parses initial settings passed from OldDot app
 */
function parseHybridAppSettings(hybridAppSettings: string | null): HybridAppSettings | null {
    if (!hybridAppSettings) {
        return null;
    }

    const parsedSettings: unknown = JSON.parse(hybridAppSettings);
    if (!isRecord(parsedSettings)) {
        return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- OldDot hands over these settings as a JSON string; the parsed value is an object, but nothing checks its fields against HybridAppSettings at runtime
    return parsedSettings as HybridAppSettings;
}

function getHybridAppSettings(): Promise<HybridAppSettings | null> {
    return HybridAppModule.getHybridAppSettings().then((hybridAppSettings) => {
        return parseHybridAppSettings(hybridAppSettings);
    });
}

type CloseReactNativeAppParams = {
    shouldSetNVP: boolean;
    isTrackingGPS: boolean;
    shouldIgnoreTryNewDotLoading?: boolean;
};

function closeReactNativeApp({shouldSetNVP, isTrackingGPS, shouldIgnoreTryNewDotLoading = false}: CloseReactNativeAppParams) {
    if (isLockedToNewApp(currentTryNewDot)) {
        return;
    }

    if (isTrackingGPS) {
        setIsGPSInProgressModalOpen(true);
        return;
    }

    if (!shouldIgnoreTryNewDotLoading && shouldBlockOldAppExit(currentTryNewDot, isLoadingTryNewDot, shouldSetNVP)) {
        return;
    }

    Navigation.clearPreloadedRoutes();
    if (CONFIG.IS_HYBRID_APP) {
        Onyx.merge(ONYXKEYS.HYBRID_APP, {closingReactNativeApp: true});
    }

    // OldDot is drawn by the same app, so frame drop measuring stops before its screens appear, and NewDot's runtime is torn down next.
    try {
        suspendFrameDropMonitor();
    } catch {
        // Telemetry must not block the handover to OldDot
    }

    // eslint-disable-next-line no-restricted-properties -- this is the wrapper the rule tells other code to use
    HybridAppModule.closeReactNativeApp({shouldSetNVP});
}

/*
 * Changes value of `readyToShowAuthScreens`
 */
function setReadyToShowAuthScreens(readyToShowAuthScreens: boolean) {
    // This value is only relevant for HybridApp, so we can skip it in other environments.
    if (!CONFIG.IS_HYBRID_APP) {
        return;
    }
    Onyx.merge(ONYXKEYS.HYBRID_APP, {readyToShowAuthScreens});
}

function setUseNewDotSignInPage(useNewDotSignInPage: boolean) {
    // This value is only relevant for HybridApp, so we can skip it in other environments.
    if (!CONFIG.IS_HYBRID_APP) {
        return Promise.resolve();
    }
    return Onyx.merge(ONYXKEYS.HYBRID_APP, {useNewDotSignInPage});
}

const SIGN_IN_FLOW_START: Partial<HybridApp> = {
    readyToShowAuthScreens: false,
    useNewDotSignInPage: true,
};

/*
 * Starts HybridApp sign-in flow from the beginning.
 */
function resetSignInFlow() {
    // This value is only relevant for HybridApp, so we can skip it in other environments.
    if (!CONFIG.IS_HYBRID_APP) {
        return Promise.resolve();
    }

    return Onyx.merge(ONYXKEYS.HYBRID_APP, {...SIGN_IN_FLOW_START});
}

/*
 * The same reset as `resetSignInFlow`, as an update to apply in the batch that clears Onyx.
 */
function getResetSignInFlowUpdate(): OnyxUpdate<typeof ONYXKEYS.HYBRID_APP> {
    return {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.HYBRID_APP, value: {...SIGN_IN_FLOW_START}};
}

function signOutFromOldDot() {
    // OldDot only exists in HybridApp, so there is nothing to sign out in other environments.
    if (!CONFIG.IS_HYBRID_APP) {
        return;
    }

    HybridAppModule.signOutFromOldDot();
}

/*
 * Signs OldDot out and restarts the HybridApp sign-in flow. Call it only after Onyx has been cleared, because a later clear would wipe the reset.
 */
function signOutFromOldDotAndRestartSignIn() {
    const resetPromise = resetSignInFlow();
    signOutFromOldDot();
    return resetPromise;
}

export {getHybridAppSettings, setReadyToShowAuthScreens, getResetSignInFlowUpdate, setUseNewDotSignInPage, closeReactNativeApp, signOutFromOldDot, signOutFromOldDotAndRestartSignIn};
