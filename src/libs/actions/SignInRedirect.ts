import canPersistRequest from '@libs/canPersistRequest';
import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import {clearExperienceCookie} from '@libs/ExperienceCookie';
import Log from '@libs/Log';
import {clearSessionStorage} from '@libs/Navigation/helpers/lastVisitedTabPathUtils';
import {getIsOffline} from '@libs/NetworkState';
import clearPrefetchOnAppStart from '@libs/Prefetch/clearPrefetchOnAppStart';
import {logReceiptQueueSnapshot} from '@libs/telemetry/ReceiptObservability';

import type {SignOutReason} from '@src/CONST';
import type {OnyxKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {RequestsKeptOnSAMLSignOut} from '@src/types/onyx';

import {isDelegateSessionSelector, isSupportalSessionSelector} from '@selectors/Session';
import Onyx from 'react-native-onyx';

import clearCloudflareSession from './clearCloudflareSession';
import {signOutFromOldDotAndRestartSignIn} from './HybridApp';
import {getAllIncludingOngoing as getAllPersistedRequestsIncludingOngoing} from './PersistedRequests';

let currentShouldForceOffline: boolean | undefined;
let currentIsUsingImportedState: boolean | undefined;
let currentSessionAuthToken: string | undefined;
let currentSessionEmail: string | undefined;
let currentIsAgentSession = false;
let currentSessionAccountID: number | undefined;
let currentCredentialsValidateCode: string | undefined;
let lastAuthTokenWrittenAt = 0;
let lastAuthTokenWrittenEmail: string | undefined;
let authTokenWriteCount = 0;

type SignOutInProgress = {
    clearID: number;
    authTokenWriteCount: number;
    isSAMLReauthentication: boolean;
    hasErrorMessage: boolean;
    promise: Promise<void>;
};

let lastClearID = 0;
let signOutInProgress: SignOutInProgress | undefined;

Onyx.connectWithoutView({
    key: ONYXKEYS.NETWORK,
    callback: (network) => {
        currentShouldForceOffline = network?.shouldForceOffline;
    },
});

Onyx.connectWithoutView({
    key: ONYXKEYS.IS_USING_IMPORTED_STATE,
    callback: (value) => {
        currentIsUsingImportedState = value;
    },
});

Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (session) => {
        if (session?.authToken && session.authToken !== currentSessionAuthToken) {
            lastAuthTokenWrittenAt = Date.now();
            lastAuthTokenWrittenEmail = session.email;
            authTokenWriteCount += 1;
        }
        currentSessionAuthToken = session?.authToken;
        currentSessionEmail = session?.email;
        currentIsAgentSession = isSupportalSessionSelector(session) || isDelegateSessionSelector(session);
        currentSessionAccountID = session?.accountID;
    },
});

Onyx.connectWithoutView({
    key: ONYXKEYS.CREDENTIALS,
    callback: (credentials) => {
        currentCredentialsValidateCode = credentials?.validateCode;
    },
});

// Under certain conditions, there are key-values we'd like to keep in storage even when a user is logged out.
// We pass these into the clear() method in order to avoid having to reset them on a delayed tick and getting
// flashes of unwanted default state.
const KEYS_TO_PRESERVE_ON_SIGN_OUT: OnyxKey[] = [
    ONYXKEYS.NVP_PREFERRED_LOCALE,
    ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING,
    ONYXKEYS.PREFERRED_THEME,
    ONYXKEYS.NVP_SEARCH_SIDEBAR,
    ONYXKEYS.ACTIVE_CLIENTS,
    ONYXKEYS.DEVICE_ID,
    // Canvas limits describe this browser and can be reused when another account signs in.
    ONYXKEYS.MAX_CANVAS_AREA,
    ONYXKEYS.MAX_CANVAS_HEIGHT,
    ONYXKEYS.MAX_CANVAS_WIDTH,
    ONYXKEYS.ACTIVE_SERVER,
    ONYXKEYS.IS_DEBUG_MODE_ENABLED,
    ONYXKEYS.BETA_OVERRIDES,
    ONYXKEYS.COLLECTION.PASSKEY_CREDENTIALS,
    ONYXKEYS.COLLECTION.DEVICE_BIOMETRICS,
    // This device's record of having already answered the app review prompt must outlive sign-out.
    // nvp_appReview is server-owned and its lastPrompt is only saved once the server accepts an answer,
    // so until then this record is the only proof the user responded. Clearing it would let the next
    // sign-in re-show the prompt they just dismissed.
    // The record carries the accountID it belongs to, so a different user signing in here ignores it.
    ONYXKEYS.APP_REVIEW_LAST_PROMPT,
];

