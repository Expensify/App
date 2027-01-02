import * as API from '@libs/API';
import type {GetMissingOnyxMessagesParams, HandleRestrictedEventParams, OpenAppParams, ReconnectAppParams, UpdatePreferredLocaleParams} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import clearWorkboxRecoveryCaches from '@libs/clearWorkboxRecoveryCaches';
import {getLastFullReconnectTimeToRecord} from '@libs/FullReconnectUtils';
import Log from '@libs/Log';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {getPendingOpenAppStorage} from '@libs/Network/SequentialQueue';
import {getIsOffline, subscribe as subscribeToNetworkState} from '@libs/NetworkState';
import {rand64} from '@libs/NumberUtils';
import {isPublicRoom, isValidReport} from '@libs/ReportUtils';
import {sanitizeUrlForLogging} from '@libs/sanitizeLogParams';
import {clearSoundAssetsCache} from '@libs/Sound';
import {cancelAllSpans, endSpan, getSpan, startSpan} from '@libs/telemetry/activeSpans';
import flushTelemetry from '@libs/telemetry/flushTelemetry';
import {logReceiptQueueSnapshot} from '@libs/telemetry/ReceiptObservability';

import CONST from '@src/CONST';
import getPathFromState from '@src/libs/Navigation/helpers/getPathFromState';
import type {OnyxKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type Locale from '@src/types/onyx/Locale';
import type {OnyxData} from '@src/types/onyx/Request';

import type {AppStateStatus} from 'react-native';
import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

// Issue - https://github.com/Expensify/App/issues/26719
import {findFocusedRoute} from '@react-navigation/native';
import {AppState} from 'react-native';
import Onyx from 'react-native-onyx';

import clearOnyxAndSeedFullReconnect from './clearOnyxAndSeedFullReconnect';
import {setShouldForceOffline} from './Network';
import {getAll, getAllIncludingOngoing, rollbackOngoingRequest, save} from './PersistedRequests';
import {isWaitingForRequiredOpenApp} from './Welcome/AppDataSync';

type PolicyParamsForOpenOrReconnect = {
    policyIDList: string[];
};

// `currentSessionData` is only used in actions, not during render. So `Onyx.connectWithoutView` is appropriate.
// If React components need this value in the future, use `useOnyx` instead.
let currentSessionData: {accountID?: number; email: string; authToken?: string} = {
    accountID: undefined,
    email: '',
    authToken: undefined,
};

// Counts account changes, so a reconnect that waited can tell that the account changed, even if the user is back on the same one.
let sessionGeneration = 0;
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (val) => {
        if (currentSessionData.accountID !== val?.accountID) {
            sessionGeneration++;
        }
        currentSessionData = {
            accountID: val?.accountID,
            email: val?.email ?? '',
            authToken: val?.authToken,
        };
    },
});

// `isSidebarLoaded` is only used inside the event handler, not during render.
// `useOnyx` would trigger extra rerenders without affecting the View, so `Onyx.connectWithoutView` is used instead
let isSidebarLoaded: boolean | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.RAM_ONLY_IS_SIDEBAR_LOADED,
    callback: (val) => (isSidebarLoaded = val),
});

// `isUsingImportedState` is used in `openApp`, `reconnectApp`, and `clearOnyxAndResetApp` to prevent API calls when using imported state.
// It is not used during render, so `Onyx.connectWithoutView` is appropriate.
// If React components need this value in the future, use `useOnyx` instead.
let isUsingImportedState: boolean | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.IS_USING_IMPORTED_STATE,
    callback: (value) => {
        isUsingImportedState = value ?? false;
    },
});

// hasLoadedAppPromise is used in the "reconnectApp" function and is not directly associated with the View,
// so retrieving it using Onyx.connectWithoutView is correct.
let resolveHasLoadedAppPromise: () => void;
const hasLoadedAppPromise = new Promise<void>((resolve) => {
    resolveHasLoadedAppPromise = resolve;
});

// hasLoadedApp is used in the "reconnectApp" function and is not directly associated with the View,
// so retrieving it using Onyx.connectWithoutView is correct.
// If this variable is ever needed for use in React components, it should be retrieved using useOnyx.
let hasLoadedApp: boolean | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.HAS_LOADED_APP,
    callback: (value) => {
        hasLoadedApp = value;
        resolveHasLoadedAppPromise?.();
    },
});

