import type {LocaleContextProps} from '@components/LocaleContextProvider';

import clearCloudflareSession from '@libs/actions/clearCloudflareSession';
import {getFreshMarketingAttribution} from '@libs/actions/MarketingAttribution';
import {clear as clearPersistedRequests, getOngoingRequest} from '@libs/actions/PersistedRequests';
import getAdvertisingConsentParams from '@libs/AdvertisingConsent';
import * as API from '@libs/API';
import type {
    AuthenticatePusherParams,
    BeginAppleSignInParams,
    BeginGoogleSignInParams,
    BeginSignInParams,
    DisableTwoFactorAuthParams,
    LogOutParams,
    ReplaceTwoFactorDeviceParams,
    RequestNewValidateCodeParams,
    RequestUnlinkValidationLinkParams,
    ResendValidateCodeParams,
    ResetSMSDeliveryFailureStatusParams,
    SignInUserWithLinkParams,
    SignUpUserParams,
    UnlinkLoginParams,
    ValidateTwoFactorAuthParams,
} from '@libs/API/parameters';
import type SignInUserParams from '@libs/API/parameters/SignInUserParams';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import type {Server} from '@libs/ApiUtils';
import asyncOpenURL from '@libs/asyncOpenURL';
import buildOldDotURL from '@libs/buildOldDotURL';
import {forgetClassicSignOut, noteSignedInSession, openClassicSignOutAfter, preventClassicSignInDuring} from '@libs/ClassicSignIn';
import {hasAuthToken} from '@libs/CurrentUserStore';
import * as ErrorUtils from '@libs/ErrorUtils';
import {isSharedProductHost} from '@libs/ExperienceCookie';
import FraudProtection from '@libs/FraudProtection';
import getPlatform from '@libs/getPlatform';
import Growl from '@libs/Growl';
import HttpUtils from '@libs/HttpUtils';
import Log from '@libs/Log';
import {findMatchingDynamicSuffix} from '@libs/Navigation/helpers/dynamicRoutesUtils/findAllMatchingDynamicSuffixes';
import getAdaptedStateFromPath from '@libs/Navigation/helpers/getAdaptedStateFromPath';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import * as MainQueue from '@libs/Network/MainQueue';
import * as NetworkStore from '@libs/Network/NetworkStore';
import {getCurrentUserEmail} from '@libs/Network/NetworkStore';
import * as SequentialQueue from '@libs/Network/SequentialQueue';
import {getIsOffline} from '@libs/NetworkState';
import {rand64} from '@libs/NumberUtils';
import openExternalLink from '@libs/openExternalLink';
import {buildPersonalDetailsUpdate} from '@libs/PersonalDetailsUtils';
import type {PersonalDetailsOnyxUpdate} from '@libs/PersonalDetailsUtils';
import clearPrefetchOnAppStart from '@libs/Prefetch/clearPrefetchOnAppStart';
import Pusher from '@libs/Pusher';
import reauthenticate from '@libs/Reauthentication';
import {getReportIDFromLink} from '@libs/ReportUtils';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';
import * as SessionUtils from '@libs/SessionUtils';
import {getPartnerCredentials, resetDidUserLogInDuringSession} from '@libs/SessionUtils';
import {clearSoundAssetsCache} from '@libs/Sound';
import {logReceiptQueueSnapshot} from '@libs/telemetry/ReceiptObservability';
import Timers from '@libs/Timers';

import {hideContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import {KEYS_TO_PRESERVE, openApp, openAppWithRefreshID} from '@userActions/App';
import {clearCachedAttachments} from '@userActions/Attachment';
import clearOnyxAndSeedFullReconnect from '@userActions/clearOnyxAndSeedFullReconnect';
import {clearOnyxForDelegateTransition} from '@userActions/Delegate';
import * as Device from '@userActions/Device';
import type HybridAppSettings from '@userActions/HybridApp/types';
import {close} from '@userActions/Modal';
import redirectToSignIn from '@userActions/SignInRedirect';
import * as Welcome from '@userActions/Welcome';

import CONFIG from '@src/CONFIG';
import type {SignOutReason} from '@src/CONST';
import CONST, {FRAUD_PROTECTION_EVENT} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, TryNewDot} from '@src/types/onyx';
import type Credentials from '@src/types/onyx/Credentials';
import type Locale from '@src/types/onyx/Locale';
import type {StoredMarketingAttribution} from '@src/types/onyx/MarketingAttribution';
import type {OnyxData} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';
import type Session from '@src/types/onyx/Session';
import type {AutoAuthState} from '@src/types/onyx/Session';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {ChannelAuthorizationCallback} from 'pusher-js/with-encryption';
import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import HybridAppModule from '@expensify/react-native-hybrid-app';
import {openAuthSessionAsync} from 'expo-web-browser';
import throttle from 'lodash/throttle';
import Onyx from 'react-native-onyx';

import pkg from '../../../../package.json';
import clearCache from './clearCache';
import resolveSignInWithLinkConflict from './resolveSignInWithLinkConflict';
import updateSessionAuthTokens from './updateSessionAuthTokens';

const INVALID_TOKEN = 'pizza';

let authPromiseResolver: ((value: boolean) => void) | null = null;

let isHybridAppSetupFinished = false;
let hasSwitchedAccountInHybridMode = false;

let hasLoadedSession = false;
let wasSignedIn = false;

// Use connectWithoutView since this only reacts to session changes outside React: it stamps a missing creationDate, resolves waitForUserSignIn, hands the new auth token to OldDot in HybridApp,
// forgets an unfinished Expensify Classic sign out once the user signs in again and tells ClassicSignIn that the page has had a session
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        if (value && !value.creationDate) {
            // eslint-disable-next-line no-param-reassign -- Image's getImageSource needs creationDate to attach the auth token. Writes that don't set it rely on this in-memory stamp; it isn't persisted, so it resets to now on each launch.
            value.creationDate = new Date().getTime();
        }
        const authToken = value?.authToken;
        if (authToken && authPromiseResolver) {
            authPromiseResolver(true);
            authPromiseResolver = null;
        }
        if (CONFIG.IS_HYBRID_APP && isHybridAppSetupFinished && authToken && !isAnonymousUser(value)) {
            HybridAppModule.sendAuthToken({authToken});
        }

        const isSignedIn = !!authToken && !isAnonymousUser(value);
        if (isSignedIn) {
            noteSignedInSession();
        }

        // The session the page loaded with says nothing about a new sign-in, so only a later change from signed out to signed in counts
        if (hasLoadedSession && isSignedIn && !wasSignedIn) {
            forgetClassicSignOut();
        }
        hasLoadedSession = true;
        wasSignedIn = isSignedIn;
    },
});

let isUsingImportedState: boolean | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.IS_USING_IMPORTED_STATE,
    callback: (value) => {
        isUsingImportedState = value ?? false;
    },
});

function isSupportAuthToken(session: OnyxEntry<Session>): boolean {
    return session?.authTokenType === CONST.AUTH_TOKEN_TYPES.SUPPORT;
}

/**
 * Sets the SupportToken. This method will only be used on dev.
 */
function setSupportAuthToken(supportAuthToken: string, email: string, accountID: number) {
    Onyx.merge(ONYXKEYS.SESSION, {
        authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT,
        authToken: supportAuthToken,
        email,
        accountID,
        creationDate: new Date().getTime(),
    }).then(() => {
        Log.info('[Supportal] Auth token set');
    });
    Onyx.set(ONYXKEYS.LAST_VISITED_PATH, '');
}

function getShortLivedLoginParams(isSupportAuthTokenUsed = false, isSAML = false) {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.SESSION | typeof ONYXKEYS.HYBRID_APP | typeof ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                ...CONST.DEFAULT_ACCOUNT_DATA,
                isLoading: true,
            },
        },
        // We are making a temporary modification to 'signedInWithShortLivedAuthToken' to ensure that 'App.openApp' will be called at least once
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SESSION,
            value: {
                signedInWithShortLivedAuthToken: true,
                signedInWithSAML: isSAML,
                isSupportAuthTokenUsed,
            },
        },
        // Kept on a RAM-only key so an interrupted SignIn cannot persist a stuck `true` to IndexedDB and block all future reauth attempts.
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
            value: true,
        },
    ];

    // Subsequently, we revert it back to the default value of 'signedInWithShortLivedAuthToken' in 'finallyData' to ensure the user is logged out on refresh
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.SESSION | typeof ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SESSION,
            value: {
                signedInWithShortLivedAuthToken: null,
                signedInWithSAML: isSAML,
                isSupportAuthTokenUsed: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
            value: false,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.HYBRID_APP>> = [];

    if (CONFIG.IS_HYBRID_APP && isSAML) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.HYBRID_APP,
            value: {
                signingInWithSAML: true,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.HYBRID_APP,
            value: {
                signingInWithSAML: null,
            },
        });
    }

    return {optimisticData, failureData, finallyData};
}

/**
 * This method should be used when we are being redirected from oldDot to NewDot on a supportal request
 */
function signInWithSupportAuthToken(authToken: string) {
    const {optimisticData, finallyData} = getShortLivedLoginParams(true);
    // An expired support token returns a 407, and there is no session to reauthenticate. Skip the reauthentication,
    // therefore finallyData still clears account.isLoading and the transition page can show the expired session.
    API.read(READ_COMMANDS.SIGN_IN_WITH_SUPPORT_AUTH_TOKEN, {authToken, skipReauthentication: true}, {optimisticData, finallyData});

    // Record the token so the transition pages skip a duplicate sign-in for it. The Public/Auth navigator
    // swap re-mounts the transition screen mid-login, and without this the re-mounted page fires this call
    // again and trips the support-token rate limit. Matches signInWithShortLivedAuthToken.
    NetworkStore.setLastShortAuthToken(authToken);
}

/**
 * Looks up the support reason OldDot would derive for a supportal login, or an empty string when the agent
 * has to supply one.
 */
function getSupportalReason(supportEmail: string): Promise<string> {
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_SUPPORTAL_REASON, {supportEmail}).then((response) => {
        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            return '';
        }
        return response.reason ?? '';
    });
}

/**
 * Calls the LOG_OUT API to invalidate the session on the server.
 */