function setSignInErrorMessage(errorMessage: string | undefined) {
    if (!errorMessage) {
        return;
    }

    // `Onyx.clear` reinitializes the Onyx instance with initial values so use `Onyx.merge` instead of `Onyx.set`
    Onyx.merge(ONYXKEYS.SESSION, {errors: getMicroSecondOnyxErrorWithMessage(errorMessage)});
}

function clearStorageAndRedirect(signOutReason: SignOutReason, clearID: number, errorMessage?: string, isSAMLReauthentication?: boolean): Promise<void> {
    Log.info('[SignInRedirect] Clearing storage and redirecting to sign in', false, {signOutReason, clearID});
    logReceiptQueueSnapshot('signOut', signOutReason);

    const keysToPreserve: OnyxKey[] = [...KEYS_TO_PRESERVE_ON_SIGN_OUT];
    let requestsKeptOnSAMLSignOut: RequestsKeptOnSAMLSignOut | undefined;

    // After signing out, set ourselves as offline if we were offline before logging out and we are not forcing it.
    // If we are forcing offline, ignore it while signed out, otherwise it would require a refresh because there's no way to toggle the switch to go back online while signed out.
    if (getIsOffline() && !currentShouldForceOffline) {
        keysToPreserve.push(ONYXKEYS.NETWORK);
    }

    // When using imported state, preserve both the flag and the network state (which has shouldForceOffline=true).
    // This prevents the app from getting stuck in infinite loading when HybridApp transitions from OldDot to NewDot.
    if (currentIsUsingImportedState) {
        keysToPreserve.push(ONYXKEYS.IS_USING_IMPORTED_STATE);
        keysToPreserve.push(ONYXKEYS.NETWORK);
    }

    // When the user is in the middle of a 2FA sign-in flow (they've entered their validateCode but not yet completed
    // 2FA), we want to preserve their credentials and account state so that after a page refresh they are still
    // prompted to enter their 2FA code rather than being sent back to the initial sign-in page.
    const isIncompleteSignIn = !currentSessionAuthToken && !!currentCredentialsValidateCode;
    if (isIncompleteSignIn) {
        keysToPreserve.push(ONYXKEYS.CREDENTIALS);
        keysToPreserve.push(ONYXKEYS.ACCOUNT);
    }

    // Mark the account as loading and set the login in credentials to trigger the `SAML_SIGN_IN` transition
    if (isSAMLReauthentication) {
        keysToPreserve.push(ONYXKEYS.CREDENTIALS);
        keysToPreserve.push(ONYXKEYS.ACCOUNT);
        Onyx.merge(ONYXKEYS.CREDENTIALS, {login: currentSessionEmail, autoGeneratedLogin: null, autoGeneratedPassword: null});
        Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: true});

        // A forced re-auth is involuntary, so an in-progress trip and the current page survive it.
        keysToPreserve.push(ONYXKEYS.GPS_DRAFT_DETAILS);
        keysToPreserve.push(ONYXKEYS.LAST_VISITED_PATH);

        // Every tab empties the request queue on sign-out, so unsent requests are set aside under the account that owns them.
        // A tab signed out after another one has no session left, so it only keeps what the first tab set aside.
        keysToPreserve.push(ONYXKEYS.REQUESTS_KEPT_ON_SAML_SIGN_OUT);
        keysToPreserve.push(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT);
        // A request holding a file can't be stored on web, and it would fail the whole write
        const requests = getAllPersistedRequestsIncludingOngoing().filter(canPersistRequest);
        if (currentSessionAccountID) {
            requestsKeptOnSAMLSignOut = {accountID: currentSessionAccountID, requests};
        }
    }

    const clearStartedAt = Date.now();
    const emailAtClearStart = currentSessionEmail;
    clearCloudflareSession();
    return Onyx.clear(keysToPreserve).then(async () => {
        // Set aside only once the session is gone, otherwise this tab sends them again into the queue the clear empties
        if (requestsKeptOnSAMLSignOut) {
            await Onyx.set(ONYXKEYS.REQUESTS_KEPT_ON_SAML_SIGN_OUT, requestsKeptOnSAMLSignOut);
        }

        if (lastAuthTokenWrittenAt > clearStartedAt) {
            Log.hmmm('[SignInRedirect] Sign-out clear finished after a new sign-in started', {
                signOutReason,
                clearID,
                clearDurationMs: Date.now() - clearStartedAt,
                newSessionMs: Date.now() - lastAuthTokenWrittenAt,
                isNewSessionWiped: !currentSessionAuthToken,
                emailAtClearStart,
                newSessionEmail: lastAuthTokenWrittenEmail,
            });
        }

        // Requests may be processed while sign-out is in progress. Clear again after credentials have been removed so none of those requests remain queued for the next startup.
        await clearPrefetchOnAppStart();

        signOutFromOldDotAndRestartSignIn();

        // When logging out from imported state, reset shouldForceOffline to false and clear the imported state flag
        // so the user can log back in
        if (currentIsUsingImportedState) {
            Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            Onyx.merge(ONYXKEYS.IS_USING_IMPORTED_STATE, false);
        }

        setSignInErrorMessage(errorMessage);
    });
}