// allReports and allPolicies are used in the "ForOpenOrReconnect" functions and are not directly associated with the View,
// so retrieving them using Onyx.connectWithoutView is correct.
let allReports: OnyxCollection<OnyxTypes.Report>;
let allPolicies: OnyxCollection<OnyxTypes.Policy>;
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value) => {
        allReports = value;
    },
});
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.POLICY,
    callback: (value) => {
        allPolicies = value;
    },
});

let preservedUserSession: OnyxTypes.Session | undefined;

// We called `connectWithoutView` here because it is not connected to any UI
Onyx.connectWithoutView({
    key: ONYXKEYS.PRESERVED_USER_SESSION,
    callback: (value) => {
        preservedUserSession = value;
    },
});

let preservedAccount: OnyxTypes.Account | undefined;

// We called `connectWithoutView` here because it is not connected to any UI
Onyx.connectWithoutView({
    key: ONYXKEYS.PRESERVED_ACCOUNT,
    callback: (value) => {
        preservedAccount = value;
    },
});

const KEYS_TO_PRESERVE: OnyxKey[] = [
    ONYXKEYS.ACCOUNT,
    ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM,
    ONYXKEYS.IS_LOADING_APP,
    ONYXKEYS.RAM_ONLY_IS_SIDEBAR_LOADED,
    ONYXKEYS.RAM_ONLY_MODAL,
    ONYXKEYS.NETWORK,
    ONYXKEYS.SESSION,
    ONYXKEYS.NVP_TRY_FOCUS_MODE,
    ONYXKEYS.PREFERRED_THEME,
    ONYXKEYS.SIGN_IN_HIGH_CONTRAST_INTENT,
    ONYXKEYS.NVP_PREFERRED_LOCALE,
    ONYXKEYS.CREDENTIALS,
    ONYXKEYS.PRESERVED_USER_SESSION,
    ONYXKEYS.PRESERVED_ACCOUNT,
    ONYXKEYS.HYBRID_APP,
    ONYXKEYS.ACTIVE_SERVER,
    ONYXKEYS.IS_DEBUG_MODE_ENABLED,
    ONYXKEYS.BETA_OVERRIDES,
    ONYXKEYS.COLLECTION.PASSKEY_CREDENTIALS,
    ONYXKEYS.COLLECTION.DEVICE_BIOMETRICS,
    ONYXKEYS.STASHED_SESSION,
    ONYXKEYS.STASHED_CREDENTIALS,
    ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW,
    // Signing out must not erase the record of when we prompted for an app review. nvp_appReview is
    // server-owned and its lastPrompt is only saved once the server accepts an answer, so if this record
    // went away before then, the next sign-in would re-show the prompt the user already answered.
    // The record carries the accountID it belongs to, so a different user signing in here ignores it.
    ONYXKEYS.APP_REVIEW_LAST_PROMPT,
    // Clear cache and restart doesn't end the session, so a new user must not see the trial reminder after it
    ONYXKEYS.RAM_ONLY_TRIAL_REMINDER_FIRST_SESSION_ACCOUNT_IDS,
    // Preserve IS_USING_IMPORTED_STATE so that when the app restarts (especially in HybridApp mode),
    // we know if we're in imported state mode and should skip API calls that would cause infinite loading
    ONYXKEYS.IS_USING_IMPORTED_STATE,
];

/*
 * This listener allows you to reset the state stored in Onyx by changing the value under the ONYXKEYS.RESET_REQUIRED key.
 * It is only used in emergencies when the entire state requires clearing.
 *
 * It has no direct impact on the View, making the use of Onyx.connectWithoutView justified in this case.
 */
Onyx.connectWithoutView({
    key: ONYXKEYS.RESET_REQUIRED,
    callback: (isResetRequired) => {
        if (!isResetRequired) {
            return;
        }

        clearOnyxAndResetApp().finally(() => {
            // Set this to false to reset the flag for this client
            Onyx.set(ONYXKEYS.RESET_REQUIRED, false);
        });
    },
});

function getNonOptimisticPolicyIDs(policies: OnyxCollection<OnyxTypes.Policy>): string[] {
    const result: string[] = [];
    for (const policy of Object.values(policies ?? {})) {
        if (!policy || policy.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD || !policy.id) {
            continue;
        }
        result.push(policy.id);
    }
    return result;
}