async function signOut(params: {autoGeneratedLogin?: string; signedInWithSAML?: boolean; authToken?: string} = {}): Promise<void | Response<never>> {
    Log.info('Flushing logs before signing out', true, {}, true);
    const {partnerName, partnerPassword} = getPartnerCredentials(params.autoGeneratedLogin);

    // When the user signs out, clear native startup prefetch state so the next cold start cannot replay
    // a queued ReconnectApp request built with the previous session's auth token.
    await clearPrefetchOnAppStart();

    const logOutParams: LogOutParams = {
        // Send current authToken because we will immediately clear it once triggering this command
        authToken: params.authToken ?? null,
        partnerUserID: params.autoGeneratedLogin ?? '',
        partnerName,
        partnerPassword,
        shouldRetry: false,
        skipReauthentication: true,
    };

    // On the shared product host the SAML pop-up ends on another origin and can't report back, so the sign out would never finish.
    // The Expensify Classic sign-out page, which opens after this, signs the user out of the identity provider there.
    if (params.signedInWithSAML && params.authToken && !isSharedProductHost()) {
        return callSAMLSignOut(logOutParams, params.authToken);
    }

    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, logOutParams, {});
}

/**
 * Clears this device's credentials after the server revoked every session of the current user.
 */
async function finishSigningOutOnAllDevices(translate: LocaleContextProps['translate']) {
    // Wait for session cleanup so the success toast appears on the sign-in screen.
    const signInRedirect = redirectToSignIn(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);

    // Every device includes this browser's Expensify Classic session, which only its sign-out page can end.
    // That page replaces this one, so the toast below only shows where Expensify Classic isn't on the same host.
    openClassicSignOutAfter(signInRedirect);
    await signInRedirect;
    Growl.success({bodyText: translate('deviceManagementPage.signOutAllDevicesSuccess'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
}

async function revokeAllSessions(translate: LocaleContextProps['translate']): Promise<boolean> {
    if (getIsOffline()) {
        return false;
    }

    try {
        // eslint-disable-next-line rulesdir/no-api-side-effects-method -- Sign-out must wait for the server response and must never enter the persisted write queue.
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.REVOKE_ALL_SESSIONS, null);
        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            return false;
        }

        await finishSigningOutOnAllDevices(translate);
        return true;
    } catch (error) {
        Log.hmmm('Unable to sign out on all devices', {error});
        return false;
    }
}

/** Rejects a sign-out the user cancelled in the SAML identity provider's window, so callers can tell it from a failed LogOut */
class SAMLSignOutCancelledError extends Error {
    constructor() {
        super('Logout cancelled');
        this.name = 'SAMLSignOutCancelledError';
    }
}

/** Signs out of the SAML identity provider in a browser session, then calls the LOG_OUT API. */
function callSAMLSignOut(params: LogOutParams, authToken: string): Promise<void | Response<never>> {
    const isWeb = getPlatform() === CONST.PLATFORM.WEB;
    const queryString = isWeb ? `referer=ecash&authToken=${authToken}` : `appversion=${pkg.version}&referer=ecash&authToken=${authToken}`;
    const expectedURL = isWeb ? CONFIG.EXPENSIFY.NEW_EXPENSIFY_URL : CONST.SAML_REDIRECT_URL;
    return openAuthSessionAsync(`${CONFIG.EXPENSIFY.SAML_URL}/logout?${queryString}`, expectedURL)
        .catch((error) => {
            Log.hmmm('SAML sign out failed', {error});
        })
        .then((result) => {
            if (result && result.type !== 'success') {
                if (CONFIG.IS_HYBRID_APP) {
                    HybridAppModule.cancelSignOut();
                }
                return Promise.reject(new SAMLSignOutCancelledError());
            }
            // We always want to sign out the user from the app
            // eslint-disable-next-line rulesdir/no-api-side-effects-method
            return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, params, {});
        });
}

/**
 * Checks if the account is an anonymous account.
 */
function isAnonymousUser(session: OnyxEntry<Session>): boolean {
    return session?.authTokenType === CONST.AUTH_TOKEN_TYPES.ANONYMOUS;
}

function hasStashedSession(stashedSessionParam: Session | undefined, stashedCredentialsParam: Credentials | undefined): boolean {
    return !!(stashedSessionParam?.authToken && stashedCredentialsParam?.autoGeneratedLogin && stashedCredentialsParam.autoGeneratedLogin !== '');
}

/**
 * Indicates if the session which creation date is in parameter is expired
 * @param sessionCreationDate the session creation date timestamp
 */
function isExpiredSession(sessionCreationDate: number): boolean {
    return new Date().getTime() - sessionCreationDate >= CONST.SESSION_EXPIRATION_TIME_MS;
}

function isDelegateSession(sessionParam?: OnyxEntry<Session>): boolean {
    return sessionParam?.authTokenType === CONST.AUTH_TOKEN_TYPES.DELEGATE;
}

const KEYS_TO_PRESERVE_SUPPORTAL = [
    ONYXKEYS.NVP_TRY_FOCUS_MODE,
    ONYXKEYS.PREFERRED_THEME,
    ONYXKEYS.NVP_PREFERRED_LOCALE,
    ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING,
    ONYXKEYS.SESSION,
    ONYXKEYS.STASHED_SESSION,
    ONYXKEYS.HAS_LOADED_APP,
    ONYXKEYS.STASHED_CREDENTIALS,
    ONYXKEYS.HYBRID_APP,

    // We need to preserve the sidebar loaded state since we never unmount the sidebar when connecting as a delegate
    // This allows the report screen to load correctly when the delegate token expires and the delegate is returned to their original account.
    ONYXKEYS.RAM_ONLY_IS_SIDEBAR_LOADED,
    ONYXKEYS.NETWORK,
    ONYXKEYS.ACTIVE_SERVER,
    ONYXKEYS.IS_DEBUG_MODE_ENABLED,
    ONYXKEYS.BETA_OVERRIDES,

    // Preserve IS_USING_IMPORTED_STATE so that when transitioning to/from supportal,
    // we know if we're in imported state mode and should skip API calls that would cause infinite loading
    ONYXKEYS.IS_USING_IMPORTED_STATE,
    ONYXKEYS.COLLECTION.PASSKEY_CREDENTIALS,
    ONYXKEYS.COLLECTION.DEVICE_BIOMETRICS,
];

/**
 * Opens OldDot's sign-out page in the same tab once the app has been cleared, so OldDot doesn't stay signed in to
 * the account that just signed out.
 */
function openOldDotSignOut(clearPromise: Promise<void>) {
    Log.info('Redirecting to OldDot sign out');
    asyncOpenURL(clearPromise, `${CONFIG.EXPENSIFY.EXPENSIFY_URL}${CONST.OLDDOT_URLS.SIGN_OUT}`, true, true);
}

/** Runs at the end of every sign-out, whether or not LogOut was sent: HybridApp signs out of OldDot too, and Fraud Protection learns that a support session ended */
function finishSignOut(session: OnyxEntry<Session>, shouldSignOutFromOldDot = true) {
    if (CONFIG.IS_HYBRID_APP && shouldSignOutFromOldDot) {
        HybridAppModule.signOutFromOldDot();
    }
    if (isSupportAuthToken(session)) {
        // Send event to Fraud Protection backend, otherwise it might consider the user as being suspicious
        FraudProtection.sendEvent(FRAUD_PROTECTION_EVENT.STOP_SUPPORT_SESSION);
    }
}

/**
 * Whether OldDot's sign-out page has to open after LogOut. Classic's session cookies belong to the host that set them,
 * so the host that serves both products ends the Classic session on its own sign-out page instead.
 */
function shouldOpenOldDotSignOut(response: void | Response<never>): boolean {
    return !!response?.hasOldDotAuthCookies && !isSharedProductHost();
}

type SignOutAndRedirectToSignInOptions = {
    /** Whether an anonymous user goes back to the home screen before the sign-in modal opens */
    shouldResetToHome?: boolean;

    /** Whether to keep the current session and credentials so they can be restored later, for example after a supportal action */
    shouldStashSession?: boolean;

    /** Whether HybridApp also signs out of Expensify Classic */
    shouldSignOutFromOldDot?: boolean;

    /** Whether to restore the stashed session instead of signing out completely */
    shouldForceUseStashedSession?: boolean;

    /** Why the user is signed out */
    signOutReason?: SignOutReason;

    /** Whether to also end the browser's Expensify Classic session on the host that serves both products */
    shouldEndClassicBrowserSession?: boolean;

    /** Whether to keep the experience cookie, as when the sign-out is a step of switching to another account */
    shouldKeepExperienceCookie?: boolean;
};

/**
 * Signs the current user out and redirects to the sign-in page.
 *
 * `credentials` is only read to invalidate the autogenerated login on a regular sign out, or to stash it before a supportal login.
 * Callers that only sign out an anonymous user or restore a stashed session never reach those paths, so they can leave it undefined.
 * `stashedSession` and `stashedCredentials` belong to the account signed in before a supportal or copilot session. They are only read
 * when a supportal session ends or is replaced, or when the stashed session is forced back, so callers that only sign out an anonymous
 * user can leave them undefined.
 */