// Onyx.clear takes seconds, and one still running when the user signs in again wipes the new session, so concurrent
// sign-outs share one clear. A SAML reauthentication preserves different keys, so it doesn't share one with a plain sign-out.
async function clearStorageOnceAndRedirect(signOutReason: SignOutReason, errorMessage?: string, isSAMLReauthentication = false): Promise<void> {
    const runningSignOut = signOutInProgress;
    if (runningSignOut && runningSignOut.isSAMLReauthentication === isSAMLReauthentication && runningSignOut.authTokenWriteCount === authTokenWriteCount) {
        Log.info('[SignInRedirect] Sign-out already in progress, waiting for its clear', false, {signOutReason, clearID: runningSignOut.clearID});
        await runningSignOut.promise;
        // Each message is merged under its own key, so the sign-in page would list every one of them
        if (!runningSignOut.hasErrorMessage) {
            setSignInErrorMessage(errorMessage);
        }
        return;
    }

    lastClearID += 1;
    const signOut: SignOutInProgress = {
        clearID: lastClearID,
        authTokenWriteCount,
        isSAMLReauthentication,
        hasErrorMessage: !!errorMessage,
        promise: clearStorageAndRedirect(signOutReason, lastClearID, errorMessage, isSAMLReauthentication),
    };
    signOutInProgress = signOut;
    try {
        await signOut.promise;
    } finally {
        if (signOutInProgress === signOut) {
            signOutInProgress = undefined;
        }
    }
}

/**
 * Cleanup actions resulting in the user being redirected to the Sign-in page
 * - Clears the Onyx store - removing the authToken redirects the user to the Sign-in page
 *
 * Normally this method would live in Session.js, but that would cause a circular dependency with Network.js.
 *
 * @param signOutReason Which path tore down the session. Telemetry only, it must not drive behavior.
 * @param errorMessage Error message to be displayed on the sign in page
 * @param isSAMLReauthentication Whether the redirection was triggered by reauthentication for SAML required account
 * @param shouldKeepExperienceCookie Whether to keep the experience cookie, as when the outgoing session is stashed to come back after a Supportal session
 * or the sign-out is a step of switching to another account
 */
async function redirectToSignIn(signOutReason: SignOutReason, errorMessage?: string, isSAMLReauthentication?: boolean, shouldKeepExperienceCookie?: boolean): Promise<void> {
    // Onyx.clear empties SESSION before its promise resolves, so the session type is read first.
    // A Supportal or Copilot session runs in the agent's own browser, and starting Supportal stashes the agent's session,
    // so neither clears the agent's experience cookie.
    // Signing out clears the cookie for every account, so a cookie left by one account can't route the next user.
    // Switching to another account keeps it, so a cookie written for that account survives the sign-out.
    const shouldClearExperienceCookie = !currentIsAgentSession && !shouldKeepExperienceCookie;
    await clearStorageOnceAndRedirect(signOutReason, errorMessage, isSAMLReauthentication);
    clearSessionStorage();
    if (shouldClearExperienceCookie) {
        clearExperienceCookie();
    }
}

export default redirectToSignIn;
export {KEYS_TO_PRESERVE_ON_SIGN_OUT};