function setLocale(locale: Locale, currentPreferredLocale: Locale | undefined) {
    if (locale === currentPreferredLocale) {
        return;
    }

    // If user is not signed in, change just locally.
    if (!currentSessionData.accountID) {
        Onyx.merge(ONYXKEYS.NVP_PREFERRED_LOCALE, locale);
        return;
    }

    // Optimistically change preferred locale
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PREFERRED_LOCALE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PREFERRED_LOCALE,
            value: locale,
        },
    ];

    const parameters: UpdatePreferredLocaleParams = {
        value: locale,
    };

    API.write(WRITE_COMMANDS.UPDATE_PREFERRED_LOCALE, parameters, {optimisticData});
}

function setSidebarLoaded() {
    if (isSidebarLoaded) {
        return;
    }

    Onyx.set(ONYXKEYS.RAM_ONLY_IS_SIDEBAR_LOADED, true);
}

/**
 * Saves the current navigation path to lastVisitedPath before app goes to background
 */
function saveCurrentPathBeforeBackground() {
    try {
        // Signed out there is only the sign-in page to save, and on Android the SAML browser backgrounds the app.
        if (!navigationRef.isReady() || !currentSessionData.authToken) {
            return;
        }

        const currentState = navigationRef.getRootState();
        if (!currentState) {
            return;
        }

        // Honor the same exclusion list as parseAndLogRoute in NavigationRoot, so screens that
        // shouldn't be restored on relaunch (transient/RAM-dependent routes) aren't persisted here either.
        const focusedRoute = findFocusedRoute(currentState);
        if (focusedRoute && CONST.EXCLUDE_FROM_LAST_VISITED_PATH.includes(focusedRoute.name)) {
            return;
        }

        const currentPath = getPathFromState(currentState);

        if (currentPath) {
            Log.info('Saving current path before background', false, {currentPath: sanitizeUrlForLogging(currentPath)});
            updateLastVisitedPath(currentPath);
        }
    } catch (error) {
        Log.warn('Failed to save current path before background', {error});
    }
}

let appState: AppStateStatus;
AppState.addEventListener('change', (nextAppState) => {
    // On app startup appState can be undefined
    // or 'background' (app launched via push notification), causing the `appState === 'active'` check to fail
    // and leaving spans running for a long time.
    if (nextAppState.match(/inactive|background/)) {
        Log.info('Cancelling telemetry spans as app is going inactive/background', false, {previousState: appState, nextState: nextAppState});
        cancelAllSpans();
    }
    if (nextAppState.match(/inactive|background/) && appState === 'active') {
        Log.info('App going to background', false, {previousState: appState, nextState: nextAppState});
        Log.info('Flushing logs as app is going inactive', true, {}, true);
        logReceiptQueueSnapshot('background');
        saveCurrentPathBeforeBackground();
    }

    if (nextAppState === 'active' && appState?.match(/inactive|background/)) {
        Log.info('App coming to foreground', false, {previousState: appState, nextState: nextAppState});
        Log.info('Cancelling telemetry spans as app is coming to foreground', false, {previousState: appState, nextState: nextAppState});
        logReceiptQueueSnapshot('foreground');
        cancelAllSpans();
    }

    // Runs last so the spans canceled and the logs written above are part of the flush.
    if (nextAppState.match(/inactive|background/)) {
        flushTelemetry();
    }
    appState = nextAppState;
});

/**
 * Gets the policy params that are passed to the server in the OpenApp and ReconnectApp API commands. This includes a full list of policy IDs the client knows about as well as when they were last modified.
 */
function getPolicyParamsForOpenOrReconnect(): PolicyParamsForOpenOrReconnect {
    return {policyIDList: getNonOptimisticPolicyIDs(allPolicies)};
}

type OnyxDataForOpenOrReconnectKeys =
    | typeof ONYXKEYS.COLLECTION.REPORT
    | typeof ONYXKEYS.IS_LOADING_REPORT_DATA
    | typeof ONYXKEYS.HAS_LOADED_APP
    | typeof ONYXKEYS.IS_LOADING_APP
    | typeof ONYXKEYS.APP_DATA_REFRESH_ID
    | typeof ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA;

/**
 * Returns the Onyx data that is used for both the OpenApp and ReconnectApp API commands.
 */