function signOutAndRedirectToSignIn(
    session: OnyxEntry<Session>,
    credentials?: OnyxEntry<Credentials>,
    stashedSession: OnyxEntry<Session> = {},
    stashedCredentials?: OnyxEntry<Credentials>,
    options: SignOutAndRedirectToSignInOptions = {},
) {
    const {
        shouldResetToHome,
        shouldStashSession,
        shouldSignOutFromOldDot = true,
        shouldForceUseStashedSession,
        signOutReason = CONST.SIGN_OUT_REASON.USER_SIGN_OUT,
        shouldEndClassicBrowserSession = true,
        shouldKeepExperienceCookie,
    } = options;
    Log.info('Redirecting to Sign In because signOut() was called');
    hideContextMenu(false);

    if (isAnonymousUser(session)) {
        if (!Navigation.isActiveRoute(ROUTES.SIGN_IN_MODAL)) {
            if (shouldResetToHome) {
                Navigation.resetToHome();
            }
            Navigation.navigate(ROUTES.SIGN_IN_MODAL);
        }
        return;
    }

    const isSupportal = isSupportAuthToken(session);

    // A transition link signs in its own account, so a supportal session it replaces does not go back to the stashed login.
    // The agent may have already restored that login in Classic supportal, so supportal would have no stashed login left to restore.
    const shouldRestoreStashedSession = (isSupportal && signOutReason !== CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER) || shouldForceUseStashedSession;

    if (CONFIG.IS_HYBRID_APP && shouldSignOutFromOldDot) {
        HybridAppModule.startSignOut();
    }

    // We'll only call signOut if we're not stashing the session and not restoring a stashed session,
    // otherwise we'll call the API to invalidate the autogenerated credentials used for infinite
    // session.
    const signOutPromise: Promise<void | Response<never>> =
        !shouldRestoreStashedSession && !shouldStashSession
            ? signOut({autoGeneratedLogin: credentials?.autoGeneratedLogin, signedInWithSAML: !!session?.signedInWithSAML, authToken: session?.authToken})
            : Promise.resolve();

    // The function redirectToSignIn will clear the whole storage, so let's create our onyx params
    // updates for the credentials before we call it
    let onyxSetParams = {};

    // If we are not currently using a support token, and we received stashSession as true, we need to
    // store the credentials so the user doesn't need to login again after they finish their supportal
    // action. This needs to computed before we call `redirectToSignIn`
    if (!isSupportal && shouldStashSession) {
        onyxSetParams = {
            [ONYXKEYS.STASHED_CREDENTIALS]: credentials ?? {},
            [ONYXKEYS.STASHED_SESSION]: session,
        };
    }

    // If this is a supportal token, and we've received the parameters to stashSession as true, and
    // we already have a stashedSession, that means we are supportal-ed, currently supportal-ing
    // into another account and we want to keep the stashed data from the original account.
    if (isSupportal && shouldStashSession && hasStashedSession(stashedSession, stashedCredentials)) {
        onyxSetParams = {
            [ONYXKEYS.STASHED_CREDENTIALS]: stashedCredentials,
            [ONYXKEYS.STASHED_SESSION]: stashedSession,
        };
    }

    // If we should restore the stashed session, and we do not want to stash the current session, and we have a
    // stashed session, then switch the account instead of completely logging out.
    if (shouldRestoreStashedSession && !shouldStashSession && hasStashedSession(stashedSession, stashedCredentials)) {
        if (CONFIG.IS_HYBRID_APP) {
            HybridAppModule.switchAccount({
                newDotCurrentAccountEmail: stashedSession.email ?? '',
                authToken: stashedSession.authToken ?? '',
                policyID: '',
                accountID: session?.accountID ? String(session.accountID) : '',
            });
            hasSwitchedAccountInHybridMode = true;
        }

        onyxSetParams = {
            [ONYXKEYS.CREDENTIALS]: stashedCredentials,
            [ONYXKEYS.SESSION]: stashedSession,
        };
    }
    if (shouldRestoreStashedSession && !shouldStashSession && !hasStashedSession(stashedSession, stashedCredentials)) {
        Log.info('No stashed session found, clearing the session');
    }

    const isPerformingSupportalLogout = isSupportal && shouldRestoreStashedSession && !shouldStashSession;

    // Wait for signOut (if called), then redirect and update Onyx.
    return signOutPromise
        .then((response) => {
            finishSignOut(session, shouldSignOutFromOldDot);
            if (shouldOpenOldDotSignOut(response)) {
                openOldDotSignOut(
                    redirectToSignIn(signOutReason).then(() => {
                        Onyx.multiSet(onyxSetParams);
                    }),
                );
            } else if (isPerformingSupportalLogout && hasStashedSession(stashedSession, stashedCredentials)) {
                // We have confirmed here that the supportal agent was logged in, so we can restore the stashed session
                // and then redirect to the oldDot supportal page to restore the stashed session
                // Clear the Onyx DB of stale data that might be present from a previous session
                // of the customer account
                logReceiptQueueSnapshot('signOut', CONST.SIGN_OUT_REASON.SUPPORTAL_RESTORE);
                clearCloudflareSession();
                Onyx.clear(KEYS_TO_PRESERVE_SUPPORTAL).then(() => {
                    Onyx.multiSet(onyxSetParams).then(() => {
                        buildOldDotURL(CONST.OLDDOT_URLS.SUPPORTAL_RESTORE_STASHED_LOGIN).then((oldDotURL) => {
                            // Open the oldDot URL to restore the stashed session and go back to OD supportal page
                            openExternalLink(oldDotURL, undefined, true);
                        });
                    });
                });
            } else if (isPerformingSupportalLogout && !hasStashedSession(stashedSession, stashedCredentials)) {
                // If the supportal agent was not logged in, we call `redirectToSignIn` to clear the Onyx DB
                // and then redirect to supportal and restore the stashed session
                preventClassicSignInDuring(
                    redirectToSignIn(CONST.SIGN_OUT_REASON.SUPPORTAL_LOGOUT)
                        .then(() => Onyx.multiSet(onyxSetParams))
                        .then(() => buildOldDotURL(CONST.OLDDOT_URLS.SUPPORTAL_RESTORE_STASHED_LOGIN))
                        .then((oldDotURL) => {
                            // Open the oldDot URL to restore the stashed session and go back to OD supportal page
                            openExternalLink(oldDotURL, undefined, true);
                        }),
                );
            } else if (shouldRestoreStashedSession && !shouldStashSession && hasStashedSession(stashedSession, stashedCredentials)) {
                // Preserve SESSION during clear to avoid a login page flash, then restore the stashed session.
                // Seed LAST_FULL_RECONNECT_TIME so subscribeToFullReconnect doesn't fire a duplicate
                // ReconnectApp once the openApp() below lands NVP_RECONNECT_APP_IF_FULL_RECONNECT_BEFORE.
                logReceiptQueueSnapshot('signOut', CONST.SIGN_OUT_REASON.STASHED_SESSION_RESTORE);
                clearCloudflareSession();
                clearOnyxAndSeedFullReconnect(KEYS_TO_PRESERVE_SUPPORTAL).then(() => {
                    Onyx.multiSet(onyxSetParams).then(() => {
                        Onyx.set(ONYXKEYS.STASHED_CREDENTIALS, {});
                        Onyx.set(ONYXKEYS.STASHED_SESSION, {});

                        openApp();

                        if (CONFIG.IS_HYBRID_APP && hasSwitchedAccountInHybridMode) {
                            HybridAppModule.switchAccount({
                                newDotCurrentAccountEmail: stashedSession.email ?? '',
                                authToken: stashedSession.authToken ?? '',
                                policyID: '',
                                accountID: '',
                            });
                        }
                    });
                });
            } else {
                const signInRedirect = redirectToSignIn(signOutReason, undefined, undefined, shouldStashSession || shouldKeepExperienceCookie).then(() => {
                    Onyx.multiSet(onyxSetParams);

                    if (hasSwitchedAccountInHybridMode) {
                        openApp();
                    }
                });

                // A stashed session is restored later, so the Expensify Classic session it came from has to stay
                if (shouldEndClassicBrowserSession && !shouldStashSession) {
                    openClassicSignOutAfter(signInRedirect);
                }
            }
        })
        .catch((error: string) => Log.warn('Error during sign out process:', error));
}

/** Resolves once the server is stored, so a caller that leaves the page right after doesn't lose it */
function storeActiveServer(server: Server): Promise<void> {
    if (CONFIG.IS_HYBRID_APP) {
        HybridAppModule.shouldUseStaging(server === CONST.SERVER.STAGING);
    }
    return Onyx.set(ONYXKEYS.ACTIVE_SERVER, server);
}

/**
 * Signs out because the app is moving into or out of QA, whose database doesn't know the other servers' accounts.
 * Unlike `signOutAndRedirectToSignIn`, it never restores a stashed session or keeps an anonymous one, because those
 * belong to the server being left too. It resolves once Onyx is cleared and the new server is stored, and rejects when the
 * user cancels the SAML sign-out, which keeps the server being left.
 */
function signOutForServerSwitch(session: OnyxEntry<Session>, credentials: OnyxEntry<Credentials>, newServer: Server): Promise<void> {
    hideContextMenu(false);

    if (CONFIG.IS_HYBRID_APP) {
        HybridAppModule.startSignOut();
    }

    // A normal sign-out doesn't send LogOut for an anonymous or support session either. Without a token or
    // autogenerated credentials there's nothing to invalidate, as when no one is signed in.
    const shouldSendLogOut = (!!session?.authToken || !!credentials?.autoGeneratedLogin) && !isAnonymousUser(session) && !isSupportAuthToken(session);

    const signOutPromise: Promise<void | Response<never>> = shouldSendLogOut
        ? signOut({autoGeneratedLogin: credentials?.autoGeneratedLogin, signedInWithSAML: !!session?.signedInWithSAML, authToken: session?.authToken}).catch((error: unknown) => {
              // A cancelled SAML sign-out is the user's choice to stay, so they keep their session and server
              if (error instanceof SAMLSignOutCancelledError) {
                  throw error;
              }

              // Stopping here would leave the user signed in to a server their session doesn't work on, with no way out for a tester who can't clear the app's data
              Log.hmmm('[signOutForServerSwitch] LogOut failed, switching the server anyway', {error});
          })
        : Promise.resolve();

    return signOutPromise.then((response) => {
        finishSignOut(session);

        // After the clear, so other tabs never pair the new server with the old session, and before the sign-out page opens, which would cut the write
        const switchPromise = redirectToSignIn(CONST.SIGN_OUT_REASON.SERVER_SWITCH)
            .then(clearSignInDataInStorage)
            .then(() => storeActiveServer(newServer));
        if (shouldOpenOldDotSignOut(response)) {
            openOldDotSignOut(switchPromise);
        } else {
            openClassicSignOutAfter(switchPromise);
        }
        return switchPromise;
    });
}

/**
 * @param callback The callback to execute if the action is allowed
 * @param session The current session, used to check whether the user is anonymous
 * @returns same callback if the action is allowed, otherwise a function that signs out and redirects to sign in
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function callIfAuthenticated<TCallback extends ((...args: any[]) => any) | void>(callback: TCallback, session: OnyxEntry<Session>): TCallback | (() => void) {
    if (isAnonymousUser(session)) {
        return () => {
            close(() => {
                signOutAndRedirectToSignIn(session);
            });
        };
    }
    return callback;
}

/** Returns the route only for a signed-in user, since opening it in a new tab would skip the sign-in prompt of `callIfAuthenticated` */
function getLinkRouteIfAuthenticated(route: Route | undefined, session: OnyxEntry<Session>): Route | undefined {
    return isAnonymousUser(session) ? undefined : route;
}

/**
 * Request a new validateCode for user to sign in via passwordless flow
 */
function resendValidateCode(reasonParams: ResendValidateCodeParams, login: string | undefined) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                errors: null,
                loadingForm: CONST.FORMS.RESEND_VALIDATE_CODE_FORM,
            },
        },
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                loadingForm: null,
            },
        },
    ];

    Device.getDeviceInfoWithID().then((deviceInfo) => {
        const params: RequestNewValidateCodeParams = {email: login, deviceInfo, ...reasonParams};
        API.write(WRITE_COMMANDS.REQUEST_NEW_VALIDATE_CODE, params, {optimisticData, finallyData});
    });
}

/**
 * Constructs the state object for the BeginSignIn && BeginAppleSignIn API calls.
 */
function signInAttemptState(): OnyxData<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.CREDENTIALS> {
    return {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {
                    ...CONST.DEFAULT_ACCOUNT_DATA,
                    isLoading: true,
                    message: null,
                    loadingForm: CONST.FORMS.LOGIN_FORM,
                    loginRequiringSAML: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {
                    isLoading: false,
                    loadingForm: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CREDENTIALS,
                value: {
                    validateCode: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {
                    isLoading: false,
                    loadingForm: null,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('loginForm.cannotGetAccountDetails'),
                },
            },
        ],
    };
}

/**
 * Checks the API to see if an account exists for the given login.
 */
function beginSignIn(email: string) {
    const {optimisticData, successData, failureData} = signInAttemptState();

    Device.getDeviceInfoWithID().then((deviceInfo) => {
        const params: BeginSignInParams = {email, deviceInfo};
        API.read(READ_COMMANDS.BEGIN_SIGNIN, params, {optimisticData, successData, failureData});
    });
}

/**
 * Create Onyx update to clean up anonymous user data
 */
function buildOnyxDataToCleanUpAnonymousUser(session: OnyxEntry<Session>): PersonalDetailsOnyxUpdate {
    const data: Record<string, null> = {};
    if (session?.authTokenType === CONST.AUTH_TOKEN_TYPES.ANONYMOUS && session.accountID) {
        data[session.accountID] = null;
    }
    return buildPersonalDetailsUpdate(data);
}

/** The text message consents collected when someone signs up with a phone number */
type SMSConsent = {
    hasSMSTransactionalConsent: boolean;
    hasSMSMarketingConsent: boolean;
};

/**
 * Creates an account for the new user and signs them into the application with the newly created account.
 * The marketing attribution captured from the landing URL is sent with the request and cleared once signup succeeds.
 */
function signUpUser(
    login: string | undefined,
    preferredLocale: Locale | undefined,
    smsConsent: SMSConsent | undefined,
    storedMarketingAttribution: OnyxEntry<StoredMarketingAttribution>,
    session: OnyxEntry<Session>,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                ...CONST.DEFAULT_ACCOUNT_DATA,
                isLoading: true,
            },
        },
    ];

    const onyxOperationToCleanUpAnonymousUser = buildOnyxDataToCleanUpAnonymousUser(session);

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.MARKETING_ATTRIBUTION> | PersonalDetailsOnyxUpdate> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
        onyxOperationToCleanUpAnonymousUser,
        // The attribution is stored on the new account, so clear it to avoid sending it again on a later signup
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.MARKETING_ATTRIBUTION,
            value: null,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
    ];

    Device.getDeviceInfoWithID().then((deviceInfo) => {
        const params: SignUpUserParams = {
            email: login,
            preferredLocale: preferredLocale ?? null,
            deviceInfo,
            ...getAdvertisingConsentParams(),
            ...getFreshMarketingAttribution(storedMarketingAttribution),
        };
        if (smsConsent) {
            params.hasSMSTransactionalConsent = smsConsent.hasSMSTransactionalConsent;
            params.hasSMSMarketingConsent = smsConsent.hasSMSMarketingConsent;
        }
        API.write(WRITE_COMMANDS.SIGN_UP_USER, params, {optimisticData, successData, failureData});
    });
}

function setupNewDotAfterTransitionFromOldDot(
    hybridAppSettings: HybridAppSettings,
    tryNewDot: TryNewDot | undefined,
    credentialsParam: Credentials | undefined,
    session: OnyxEntry<Session>,
) {
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- OldDot's handoff payload still carries the boolean, and this is where it gets converted to ACTIVE_SERVER
    const {hybridApp, [ONYXKEYS.SHOULD_USE_STAGING_SERVER]: shouldUseStagingServer, ...newDotOnyxValues} = hybridAppSettings;

    const clearOnyxIfSigningIn = () => {
        if (!hybridApp.useNewDotSignInPage) {
            return Promise.resolve();
        }

        // Don't clear Onyx when using imported state to preserve imported data (reports, transactions, etc.)
        if (isUsingImportedState) {
            Log.info('[HybridApp] Skipping Onyx clear because using imported state');
            return Promise.resolve();
        }

        Log.info(`[HybridApp] Clearing onyx after transition from OldDot. useNewDotSignInPage set to ${hybridApp.useNewDotSignInPage}`);
        return redirectToSignIn(CONST.SIGN_OUT_REASON.HYBRID_APP_TRANSITION);
    };

    const resetDidUserLoginDuringSessionIfNeeded = () => {
        if (newDotOnyxValues.nvp_tryNewDot === undefined || tryNewDot?.classicRedirect?.dismissed !== true) {
            return Promise.resolve();
        }

        Log.info("[HybridApp] OpenApp hasn't been called yet. Calling `resetDidUserLogInDuringSession`");
        resetDidUserLogInDuringSession();
    };

    return clearOnyxIfSigningIn()
        .then(() => {
            // This section controls copilot changes
            const currentUserEmail = getCurrentUserEmail();

            // If ND and OD account are the same - do nothing
            if (hybridApp?.delegateAccessData?.oldDotCurrentUserEmail === currentUserEmail) {
                Log.info('[HybridApp] User did not switch account on OldDot side');
                return;
            }

            const stashedData = hybridApp?.delegateAccessData?.isDelegateAccess
                ? {
                      [ONYXKEYS.STASHED_CREDENTIALS]: credentialsParam,
                      [ONYXKEYS.STASHED_SESSION]: session ?? {},
                  }
                : {
                      [ONYXKEYS.STASHED_CREDENTIALS]: {},
                      [ONYXKEYS.STASHED_SESSION]: {},
                  };

            // Don't clear Onyx when using imported state to preserve imported data (reports, transactions, etc.)
            // Just update the session and credentials without clearing
            if (isUsingImportedState) {
                Log.info('[HybridApp] Skipping Onyx clear because using imported state. Updating session only.');
                return Onyx.multiSet({
                    ...stashedData,
                    [ONYXKEYS.SESSION]: {
                        email: hybridApp?.delegateAccessData?.oldDotCurrentUserEmail,
                        authToken: hybridApp?.delegateAccessData?.oldDotCurrentAuthToken,
                        encryptedAuthToken: decodeURIComponent(hybridApp?.delegateAccessData?.oldDotCurrentEncryptedAuthToken ?? ''),
                        accountID: hybridApp?.delegateAccessData?.oldDotCurrentAccountID,
                        authTokenType: hybridApp?.delegateAccessData?.isDelegateAccess ? CONST.AUTH_TOKEN_TYPES.DELEGATE : undefined,
                    },
                    [ONYXKEYS.CREDENTIALS]: {
                        autoGeneratedLogin: credentialsParam?.autoGeneratedLogin ?? hybridApp.delegateAccessData?.oldDotAutoGeneratedLogin,
                        autoGeneratedPassword: credentialsParam?.autoGeneratedPassword ?? hybridApp.delegateAccessData?.oldDotAutoGeneratedPassword,
                    },
                })
                    .then(() => Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: hybridApp?.delegateAccessData?.oldDotCurrentUserEmail}))
                    .then(() => openApp());
            }

            Log.info('[HybridApp] User switched account on OldDot side. Clearing onyx and applying delegate data');
            return clearOnyxForDelegateTransition()
                .then(() =>
                    Onyx.multiSet({
                        ...stashedData,
                        [ONYXKEYS.SESSION]: {
                            email: hybridApp?.delegateAccessData?.oldDotCurrentUserEmail,
                            authToken: hybridApp?.delegateAccessData?.oldDotCurrentAuthToken,
                            encryptedAuthToken: decodeURIComponent(hybridApp?.delegateAccessData?.oldDotCurrentEncryptedAuthToken ?? ''),
                            accountID: hybridApp?.delegateAccessData?.oldDotCurrentAccountID,
                            authTokenType: hybridApp?.delegateAccessData?.isDelegateAccess ? CONST.AUTH_TOKEN_TYPES.DELEGATE : undefined,
                        },
                        // When a logged-in user opens NewDot for the first time after migrating to the new SignInPage, there will be no credentials on the NewDot side.
                        // After migration, NewDot is responsible for creating credentials, but this only happens during sign-in.
                        // To avoid blocking the transition, we fall back to credentials from OldDot in this scenario.
                        // The `delegateAccessData` key is misleading in this context because, in the past, this code only handled Copilot. We are reusing the same logic here for this scenario.
                        [ONYXKEYS.CREDENTIALS]: {
                            autoGeneratedLogin: credentialsParam?.autoGeneratedLogin ?? hybridApp.delegateAccessData?.oldDotAutoGeneratedLogin,
                            autoGeneratedPassword: credentialsParam?.autoGeneratedPassword ?? hybridApp.delegateAccessData?.oldDotAutoGeneratedPassword,
                        },
                    }),
                )
                .then(() => Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: hybridApp?.delegateAccessData?.oldDotCurrentUserEmail}))
                .then(() => {
                    Log.info('[HybridApp] Calling openApp to get delegate account details');
                    return openApp();
                });
        })
        .then(resetDidUserLoginDuringSessionIfNeeded)
        .then(() => {
            const hybridAppUpdate = {
                ...hybridApp,
                closingReactNativeApp: false,
                readyToShowAuthScreens: !hybridApp?.useNewDotSignInPage,
            };

            const onyxUpdates: Array<OnyxUpdate<typeof ONYXKEYS.HYBRID_APP | typeof ONYXKEYS.ACTIVE_SERVER | keyof typeof newDotOnyxValues>> = [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.HYBRID_APP,
                    value: hybridAppUpdate,
                },
            ];

            // A payload without the field says nothing about the server, and writing a default here would pin staging and adhoc builds to production.
            // `setActiveServer` is the wrong helper: it reports the choice back to OldDot through HybridAppModule.
            if (shouldUseStagingServer !== undefined) {
                onyxUpdates.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.ACTIVE_SERVER,
                    value: shouldUseStagingServer ? CONST.SERVER.STAGING : CONST.SERVER.PRODUCTION,
                });
            }

            for (const [key, value] of ObjectUtils.typedEntries(newDotOnyxValues)) {
                if (value === undefined) {
                    continue;
                }

                onyxUpdates.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key,
                    value,
                });
            }

            // Batch all merges together so they're processed atomically by Onyx
            // and don't await the promise to avoid blocking on disk persistence
            Onyx.update(onyxUpdates);

            return Promise.resolve();
        })
        .then(() => {
            Log.info('[HybridApp] Setup after transition from OldDot finished');
            isHybridAppSetupFinished = true;
            return Promise.resolve();
        })
        .catch((error) => {
            Log.hmmm('[HybridApp] Initialization of HybridApp has failed. Forcing transition', {error});
        });
}