function getOnyxDataForOpenOrReconnect(
    isOpenApp = false,
    isFullReconnect = false,
    shouldKeepPublicRooms = false,
    allReportsWithDraftComments?: Record<string, string | undefined>,
    shouldClearAppLoading = false,
    appDataRefreshID = rand64(),
    shouldShowAppLoading = isOpenApp,
): OnyxData<OnyxDataForOpenOrReconnectKeys> {
    let commandName: string;
    if (isOpenApp) {
        commandName = 'OpenApp';
    } else if (isFullReconnect) {
        commandName = 'ReconnectApp (full)';
    } else {
        commandName = 'ReconnectApp (partial)';
    }
    Log.info(`[App] isLoadingReportData set to true`, false, {command: commandName});

    const result: OnyxData<OnyxDataForOpenOrReconnectKeys> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.IS_LOADING_REPORT_DATA,
                value: true,
            },
        ],
        successData: [],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.IS_LOADING_REPORT_DATA,
                value: false,
            },
        ],
        queueFlushedData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.HAS_LOADED_APP,
                value: true,
            },
        ],
    };

    if (shouldShowAppLoading) {
        result.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_APP,
            value: true,
        });
    }

    // Clear IS_LOADING_APP in finallyData for OpenApp and ReconnectApp, not just OpenApp. The optimistic `true`
    // above persists immediately, while finallyData for write commands is held in memory until the sequential
    // queue flushes (see QueuedOnyxUpdates), so an interrupted session can leave `true` persisted with no OpenApp
    // left to clear it — once HAS_LOADED_APP is set, the app only ever runs ReconnectApp. Having ReconnectApp also
    // clear the flag makes it self-healing. Callers outside that family (GetMissingOnyxMessages) must not clear
    // it: they run as side-effect requests outside the sequential queue, so they could race a legitimate in-flight
    // OpenApp and drop the loading gate before its data lands.
    if (isOpenApp || shouldClearAppLoading) {
        result.finallyData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_APP,
            value: false,
        });
        result.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.APP_DATA_REFRESH_ID,
            value: appDataRefreshID,
        });

        // successData is applied only after a successful response, in the same Onyx update as its data, so the flag tells
        // consumers that the server's changes have landed. An incremental ReconnectApp brings only changed data, without betas.
        // It's merged because Onyx applies the merges of one update in order, while a set would land before the response data.
        result.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA,
            value: true,
        });
    }

    if (shouldKeepPublicRooms) {
        const publicReports = Object.values(allReports ?? {}).filter((report) => isPublicRoom(report) && isValidReport(report));
        if (publicReports) {
            for (const report of publicReports) {
                result.successData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                    value: {
                        ...report,
                    },
                });
            }
        }
    }

    // Find all reports that have a non-null draft comment and map them to their corresponding report objects from allReports
    // This ensures that any report with a draft comment is preserved in Onyx even if it doesn’t contain chat history
    const reportsWithDraftComments = Object.entries(allReportsWithDraftComments ?? {})
        .filter(([, value]) => value !== null)
        .map(([key]) => key.replace(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT, ''))
        .map((reportID) => allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]);

    if (reportsWithDraftComments) {
        for (const report of reportsWithDraftComments) {
            result.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                value: {
                    ...report,
                },
            });
        }
    }

    return result;
}

/**
 * Fetches data needed for app initialization
 * @param shouldKeepPublicRooms - Whether to keep public rooms in Onyx
 * @param allReportsWithDraftComments - All reports with draft comments
 * @param forceRun - Force run even when using imported state (used when exiting imported state mode)
 * @param shouldDedupeWithInFlight - Pass false when the response has to reflect state an in-flight OpenApp could not have seen.
 * @param appDataRefreshID - The refresh ID this request writes when it succeeds
 * @param shouldShowAppLoading - Pass false when the cached data stays usable while OpenApp is in flight.
 */