/**
 * Builds the Onyx data for a Google or Apple sign in. These can create a new account, so on success we clear the marketing
 * attribution sent with the request, the same way signUpUser does, so it isn't sent again on a later signup.
 */
function getThirdPartySignInOnyxData(): OnyxData<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.CREDENTIALS | typeof ONYXKEYS.MARKETING_ATTRIBUTION> {
    const {optimisticData, successData, failureData} = signInAttemptState();
    return {
        optimisticData,
        successData: [...(successData ?? []), {onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.MARKETING_ATTRIBUTION, value: null}],
        failureData,
    };
}

/**
 * Given an idToken from Sign in with Apple, checks the API to see if an account
 * exists for that email address and signs the user in if so.
 * The marketing attribution captured from the landing URL is sent along, since this can create a new account.
 */
function beginAppleSignIn(idToken: string | undefined | null, preferredLocale: Locale | undefined, storedMarketingAttribution?: OnyxEntry<StoredMarketingAttribution>) {
    const onyxData = getThirdPartySignInOnyxData();

    Device.getDeviceInfoWithID().then((deviceInfo) => {
        const params: BeginAppleSignInParams = {
            idToken,
            preferredLocale: preferredLocale ?? null,
            deviceInfo,
            ...getAdvertisingConsentParams(),
            ...getFreshMarketingAttribution(storedMarketingAttribution),
        };
        API.write(WRITE_COMMANDS.SIGN_IN_WITH_APPLE, params, onyxData);
    });
}

/**
 * Shows Google sign-in process, and if an auth token is successfully obtained,
 * passes the token on to the Expensify API to sign in with.
 * The marketing attribution captured from the landing URL is sent along, since this can create a new account.
 */
function beginGoogleSignIn(token: string | null, preferredLocale: Locale | undefined, storedMarketingAttribution?: OnyxEntry<StoredMarketingAttribution>) {
    const onyxData = getThirdPartySignInOnyxData();

    Device.getDeviceInfoWithID().then((deviceInfo) => {
        const params: BeginGoogleSignInParams = {
            token,
            preferredLocale: preferredLocale ?? null,
            deviceInfo,
            ...getAdvertisingConsentParams(),
            ...getFreshMarketingAttribution(storedMarketingAttribution),
        };
        API.write(WRITE_COMMANDS.SIGN_IN_WITH_GOOGLE, params, onyxData);
    });
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- Standard PKCE parameter name
type TemporaryLoginProof = {authToken: string} | {samlCode: string; code_verifier: string};

/** Exchanges temporary sign-in credentials without storing them for offline replay. */
function signInWithTemporaryLogin(proof: TemporaryLoginProof, currentAuthToken: string | undefined, isSAML: boolean, exitTo: string | undefined, login: string | undefined) {
    const {optimisticData, failureData, finallyData} = getShortLivedLoginParams(false, isSAML);
    const authMethod = isSAML ? CONST.AUTH_METHOD.SAML : CONST.AUTH_METHOD.SHORT_LIVED_AUTH_TOKEN;
    // Set the in-flight guard synchronously, before awaiting device info. optimisticData below (which also sets this key)
    // is only applied once Device.getDeviceInfoWithID() resolves, and that can lose the race against the /transition ->
    // HOME navigation that remounts SignInPage — leaving the guard unset while account.isLoading is still true, so SAML
    // re-fires and loops. This key is RAM-only (resets on reload), so setting it early carries no stuck-state risk; the
    // optimisticData re-sets it and finallyData reverts it exactly as before.
    Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, true);
    if ('authToken' in proof) {
        NetworkStore.setLastShortAuthToken(proof.authToken);
    }

    const {command, signInParams} =
        'samlCode' in proof
            ? {command: SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SAML_CODE, signInParams: proof}
            : {command: SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN, signInParams: {...proof, authMethod}};
    const signInPromise = Device.getDeviceInfoWithID().then((deviceInfo) =>
        // eslint-disable-next-line rulesdir/no-api-side-effects-method -- Sign-in credentials must not be persisted for offline replay.
        API.makeRequestWithSideEffects(command, {...signInParams, skipReauthentication: true, deviceInfo, currentAuthToken}, {optimisticData, failureData, finallyData}),
    );

    if (!exitTo) {
        return signInPromise;
    }

    // waitForUserSignIn keeps a single resolver that openReportFromDeepLink may already hold, so wait on the routes instead.
    Navigation.waitForProtectedRoutes().then(() => {
        // A failed sign-in leaves this waiting, so a later sign-in by another account must not land on this page.
        if (!login || getCurrentUserEmail()?.toLowerCase() !== login.toLowerCase()) {
            return;
        }
        try {
            // Rebuilt like a cold start restore of this path.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            navigationRef.resetRoot({...getAdaptedStateFromPath(exitTo as Route), stale: true});
        } catch (error) {
            // A path saved by an older build may no longer exist, and the sign-in already landed on Home.
            Log.warn('Unable to open the requested path after a short-lived token sign in', {error});
        }
    });

    return signInPromise;
}

/** Redeems the token from a sign-in link, including when the existing session has expired. */
function signInWithShortLivedAuthToken(authToken: string, currentAuthToken: string | undefined, isSAML: boolean, exitTo: string | undefined, login: string | undefined) {
    return signInWithTemporaryLogin({authToken}, currentAuthToken, isSAML, exitTo, login);
}

/** Redeems the native SAML callback code using the PKCE verifier kept by the app that started sign-in. */
function signInWithSAMLCode(samlCode: string, codeVerifier: string, currentAuthToken: string | undefined, exitTo: string | undefined, login: string | undefined) {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Standard PKCE parameter name
    return signInWithTemporaryLogin({samlCode, code_verifier: codeVerifier}, currentAuthToken, true, exitTo, login);
}

/**
 * Marks (or clears) that a short-lived-token sign-in is in progress.
 *
 * This should be set to `true` before opening the in-app browser for native SAML sign-in so the
 * reauthentication middleware won't race against the SAML callback when the app resumes from the
 * browser. On resume, `reconnectApp()` fires with the now-expired authToken and gets a 407; without
 * this flag set, `reauthenticate()` takes the `isSAMLRequired` branch and calls `redirectToSignIn()`,
 * wiping the session before the SAML callback can sign the user back in. `signInWithShortLivedAuthToken`
 * resets this flag automatically once the sign-in succeeds, so the caller only needs to reset it if the
 * browser is cancelled or fails.
 */
function setIsAuthenticatingWithShortLivedToken(isAuthenticating: boolean) {
    Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, isAuthenticating);
}

/**
 * Sign the user into the application. This will first authenticate their account
 * then it will create a temporary login for them which is used when re-authenticating
 * after an authToken expires.
 *
 * @param validateCode - 6 digit code required for login
 */
function signIn(
    validateCode: string,
    preferredLocale: Locale | undefined,
    twoFactorAuthCode: string | undefined,
    login: string | undefined,
    storedValidateCode: string | undefined,
    storedAuthToken: string | undefined,
    session: OnyxEntry<Session>,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                ...CONST.DEFAULT_ACCOUNT_DATA,
                isLoading: true,
                loadingForm: twoFactorAuthCode ? CONST.FORMS.VALIDATE_TFA_CODE_FORM : CONST.FORMS.VALIDATE_CODE_FORM,
            },
        },
    ];

    const onyxOperationToCleanUpAnonymousUser = buildOnyxDataToCleanUpAnonymousUser(session);

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.CREDENTIALS> | PersonalDetailsOnyxUpdate> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                loadingForm: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CREDENTIALS,
            value: {
                validateCode,
            },
        },
        onyxOperationToCleanUpAnonymousUser,
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                loadingForm: null,
            },
        },
    ];

    Device.getDeviceInfoWithID().then((deviceInfo) => {
        const params: SignInUserParams = {
            twoFactorAuthCode,
            email: login,
            preferredLocale: preferredLocale ?? null,
            deviceInfo,
            ...getAdvertisingConsentParams(),
        };

        // Conditionally pass a password or validateCode to command since we temporarily allow both flows
        if (validateCode || twoFactorAuthCode) {
            params.validateCode = validateCode || storedValidateCode;
        }

        // If this is the 2FA step we have a short-lived 2FA authentication authToken from the earlier call, send it
        // so the backend can complete the login
        if (twoFactorAuthCode && storedAuthToken) {
            params.authToken = storedAuthToken;
        }

        API.write(WRITE_COMMANDS.SIGN_IN_USER, params, {optimisticData, successData, failureData});
    });
}

function signInWithValidateCode(
    accountID: number,
    code: string,
    preferredLocale: Locale | undefined,
    session: OnyxEntry<Session>,
    twoFactorAuthCode = '',
    storedValidateCode?: string,
    storedAuthToken?: string,
) {
    // If this is called from the 2fa step, use the validateCode stored in Onyx (passed in as `storedValidateCode`)
    // instead of the one passed from the component state because the state is changing when this method is called.
    const validateCode = twoFactorAuthCode ? storedValidateCode : code;
    const onyxOperationToCleanUpAnonymousUser = buildOnyxDataToCleanUpAnonymousUser(session);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.SESSION>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                ...CONST.DEFAULT_ACCOUNT_DATA,
                isLoading: true,
                loadingForm: twoFactorAuthCode ? CONST.FORMS.VALIDATE_TFA_CODE_FORM : CONST.FORMS.VALIDATE_CODE_FORM,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SESSION,
            value: {autoAuthState: CONST.AUTO_AUTH_STATE.SIGNING_IN},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.CREDENTIALS | typeof ONYXKEYS.SESSION> | PersonalDetailsOnyxUpdate> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                loadingForm: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CREDENTIALS,
            value: {
                accountID,
                validateCode,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SESSION,
            value: {autoAuthState: CONST.AUTO_AUTH_STATE.JUST_SIGNED_IN},
        },
        onyxOperationToCleanUpAnonymousUser,
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.SESSION>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                loadingForm: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SESSION,
            value: {autoAuthState: CONST.AUTO_AUTH_STATE.FAILED},
        },
    ];
    Device.getDeviceInfoWithID().then((deviceInfo) => {
        const params: SignInUserWithLinkParams = {
            accountID,
            validateCode,
            twoFactorAuthCode,
            preferredLocale: preferredLocale ?? null,
            deviceInfo,
        };

        if (twoFactorAuthCode && storedAuthToken) {
            params.authToken = storedAuthToken;
        }

        // Applied here since API.write skips optimistic data when the conflict resolver drops the request
        Onyx.update(optimisticData);
        API.write(
            WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK,
            params,
            {successData, failureData},
            {
                checkAndFixConflictingRequest: (persistedRequests) => resolveSignInWithLinkConflict(persistedRequests, getOngoingRequest(), params),
            },
        );
    });
}

/**
 * Initializes the state of the automatic authentication when the user clicks on a security link.
 *
 * This method is called in componentDidMount event of the lifecycle.
 * When the user gets authenticated, the component is unmounted and then remounted
 * when AppNavigator switches from PublicScreens to AuthScreens.
 * That's the reason why autoAuthState initialization is skipped while the last state is SIGNING_IN.
 */
function initAutoAuthState(cachedAutoAuthState: AutoAuthState) {
    const signedInStates: AutoAuthState[] = [CONST.AUTO_AUTH_STATE.SIGNING_IN, CONST.AUTO_AUTH_STATE.JUST_SIGNED_IN];

    Onyx.merge(ONYXKEYS.SESSION, {
        autoAuthState: signedInStates.includes(cachedAutoAuthState) ? CONST.AUTO_AUTH_STATE.JUST_SIGNED_IN : CONST.AUTO_AUTH_STATE.NOT_STARTED,
    });
}

function invalidateCredentials() {
    // Force an observable sign out for debugging: clear the stored device credentials so reauthentication can't
    // succeed, then corrupt the local authToken and fire an authenticated request. The request gets a 407, the
    // reauth flow hits the missing-credentials guard, and the user is redirected to the sign-in screen. We wait for
    // the credentials to be cleared in Onyx before firing the request so reauth reads the empty credentials. While
    // connected as a delegate, reauth reads STASHED_CREDENTIALS instead of CREDENTIALS, so we clear those too -
    // otherwise reauth would succeed with the stashed credentials and restore the original account instead of
    // signing out.
    const clearedCredentials = {autoGeneratedLogin: '', autoGeneratedPassword: ''};
    Promise.all([Onyx.merge(ONYXKEYS.CREDENTIALS, clearedCredentials), Onyx.merge(ONYXKEYS.STASHED_CREDENTIALS, clearedCredentials)]).then(() => {
        invalidateAuthToken();
        openApp();
    });
}

function invalidateAuthToken() {
    NetworkStore.setAuthToken(INVALID_TOKEN);
    Onyx.merge(ONYXKEYS.SESSION, {authToken: INVALID_TOKEN, encryptedAuthToken: INVALID_TOKEN});
}

/**
 * Send an expired session to FE and invalidate the session in the BE perspective. Action is delayed for 15s
 */
function expireSessionWithDelay() {
    // expires the session after 15s
    setTimeout(() => {
        NetworkStore.setAuthToken(INVALID_TOKEN);
        Onyx.merge(ONYXKEYS.SESSION, {authToken: INVALID_TOKEN, encryptedAuthToken: INVALID_TOKEN, creationDate: new Date().getTime() - CONST.SESSION_EXPIRATION_TIME_MS});
    }, 15000);
}

/** Resolves once the sign-in data is cleared from storage, for callers that leave the page right after */
function clearSignInDataInStorage(): Promise<void> {
    return Promise.all([
        Onyx.multiSet({
            [ONYXKEYS.ACCOUNT]: null,
            [ONYXKEYS.CREDENTIALS]: null,
        }),
        Onyx.merge(ONYXKEYS.HYBRID_APP, {signingInWithSAML: null}),
    ]).then(() => {});
}

/**
 * Clear the credentials and partial sign in session so the user can taken back to first Login step
 */
function clearSignInData() {
    clearSignInDataInStorage();
}

/**
 * Reset navigation to the shared authenticated and sign-in root.
 */
function resetNavigationState() {
    Navigation.isNavigationReady().then(() => {
        // Safe handling when navigation is not yet initialized
        if (!navigationRef.isReady()) {
            Log.hmmm('[src/libs/actions/Session/index.ts] NavigationRef is not ready. Returning undefined.');
            return undefined;
        }
        navigationRef.resetRoot({index: 0, routes: [{name: NAVIGATORS.TAB_NAVIGATOR}]});
    });
}

/**
 * Put any logic that needs to run when we are signed out here. This can be triggered when the current tab or another tab signs out.
 * - Cancels pending network calls - any lingering requests are discarded to prevent unwanted storage writes
 * - Clears all current params of the Home route - the login page URL should not contain any parameter
 */
function cleanupSession() {
    Pusher.disconnect();
    Timers.clearAll();
    Welcome.resetAllChecks();
    MainQueue.clear();
    HttpUtils.cancelPendingRequests();
    clearPersistedRequests();
    SessionUtils.resetDidUserLogInDuringSession();
    resetNavigationState();
    clearCache().then(() => {
        Log.info('Cleared all cache data', true, {}, true);
    });
    clearCachedAttachments();
    clearSoundAssetsCache();
    runSessionCleanupCallbacks();
}

function clearAccountMessages() {
    Onyx.merge(ONYXKEYS.ACCOUNT, {
        success: '',
        errors: null,
        message: null,
        isLoading: false,
    });
}

/**
 * Clears only the account errors, leaving isLoading untouched so an in-flight request keeps its pending state
 */
function clearAccountErrors() {
    Onyx.merge(ONYXKEYS.ACCOUNT, {errors: null});
}

function setAccountError(error: string) {
    Onyx.merge(ONYXKEYS.ACCOUNT, {errors: ErrorUtils.getMicroSecondOnyxErrorWithMessage(error)});
}

// It's necessary to throttle requests to reauthenticate since calling this multiple times will cause Pusher to
// reconnect each time when we only need to reconnect once. This way, if an authToken is expired and we try to
// subscribe to a bunch of channels at once we will only reauthenticate and force reconnect Pusher once.
const reauthenticatePusher = throttle(
    () => {
        Log.info('[Pusher] Re-authenticating and then reconnecting');
        reauthenticate(SIDE_EFFECT_REQUEST_COMMANDS.AUTHENTICATE_PUSHER)
            .then((result) => {
                if (!result.wasSuccessful) {
                    return;
                }
                Pusher.reconnect();
            })
            .catch(() => {
                console.debug('[PusherConnectionManager]', 'Unable to re-authenticate Pusher because we are offline.');
            });
    },
    5000,
    {trailing: false},
);

function authenticatePusher(socketID: string, channelName: string, callback?: ChannelAuthorizationCallback) {
    Log.info('[PusherAuthorizer] Attempting to authorize Pusher', false, {channelName});

    const params: AuthenticatePusherParams = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        socket_id: socketID,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        channel_name: channelName,
        shouldRetry: false,
        forceNetworkRequest: true,
    };

    // We use makeRequestWithSideEffects here because we need to authorize to Pusher (an external service) each time a user connects to any channel.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.AUTHENTICATE_PUSHER, params)
        .then((response) => {
            if (response?.jsonCode === CONST.JSON_CODE.NOT_AUTHENTICATED) {
                Log.hmmm('[PusherAuthorizer] Unable to authenticate Pusher because authToken is expired');
                callback?.(new Error('Pusher failed to authenticate because authToken is expired'), {auth: ''});

                // Attempt to refresh the authToken then reconnect to Pusher
                reauthenticatePusher();
                return;
            }

            if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
                Log.hmmm('[PusherAuthorizer] Unable to authenticate Pusher for reason other than expired session');
                callback?.(new Error(`Pusher failed to authenticate because code: ${response?.jsonCode} message: ${response?.message}`), {auth: ''});
                return;
            }

            Log.info('[PusherAuthorizer] Pusher authenticated successfully', false, {channelName});
            if (callback) {
                callback(null, {...response, auth: response.auth ?? ''});
            } else {
                return {
                    auth: response.auth,
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    shared_secret: response.shared_secret,
                };
            }
        })
        .catch((error: unknown) => {
            Log.hmmm('[PusherAuthorizer] Unhandled error: ', {channelName, error});
            callback?.(new Error('AuthenticatePusher request failed'), {auth: ''});
        });
}

/**
 * Request a new validation link / validateCode to unlink an unvalidated secondary login from a primary login
 */
function requestUnlinkValidationLink(login: string | undefined) {
    const optimisticData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: true,
                errors: null,
                message: null,
                loadingForm: CONST.FORMS.UNLINK_LOGIN_FORM,
            },
        },
    ];
    const successData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                message: 'unlinkLoginForm.linkSent',
                loadingForm: null,
            },
        },
    ];
    const failureData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                loadingForm: null,
            },
        },
    ];

    const params: RequestUnlinkValidationLinkParams = {email: login};

    API.write(WRITE_COMMANDS.REQUEST_UNLINK_VALIDATION_LINK, params, {optimisticData, successData, failureData});
}

function unlinkLogin(accountID: number, validateCode: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                ...CONST.DEFAULT_ACCOUNT_DATA,
                isLoading: true,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.CREDENTIALS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                message: 'unlinkLoginForm.successfullyUnlinkedLogin',
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CREDENTIALS,
            value: {
                login: '',
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
    ];

    const params: UnlinkLoginParams = {
        accountID,
        validateCode,
    };

    API.write(WRITE_COMMANDS.UNLINK_LOGIN, params, {
        optimisticData,
        successData,
        failureData,
    });
}

/**
 * Toggles two-factor authentication based on the `enable` parameter
 */