function openApp(
    shouldKeepPublicRooms = false,
    allReportsWithDraftComments?: Record<string, string | undefined>,
    forceRun = false,
    shouldDedupeWithInFlight = true,
    appDataRefreshID = rand64(),
    shouldShowAppLoading = true,
) {
    // Don't make API calls when using imported state to avoid infinite loading
    // The imported state already contains all the data, so we just need to mark the app as loaded
    // Exception: When forceRun is true (exiting imported state), always make the API call
    if (isUsingImportedState && !forceRun) {
        Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.HAS_LOADED_APP]: true,
            // The imported state stands in for the OpenApp response, so onboarding can be decided from it
            [ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID]: rand64(),
            [ONYXKEYS.APP_DATA_REFRESH_ID]: appDataRefreshID,
            [ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA]: true,
        });
        return Promise.resolve();
    }

    const bootsplashSpan = getSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ROOT);
    if (bootsplashSpan) {
        startSpan(CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN, {
            name: CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN,
            op: CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN,
            parentSpan: bootsplashSpan,
        });
    }

    const params: OpenAppParams = {...getPolicyParamsForOpenOrReconnect(), enablePriorityModeFilter: true};

    // Preservation adds successData an in-flight OpenApp knows nothing about, so this call cannot be dropped.
    const hasPreservationData = shouldKeepPublicRooms || !!allReportsWithDraftComments;
    const onyxData: OnyxData<OnyxDataForOpenOrReconnectKeys | typeof ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID> = getOnyxDataForOpenOrReconnect(
        true,
        undefined,
        shouldKeepPublicRooms,
        allReportsWithDraftComments,
        false,
        appDataRefreshID,
        shouldShowAppLoading,
    );
    // Onboarding waits for this when OpenApp tells it whether the user was invited. A rejected OpenApp must not count, so it's in successData.
    // It's merged because Onyx applies the merges of one update in order, while a set would land before merged response data, and another
    // tab could decide onboarding without it.
    onyxData.successData?.push({onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID, value: rand64()});
    onyxData.shouldOfferRetryOnFailure = isWaitingForRequiredOpenApp();
    const openAppPromise = API.writeWithNoDuplicatesOpenAppConflictAction(params, onyxData, shouldDedupeWithInFlight && !hasPreservationData).finally(() => {
        if (!bootsplashSpan) {
            return;
        }
        endSpan(CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN);
    });
    loadPersonalDetails();

    return openAppPromise;
}

/**
 * Loads the data of the account that is signed in now, and returns the refresh ID that only this request writes, and only
 * when it succeeds. A ReconnectApp that succeeds meanwhile writes its own ID, so comparing APP_DATA_REFRESH_ID with this
 * one tells whether this particular load landed. It doesn't join an in-flight OpenApp, which may belong to another account.
 */
function openAppWithRefreshID() {
    const appDataRefreshID = rand64();
    return {appDataRefreshID, request: openApp(false, undefined, false, false, appDataRefreshID)};
}

/**
 * Sends the OpenApp that onboarding waits for. It replaces a ReconnectApp, so it must not cover a loaded app's cached data with loading states either.
 */
function sendRequiredOpenApp(shouldKeepPublicRooms = false) {
    openApp(shouldKeepPublicRooms, undefined, false, true, undefined, !hasLoadedApp);
}

let unsubscribeFromNetworkState: (() => void) | undefined;

/**
 * Sends the OpenApp that onboarding waits for, now or as soon as the app is online. It isn't queued while offline, because pages that
 * watch the queue would show loading spinners over usable cached data until the network is back.
 */
function openAppOnceOnline() {
    unsubscribeFromNetworkState?.();
    unsubscribeFromNetworkState = undefined;

    if (!getIsOffline()) {
        sendRequiredOpenApp();
        return;
    }

    // reconnectApp isn't enough here, because the app can come back online without a reachability event that calls it.
    unsubscribeFromNetworkState = subscribeToNetworkState(() => {
        if (getIsOffline()) {
            return;
        }
        unsubscribeFromNetworkState?.();
        unsubscribeFromNetworkState = undefined;

        // A sign-out or another tab's OpenApp can end the wait while the app is offline.
        if (isWaitingForRequiredOpenApp()) {
            sendRequiredOpenApp(isSidebarLoaded);
        }
    });
}

function loadPersonalDetails() {
    // eslint-disable-next-line rulesdir/no-api-side-effects-method -- API.read would wait for OpenApp, so it cannot run in parallel
    API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.LOAD_PERSONAL_DETAILS, null);
}

/**
 * Fetches data when the app reconnects to the network
 * @param [updateIDFrom] the ID of the Onyx update that we want to start fetching from
 * @param [shouldForceFull] pass true, without updateIDFrom, when all the data is needed again. Otherwise a reconnect that waited for OpenApp to be stored becomes incremental.
 */