function toggleTwoFactorAuth(enable: boolean, twoFactorAuthCode = '') {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: true,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
    ];

    if (enable) {
        API.write(WRITE_COMMANDS.ENABLE_TWO_FACTOR_AUTH, null, {optimisticData, successData, failureData});
        return;
    }

    // A 2FA code is required to disable 2FA
    const params: DisableTwoFactorAuthParams = {twoFactorAuthCode};

    // The secret kept for an unfinished setup is no longer valid once 2FA is turned off.
    const disableSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                recoveryCodes: null,
                twoFactorAuthSecretKey: null,
            },
        },
    ];

    // eslint-disable-next-line rulesdir/no-multiple-api-calls
    API.write(WRITE_COMMANDS.DISABLE_TWO_FACTOR_AUTH, params, {optimisticData, successData: disableSuccessData, failureData});
}

function clearDisableTwoFactorAuthErrors() {
    Onyx.merge(ONYXKEYS.ACCOUNT, {errorFields: {requiresTwoFactorAuth: null}});
}

type ValidateTwoFactorAuthOptions = {
    shouldKeepTwoFactorAuthFlowOpen?: boolean;

    /** Security code emailed to the account before turning on 2FA */
    validateCode?: string;

    /** Called when the server rejects the security code, so the user can enter a new one */
    onInvalidValidateCode?: () => void;
};

function updateAuthToken(authToken?: string, encryptedAuthToken?: string) {
    // Update authToken in Onyx and in our local variables so that API requests will use the new authToken
    updateSessionAuthTokens(authToken, encryptedAuthToken);

    // Note: It is important to manually set the authToken that is in the store here since
    // reconnectApp will immediate post and use the local authToken. Onyx updates subscribers lately so it is not
    // enough to do the updateSessionAuthTokens() call above.
    NetworkStore.setAuthToken(authToken ?? null);
}

function openAppAndWaitForWrites() {
    return openApp().then(() => API.waitForWrites(WRITE_COMMANDS.OPEN_APP));
}

/** Resolves with the refresh ID that the OpenApp it sends writes only when it succeeds. */
function openAppAndWaitForRefreshID() {
    const {appDataRefreshID, request} = openAppWithRefreshID();
    return request.then(() => API.waitForWrites(WRITE_COMMANDS.OPEN_APP)).then(() => appDataRefreshID);
}

function updateAuthTokenAndOpenApp(authToken?: string, encryptedAuthToken?: string) {
    updateAuthToken(authToken, encryptedAuthToken);
    return openAppAndWaitForWrites();
}

function validateTwoFactorAuth(twoFactorAuthCode: string, shouldClearData: boolean, options: ValidateTwoFactorAuthOptions = {}) {
    const optimisticData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: true,
            },
        },
    ];

    const accountAfterValidation = {
        isLoading: false,
        // Clear the secret key once we know we no longer need to show it
        // This is necessary in case the user needs to complete the replaceTwoFactorDevice flow on this device at some point in the future - that flow uses the presence of this key to know when to navigate from one step to the next
        twoFactorAuthSecretKey: null,
        // The success screen is the usual place that drops recovery codes. If the user already closed
        // the panel, that screen never mounts, so clear them here once validation has succeeded.
        recoveryCodes: null,
    };

    const successData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: accountAfterValidation,
        },
    ];

    const failureData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
    ];

    const params: ValidateTwoFactorAuthParams = {twoFactorAuthCode, validateCode: options.validateCode};

    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.TWO_FACTOR_AUTH_VALIDATE, params, {optimisticData, successData, failureData}).then(async (response) => {
        // The server checks the authenticator code before the security code, so this error means only the security code needs
        // replacing. The authenticator code was right, so the user's app already has this secret: keep the recovery codes, or
        // going back to the codes step would create a new secret that the user has to add to their app again.
        if (response?.jsonCode === CONST.JSON_CODE.INCORRECT_VALIDATE_CODE) {
            options.onInvalidValidateCode?.();
            return;
        }

        if (response && response.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            // Drop the saved codes so leaving this screen can request a fresh secret. The secret itself
            // stays, so the QR remains and a mistyped code can be retried without leaving the page.
            Onyx.merge(ONYXKEYS.ACCOUNT, {recoveryCodes: null});
            return;
        }

        if (!response?.authToken) {
            return;
        }

        // Forced onboarding 2FA: swap to the post-validate auth token immediately so Got it → openApp()
        // cannot race the async reconnect, then clear stale pre-2FA Onyx while deferring openApp() until
        // DynamicSuccessPage Got it so the 2FA RHP stays open through verify → success.
        // Preserve list matches login-required 2FA reconnect baseline plus onboarding resume keys
        // (including work-email form state for account-merge validation after dismiss).
        if (options.shouldKeepTwoFactorAuthFlowOpen) {
            const keysToPreserveForForcedOnboarding2FA = [
                ...KEYS_TO_PRESERVE,
                ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                ONYXKEYS.NVP_ONBOARDING,
                ONYXKEYS.ONBOARDING_LAST_VISITED_PATH,
                ONYXKEYS.ONBOARDING_PURPOSE_SELECTED,
                ONYXKEYS.ONBOARDING_COMPANY_SIZE,
                ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM,
            ];
            updateAuthToken(response.authToken, response.encryptedAuthToken);
            clearOnyxAndSeedFullReconnect(keysToPreserveForForcedOnboarding2FA, {
                [ONYXKEYS.ACCOUNT]: {
                    requiresTwoFactorAuth: true,
                    twoFactorAuthSetupInProgress: true,
                    needsTwoFactorAuthSetup: false,
                    isLoading: false,
                },
                [ONYXKEYS.NVP_ONBOARDING]: {
                    hasCompletedGuidedSetupFlow: false,
                },
                // openApp() is intentionally deferred until the user dismisses the success screen,
                // so this flow must remain outside the global loading state in the meantime.
                [ONYXKEYS.IS_LOADING_APP]: false,
            });
            return;
        }

        // Clear onyx data if the user has just signed in and is forced to add 2FA
        if (shouldClearData) {
            const keysToPreserveWithPrivatePersonalDetails = [...KEYS_TO_PRESERVE, ONYXKEYS.PRIVATE_PERSONAL_DETAILS];

            // The success data above doesn't always survive the clear. When this response follows a server update the app
            // hasn't received yet, the app holds the response in ONYX_UPDATES_FROM_SERVER until it fetches the missing updates,
            // and the clear erases it. The secret only exists on this device, so nothing from the server removes it later, and
            // the verify page waits for it to go before showing the success screen. Apply the account changes before clearing.
            await Onyx.merge(ONYXKEYS.ACCOUNT, accountAfterValidation);
            await clearOnyxAndSeedFullReconnect(keysToPreserveWithPrivatePersonalDetails);
            updateAuthTokenAndOpenApp(response.authToken, response.encryptedAuthToken);
            return;
        }

        updateAuthTokenAndOpenApp(response.authToken, response.encryptedAuthToken);
    });
}

function replaceTwoFactorDevice(step: 'verify_old' | 'verify_new', twoFactorAuthCode: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: true,
                errors: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                errors: null,
                // clear out the secret key to signal to the view that the call succeeded
                ...(step === 'verify_new' ? {twoFactorAuthSecretKey: null} : {}),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
            },
        },
    ];

    const params: ReplaceTwoFactorDeviceParams = {step, twoFactorAuthCode};

    return API.write(WRITE_COMMANDS.REPLACE_TWO_FACTOR_DEVICE, params, {optimisticData, successData, failureData});
}

/**
 * Clears the two-factor auth secret key from account data.
 * Used when starting the device replacement flow to ensure clean state.
 */
function clearTwoFactorAuthSecretKey() {
    Onyx.merge(ONYXKEYS.ACCOUNT, {twoFactorAuthSecretKey: null});
}

/**
 * Waits for a user to sign in.
 *
 * If the user is already signed in (`authToken` is truthy), the promise resolves immediately.
 * Otherwise, the promise will resolve when the `authToken` in `ONYXKEYS.SESSION` becomes truthy via the Onyx callback.
 * The promise will not reject on failed login attempt.
 *
 * @returns A promise that resolves to `true` once the user is signed in.
 * @example
 * waitForUserSignIn().then(() => {
 *   console.log('User is signed in!');
 * });
 */
function waitForUserSignIn(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
        if (hasAuthToken()) {
            resolve(true);
        } else {
            authPromiseResolver = resolve;
        }
    });
}

function handleExitToNavigation(exitTo: Route) {
    waitForUserSignIn().then(() => {
        Navigation.waitForProtectedRoutes().then(() => {
            if (navigationRef.canGoBack()) {
                Navigation.pop(navigationRef.getRootState().key);
            } else {
                Navigation.goBack(ROUTES.HOME, {waitForTransition: true});
            }
            Navigation.navigate(exitTo, {waitForTransition: true});
        });
    });
}

function signInWithValidateCodeAndNavigate(accountID: number, validateCode: string, preferredLocale: Locale | undefined, session: OnyxEntry<Session>, exitTo?: Route) {
    signInWithValidateCode(accountID, validateCode, preferredLocale, session);
    if (exitTo) {
        handleExitToNavigation(exitTo);
    } else {
        Navigation.goBack();
    }
}

const ANONYMOUS_ACCESSIBLE_DYNAMIC_SUFFIXES = new Set<string>([DYNAMIC_ROUTES.REPORT_DETAILS.path, DYNAMIC_ROUTES.REPORT_DETAILS_SHARE_CODE.path]);

/**
 * check if the route can be accessed by anonymous user
 *
 * @param route
 */
const canAnonymousUserAccessRoute = (route: string) => {
    const reportID = getReportIDFromLink(route);
    if (reportID) {
        return true;
    }

    const normalizedRoute = route.startsWith('/') ? route.slice(1) : route;
    if (normalizedRoute === ROUTES.SIGN_IN_MODAL || normalizedRoute === ROUTES.CONCIERGE) {
        return true;
    }

    const isSecurityLink = CONST.REGEX.ROUTES.VALIDATE_LOGIN.test(`/${route}`);
    if (isSecurityLink) {
        return true;
    }

    const suffixMatch = findMatchingDynamicSuffix(normalizedRoute);
    if (suffixMatch && ANONYMOUS_ACCESSIBLE_DYNAMIC_SUFFIXES.has(suffixMatch.pattern)) {
        return CONST.REGEX.REPORT_ID_FROM_PATH.test(`/${normalizedRoute}`);
    }

    return false;
};