function reconnectApp(updateIDFrom: OnyxEntry<number> = 0, shouldForceFull = false) {
    const bootsplashSpan = getSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ROOT);

    if (bootsplashSpan) {
        startSpan(CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN, {
            name: CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN,
            op: CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN,
            parentSpan: bootsplashSpan,
        });
    }

    const reconnectAfterAppLoads = async () => {
        await hasLoadedAppPromise;

        // A loaded app can reconnect right away, so a slow save never holds back its sync.
        const pendingStorage = hasLoadedApp ? undefined : getPendingOpenAppStorage();
        let reconnectUpdateID = updateIDFrom;
        let didStore = true;
        if (pendingStorage) {
            const generation = sessionGeneration;
            const storedOpenApp = await pendingStorage;
            if (generation !== sessionGeneration) {
                Log.info('[App] Skipping the reconnect because the account changed while it waited for OpenApp to be stored');
                if (bootsplashSpan) {
                    endSpan(CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN);
                }
                return;
            }
            didStore = storedOpenApp.didStore;
            if (!shouldForceFull) {
                // Starts at the OpenApp even if the client has a newer ID by now. Right after a sign-in the server answers without
                // previousUpdateID, so updates in between may be missing, or overwritten by the older OpenApp data.
                reconnectUpdateID = storedOpenApp.lastUpdateID;
            }
        }
        if (!hasLoadedApp || !didStore) {
            // If app hasn't loaded yet, call openApp instead (which has its own span)
            if (bootsplashSpan) {
                endSpan(CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN);
            }
            openApp();
            return;
        }

        // Don't make API calls when using imported state to avoid infinite loading
        if (isUsingImportedState) {
            return;
        }

        // Onboarding needs data that only OpenApp returns, so send it again if it failed. While it is still queued it covers this reconnect.
        if (isWaitingForRequiredOpenApp() && !getAllIncludingOngoing().some((request) => request.command === WRITE_COMMANDS.OPEN_APP)) {
            Log.info('[App] Sending OpenApp instead of ReconnectApp because the required OpenApp has not succeeded yet');
            if (bootsplashSpan) {
                endSpan(CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN);
            }
            sendRequiredOpenApp(isSidebarLoaded);
            return;
        }

        console.debug(`[OnyxUpdates] App reconnecting with updateIDFrom: ${reconnectUpdateID}`);
        const params: ReconnectAppParams = getPolicyParamsForOpenOrReconnect();

        // Include the update IDs when reconnecting so that the server can send incremental updates if they are available.
        // Otherwise, a full set of app data will be returned.
        if (reconnectUpdateID) {
            params.updateIDFrom = reconnectUpdateID;
        }

        const isFullReconnect = !reconnectUpdateID;
        const reconnectAppPromise = API.writeWithNoDuplicatesReconnectConflictAction(
            WRITE_COMMANDS.RECONNECT_APP,
            params,
            getOnyxDataForOpenOrReconnect(false, isFullReconnect, isSidebarLoaded, undefined, true),
        ).finally(() => {
            if (!bootsplashSpan) {
                return;
            }
            endSpan(CONST.TELEMETRY.SPAN_NAVIGATION.APP_OPEN);
        });
        if (isFullReconnect) {
            loadPersonalDetails();
        }

        return reconnectAppPromise;
    };
    reconnectAfterAppLoads();
}

/**
 * Fires asynchronous requests to load more data that is required by the App but not returned in OpenApp/ReconnectApp
 */
function loadPostDataForOpenOrReconnect() {
    API.read(READ_COMMANDS.SEARCH_FOR_TODOS, null);
}

/**
 * Starts a full reconnect, recording the reconnect time before sending the request. The server
 * response re-delivers the cutoff. Recording first means the stored time is already at or above the
 * cutoff by the time the response lands, so subscribeToFullReconnect does not fire a second reconnect.
 */
function triggerFullReconnect(cutoff: string) {
    Onyx.merge(ONYXKEYS.LAST_FULL_RECONNECT_TIME, getLastFullReconnectTimeToRecord(cutoff)).then(() => reconnectApp(undefined, true));
}

/**
 * Fetches data when the app will call reconnectApp without params for the last time. This is a separate function
 * because it will follow patterns that are not recommended so we can be sure we're not putting the app in a unusable
 * state because of race conditions between reconnectApp and other pusher updates being applied at the same time.
 */