/**
 * Adds a work email to the account.
 *
 * @param workEmail the work email to add.
 * @param addWorkEmailTaskReport the onboarding task report to complete once the work email is added, if any.
 */
function addWorkEmail(workEmail: string, addWorkEmailTaskReport?: OnyxEntry<Report>) {
    // Auth completes direct additions and MergeIntoAccountAndLogin completes existing-account additions. Both commands
    // need the same client-generated action ID, but AddWorkEmail must not complete the task before a required merge.
    const completedTaskReportActionID = addWorkEmailTaskReport ? rand64() : undefined;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM | typeof ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM,
            value: {
                onboardingWorkEmail: workEmail,
                isLoading: true,
                completedTaskReportActionID: completedTaskReportActionID ?? null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY,
            value: null,
        },
    ];

    const getLoadingFinishedData = (): Array<OnyxUpdate<typeof ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM>> => [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM,
            value: {
                isLoading: false,
            },
        },
    ];

    // We need to inspect the response to detect the closed-account error and surface a specific translation key, which API.write cannot do.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    API.makeRequestWithSideEffects(
        SIDE_EFFECT_REQUEST_COMMANDS.ADD_WORK_EMAIL,
        {workEmail, completedTaskReportActionID},
        {
            optimisticData,
            successData: getLoadingFinishedData(),
            failureData: getLoadingFinishedData(),
        },
    ).then((response) => {
        if (response?.jsonCode !== CONST.JSON_CODE.EXP_ERROR) {
            return;
        }

        let errorTranslationKey: TranslationPaths | undefined;
        if (
            response?.message?.includes(CONST.MERGE_ACCOUNT_2FA_ERROR) ||
            response?.title === CONST.WORK_DOMAIN_REQUIRES_2FA_ERROR ||
            response?.message === CONST.WORK_DOMAIN_REQUIRES_2FA_ERROR
        ) {
            errorTranslationKey = 'onboarding.workEmail2FAError';
        } else if (response?.message?.includes(CONST.MERGE_ACCOUNT_SINGLE_SIGN_ON_ERROR)) {
            errorTranslationKey = 'onboarding.singleSignOnError';
        } else if (response?.message === CONST.WORK_ACCOUNT_CLOSED_ERROR || response?.title === CONST.WORK_ACCOUNT_CLOSED_ERROR) {
            errorTranslationKey = 'onboarding.mergeBlockScreen.workAccountClosedSubtitle';
        }

        if (errorTranslationKey) {
            Onyx.merge(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, errorTranslationKey);
            return;
        }

        // When the work email is a domain-controlled login for an existing account, surface a specific subtitle in the blocking screen instead of the generic one.
        let blockedTranslationKey: TranslationPaths = 'onboarding.mergeBlockScreen.subtitle';
        if (response?.message === CONST.WORK_DOMAIN_CONTROLLED_ERROR || response?.title === CONST.WORK_DOMAIN_CONTROLLED_ERROR) {
            blockedTranslationKey = 'onboarding.mergeBlockScreen.domainControlledSubtitle';
        }
        if (response?.message === CONST.WORK_EMAIL_VALIDATED_PUBLIC_DOMAIN_ERROR) {
            blockedTranslationKey = 'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle';
        }
        Onyx.merge(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, blockedTranslationKey);
        Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true});
    });
}

/** Preserves security-specific errors when an existing work account cannot be merged. */
function getBlockedMergeErrorTranslationKey(message: string | undefined): TranslationPaths {
    if (message?.includes(CONST.MERGE_ACCOUNT_2FA_ERROR)) {
        return 'onboarding.workEmail2FAError';
    }
    if (message?.includes(CONST.MERGE_ACCOUNT_SINGLE_SIGN_ON_ERROR)) {
        return 'onboarding.singleSignOnError';
    }
    return 'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle';
}

function MergeIntoAccountAndLogin(
    workEmail: string | undefined,
    validateCode: string,
    accountID: number | undefined,
    completedTaskReportActionID?: string,
): Promise<{didMerge: boolean; shouldRedirectToClassicAfterMerge: boolean; conciergeReportID: string | undefined; destinationAccountID?: number; appDataRefreshID?: string}> {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: true,
                loadingForm: CONST.FORMS.VALIDATE_CODE_FORM,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY | typeof ONYXKEYS.NVP_ONBOARDING | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                loadingForm: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                loadingForm: null,
            },
        },
    ];

    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(
        SIDE_EFFECT_REQUEST_COMMANDS.MERGE_INTO_ACCOUNT_AND_LOGIN,
        {workEmail, validateCode, accountID, completedTaskReportActionID},
        {
            optimisticData,
            successData,
            failureData,
        },
    ).then((response) => {
        if (response?.jsonCode === CONST.JSON_CODE.EXP_ERROR) {
            // If the error other than invalid code, we show a blocking screen
            if (response?.message === CONST.MERGE_ACCOUNT_INVALID_CODE_ERROR || response?.title === CONST.MERGE_ACCOUNT_INVALID_CODE_ERROR) {
                Onyx.merge(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'contacts.genericFailureMessages.validateSecondaryLogin');
            } else {
                Onyx.merge(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, getBlockedMergeErrorTranslationKey(response?.message));
                Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true});
            }
            return {didMerge: false, shouldRedirectToClassicAfterMerge: false, conciergeReportID: undefined};
        }

        const responseOnyxData = response?.onyxData as Array<{key: string; value?: unknown}> | undefined;
        const onboardingUpdate = responseOnyxData?.find((update) => update.key === ONYXKEYS.NVP_ONBOARDING);
        // The backend can block a merge through onyxData without returning EXP_ERROR.
        if (
            onboardingUpdate?.value &&
            typeof onboardingUpdate.value === 'object' &&
            'isMergingAccountBlocked' in onboardingUpdate.value &&
            onboardingUpdate.value.isMergingAccountBlocked === true
        ) {
            Onyx.merge(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, getBlockedMergeErrorTranslationKey(response?.message));
            return {didMerge: false, shouldRedirectToClassicAfterMerge: false, conciergeReportID: undefined};
        }
        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            return {didMerge: false, shouldRedirectToClassicAfterMerge: false, conciergeReportID: undefined};
        }
        const shouldRedirectToClassicAfterMerge =
            !!onboardingUpdate?.value && typeof onboardingUpdate.value === 'object' && 'shouldRedirectToClassicAfterMerge' in onboardingUpdate.value
                ? onboardingUpdate.value.shouldRedirectToClassicAfterMerge === true
                : false;
        const conciergeReportUpdate = responseOnyxData?.find((update) => update.key === ONYXKEYS.CONCIERGE_REPORT_ID);
        const conciergeReportID = typeof conciergeReportUpdate?.value === 'string' ? conciergeReportUpdate.value : undefined;
        const destinationSession = responseOnyxData?.findLast((update) => update.key === ONYXKEYS.SESSION)?.value;
        const responseAccountID = destinationSession && typeof destinationSession === 'object' && 'accountID' in destinationSession ? destinationSession.accountID : undefined;
        const destinationAccountID = typeof responseAccountID === 'number' && Number.isSafeInteger(responseAccountID) && responseAccountID > 0 ? responseAccountID : undefined;

        if (!response?.authToken || !response?.encryptedAuthToken) {
            return {didMerge: false, shouldRedirectToClassicAfterMerge: false, conciergeReportID: undefined};
        }

        // The merge closes the personal account, so any queued request sent with its token signs the user out.
        // Switch to the work account's token before letting the queue finish.
        // For more information see the slack discussion: https://expensify.slack.com/archives/C08CZDJFJ77/p1742838796040369
        updateAuthToken(response.authToken, response.encryptedAuthToken);
        // Callers wait for the returned refresh ID before using the work account's data, because a failed OpenApp doesn't write it.
        return SequentialQueue.waitForIdle()
            .then(openAppAndWaitForRefreshID)
            .then(async (appDataRefreshID) => {
                // Do not let the source account advance onboarding while destination initialization is in flight.
                await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {isMergeAccountStepCompleted: true});
                return {didMerge: true, shouldRedirectToClassicAfterMerge, conciergeReportID, destinationAccountID, appDataRefreshID};
            });
    });
}

/**
 * To reset SMS delivery failure
 */
function resetSMSDeliveryFailureStatus(login: string) {
    const params: ResetSMSDeliveryFailureStatusParams = {login};

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                errors: null,
                smsDeliveryFailureStatus: {
                    isLoading: true,
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                smsDeliveryFailureStatus: {
                    isLoading: false,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                smsDeliveryFailureStatus: {
                    isLoading: false,
                },
            },
        },
    ];

    API.write(WRITE_COMMANDS.RESET_SMS_DELIVERY_FAILURE_STATUS, params, {optimisticData, successData, failureData});
}

export {
    KEYS_TO_PRESERVE_SUPPORTAL,
    beginSignIn,
    beginAppleSignIn,
    beginGoogleSignIn,
    setSupportAuthToken,
    callIfAuthenticated,
    getLinkRouteIfAuthenticated,
    signIn,
    signInWithValidateCode,
    handleExitToNavigation,
    signInWithValidateCodeAndNavigate,
    initAutoAuthState,
    signInWithSAMLCode,
    signInWithShortLivedAuthToken,
    setIsAuthenticatingWithShortLivedToken,
    cleanupSession,
    signOut,
    revokeAllSessions,
    finishSigningOutOnAllDevices,
    signOutAndRedirectToSignIn,
    signOutForServerSwitch,
    storeActiveServer,
    resendValidateCode,
    requestUnlinkValidationLink,
    unlinkLogin,
    clearSignInData,
    clearAccountMessages,
    clearAccountErrors,
    setAccountError,
    authenticatePusher,
    invalidateCredentials,
    invalidateAuthToken,
    expireSessionWithDelay,
    isAnonymousUser,
    toggleTwoFactorAuth,
    validateTwoFactorAuth,
    replaceTwoFactorDevice,
    clearTwoFactorAuthSecretKey,
    waitForUserSignIn,
    hasAuthToken,
    isExpiredSession,
    isDelegateSession,
    canAnonymousUserAccessRoute,
    signInWithSupportAuthToken,
    getSupportalReason,
    isSupportAuthToken,
    hasStashedSession,
    signUpUser,
    setupNewDotAfterTransitionFromOldDot,
    addWorkEmail,
    MergeIntoAccountAndLogin,
    resetSMSDeliveryFailureStatus,
    clearDisableTwoFactorAuthErrors,
};