function finalReconnectAppAfterActivatingReliableUpdates(): Promise<void | OnyxTypes.Response<OnyxDataForOpenOrReconnectKeys>> {
    console.debug(`[OnyxUpdates] Executing last reconnect app with promise`);
    const params: ReconnectAppParams = getPolicyParamsForOpenOrReconnect();

    // It is SUPER BAD FORM to return promises from action methods.
    // DO NOT FOLLOW THIS PATTERN!!!!!
    // It was absolutely necessary in order to not break the app while migrating to the new reliable updates pattern. This method will be removed
    // as soon as we have everyone migrated to the reliableUpdate beta.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, params, getOnyxDataForOpenOrReconnect(false, true));
}

/**
 * Incremental ReconnectApp as a side-effect request (bypasses the paused queue) so the pause watchdog can
 * close the update gap before unpausing. Must not clear IS_LOADING_APP — outside the queue it could race an
 * in-flight OpenApp (see getOnyxDataForOpenOrReconnect). While an OpenApp is being stored, it leaves the reconnect to reconnectApp.
 */
async function reconnectAppWithSideEffects(updateIDFrom = 0): Promise<void | OnyxTypes.Response<OnyxDataForOpenOrReconnectKeys>> {
    // Mirror reconnectApp's guards — an incremental reconnect assumes base app state that isn't there yet.
    // hasLoadedApp is undefined until Onyx hydrates, so reading it before hasLoadedAppPromise settles would treat a
    // loaded app as unloaded and fire a full openApp instead.
    await hasLoadedAppPromise;
    if (!hasLoadedApp && getPendingOpenAppStorage()) {
        // Nothing is stored while the queue is paused, and the watchdog keeps it paused until this returns or runs out of time,
        // so the wait can't happen here. The queue is running again by the time reconnectApp sends its request.
        reconnectApp(updateIDFrom);
        return;
    }
    if (!hasLoadedApp) {
        openApp();
        return Promise.resolve();
    }
    if (isUsingImportedState) {
        return Promise.resolve();
    }

    const params: ReconnectAppParams = getPolicyParamsForOpenOrReconnect();
    if (updateIDFrom) {
        params.updateIDFrom = updateIDFrom;
    }

    // The watchdog must await the gap closing; same justified exception as the sibling functions above.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, params, getOnyxDataForOpenOrReconnect(false, !updateIDFrom));
}

/**
 * Fetches data when the client has discovered it missed some Onyx updates from the server
 * @param [updateIDFrom] the ID of the Onyx update that we want to start fetching from
 * @param [updateIDTo] the ID of the Onyx update that we want to fetch up to
 */
function getMissingOnyxUpdates(updateIDFrom = 0, updateIDTo: number | string = 0): Promise<void | OnyxTypes.Response<OnyxDataForOpenOrReconnectKeys>> {
    console.debug(`[OnyxUpdates] Fetching missing updates updateIDFrom: ${updateIDFrom} and updateIDTo: ${updateIDTo}`);

    const parameters: GetMissingOnyxMessagesParams = {
        updateIDFrom,
        updateIDTo,
    };

    // It is SUPER BAD FORM to return promises from action methods.
    // DO NOT FOLLOW THIS PATTERN!!!!!
    // It was absolutely necessary in order to block OnyxUpdates while fetching the missing updates from the server or else the updates aren't applied in the proper order.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, parameters, getOnyxDataForOpenOrReconnect());
}

function handleRestrictedEvent(eventName: string) {
    const parameters: HandleRestrictedEventParams = {eventName};

    API.write(WRITE_COMMANDS.HANDLE_RESTRICTED_EVENT, parameters);
}

function updateLastVisitedPath(path: string) {
    Onyx.merge(ONYXKEYS.LAST_VISITED_PATH, path);
}

function updateLastRoute(screen: string) {
    Onyx.set(ONYXKEYS.LAST_ROUTE, screen);
}

function setIsUsingImportedState(usingImportedState: boolean) {
    Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, usingImportedState);
}

function setPreservedUserSession(session: OnyxTypes.Session) {
    Onyx.set(ONYXKEYS.PRESERVED_USER_SESSION, session);
}

function setPreservedAccount(account: OnyxTypes.Account) {
    Onyx.set(ONYXKEYS.PRESERVED_ACCOUNT, account);
}

function clearOnyxAndResetApp(shouldNavigateToHomepage?: boolean) {
    // The value of isUsingImportedState will be lost once Onyx is cleared, so we need to store it
    const isStateImported = isUsingImportedState;
    rollbackOngoingRequest();
    const sequentialQueue = getAll();

    Navigation.clearPreloadedRoutes();
    // The helper seeds the loading state and LAST_FULL_RECONNECT_TIME so consumers cannot evaluate transient
    // post-clear state and subscribeToFullReconnect doesn't fire a duplicate ReconnectApp once the
    // openApp() below lands NVP_RECONNECT_APP_IF_FULL_RECONNECT_BEFORE.
    const resetPromise = clearWorkboxRecoveryCaches().then(() =>
        clearOnyxAndSeedFullReconnect(KEYS_TO_PRESERVE)
            .then(() => {
                // Network key is preserved, so when exiting imported state, we should:
                // 1. Stop forcing offline mode so the app can reconnect
                // 2. Clear the IS_USING_IMPORTED_STATE flag
                // 3. Restore the original user session
                if (isStateImported) {
                    setShouldForceOffline(false);
                    Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, false);
                    Log.info('[ImportedState] Exiting imported state mode, restoring original session');
                }

                if (shouldNavigateToHomepage) {
                    Navigation.navigate(ROUTES.HOME);
                }

                if (preservedUserSession) {
                    Onyx.set(ONYXKEYS.SESSION, preservedUserSession);
                    Onyx.set(ONYXKEYS.PRESERVED_USER_SESSION, null);
                }

                if (preservedAccount) {
                    Onyx.set(ONYXKEYS.ACCOUNT, preservedAccount);
                    Onyx.set(ONYXKEYS.PRESERVED_ACCOUNT, null);
                }
            })
            .then(() => {
                // Requests in a sequential queue should be called even if the Onyx state is reset, so we do not lose any pending data.
                // However, the OpenApp request must be called before any other request in a queue to ensure data consistency.
                // To do that, sequential queue is cleared together with other keys, and then it's restored once the OpenApp request is resolved.
                // When exiting imported state, force openApp to run even though the variable might not be updated yet
                openApp(false, undefined, isStateImported).then(() => {
                    if (!sequentialQueue || isStateImported) {
                        return;
                    }

                    for (const request of sequentialQueue) {
                        save(request);
                    }
                });
            }),
    );
    clearSoundAssetsCache();
    return resetPromise;
}

/**
 * Clears a top-level Onyx value key by setting it to null.
 * This is used for ephemeral flags so they do not persist across reloads.
 */
function clearSupportalPermissionDenied() {
    // We intentionally set to null to keep key present but empty
    Onyx.set(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED, null);
}

/**
 * Shows a top-level modal informing that a supportal-auth user attempted an unauthorized command.
 */
function showSupportalPermissionDenied(payload: OnyxTypes.SupportalPermissionDenied) {
    Onyx.set(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED, payload);
}

/**
 * Opens the global reimbursements onboarding for the given bank account, the same way a rejected pay attempt does.
 */
function showEnableGlobalReimbursementsModal(modalData: OnyxTypes.EnableGlobalReimbursementsModal) {
    Onyx.set(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL, modalData);
}

/**
 * Clears the enable global reimbursements modal signal for the current session.
 */
function clearEnableGlobalReimbursementsModal() {
    Onyx.set(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL, null);
}

/** Clears the backend signal that a payment needs a Wise quote, so the quote opens once */
function clearWiseQuoteRequired() {
    Onyx.set(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, null);
}

export {
    setLocale,
    setSidebarLoaded,
    saveCurrentPathBeforeBackground,
    openApp,
    openAppWithRefreshID,
    openAppOnceOnline,
    reconnectApp,
    loadPostDataForOpenOrReconnect,
    triggerFullReconnect,
    handleRestrictedEvent,
    getMissingOnyxUpdates,
    finalReconnectAppAfterActivatingReliableUpdates,
    reconnectAppWithSideEffects,
    updateLastVisitedPath,
    updateLastRoute,
    setIsUsingImportedState,
    clearOnyxAndResetApp,
    clearSupportalPermissionDenied,
    showSupportalPermissionDenied,
    showEnableGlobalReimbursementsModal,
    clearEnableGlobalReimbursementsModal,
    clearWiseQuoteRequired,
    setPreservedUserSession,
    getNonOptimisticPolicyIDs,
    setPreservedAccount,
    KEYS_TO_PRESERVE,
};
