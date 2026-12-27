import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Account} from '@src/types/onyx';
import type Credentials from '@src/types/onyx/Credentials';
import type Response from '@src/types/onyx/Response';
import type Session from '@src/types/onyx/Session';

import type {OnyxEntry, OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {isConnectedAsDelegate, restoreDelegateSession} from './actions/Delegate';
import clearShortLivedAuthState from './actions/Session/clearShortLivedAuthState';
import updateSessionAuthTokens from './actions/Session/updateSessionAuthTokens';
import redirectToSignIn from './actions/SignInRedirect';
import {AUTHENTICATION_COMMAND} from './API/types';
import HttpsError from './Errors/HttpsError';
import {getAuthenticateErrorMessage, getErrorMessage} from './ErrorUtils';
import Log from './Log';
import {post} from './Network';
import {getAuthToken, getCredentials, hasReadRequiredDataFromStorage, setAuthToken, setIsAuthenticating} from './Network/NetworkStore';
import requireParameters from './requireParameters';
import {checkIfShouldUseNewPartnerName, getPartnerCredentials} from './SessionUtils';
import trackAuthenticationError from './telemetry/trackAuthenticationError';

type Parameters = {
    partnerName: string;
    partnerPassword: string;
    partnerUserID?: string;
    partnerUserSecret?: string;
    twoFactorAuthCode?: string;
    email?: string;
    authToken?: string;
};

let isAuthenticatingWithShortLivedToken = false;
let isSupportAuthTokenUsed = false;
let isSupportSession = false;
let isDelegateTokenSession = false;

type ReauthenticationResult = {
    wasSuccessful: boolean;
    didRestoreOriginalSession?: boolean;
};

// A SAML-required account cannot silently reauthenticate (there is no stored password), so an expired
// session sends the user back through their IdP. When the token expires, the app fires several requests
// at once (ReconnectApp, OpenApp, AuthenticatePusher, ...) and they all get a 407 in the same tick, so
// each one would call redirectToSignIn on its own and the sign-in page would flash and re-initiate SAML
// several times. This lets the first expired request trigger the redirect and skips the rest until the
// next SAML sign-in begins.
let hasQueuedSAMLReauthRedirect = false;

// Onyx.clear takes seconds, and a signed-out tab gets a 407 for every request it still sends. Clearing on each one
// wipes the session of the user's next sign-in, so only the first one clears until a new authToken is written.
let hasRedirectedWithoutCredentials = false;
let lastSeenAuthToken: string | undefined;

class UnableToRetryAuthenticateError extends Error {
    constructor() {
        super('Unable to retry Authenticate request');
        this.name = 'UnableToRetryAuthenticateError';
    }
}

// These session values are only used to help the user authentication with the API.
// Since they aren't connected to a UI anywhere, it's OK to use connectWithoutView()
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        isSupportAuthTokenUsed = !!value?.isSupportAuthTokenUsed;
        isSupportSession = value?.authTokenType === CONST.AUTH_TOKEN_TYPES.SUPPORT;
        isDelegateTokenSession = value?.authTokenType === CONST.AUTH_TOKEN_TYPES.DELEGATE;

        if (value?.authToken && value.authToken !== lastSeenAuthToken) {
            hasRedirectedWithoutCredentials = false;
        }
        lastSeenAuthToken = value?.authToken;
    },
});

// Kept on a RAM-only key so an interrupted SignIn cannot persist a stuck `true` to IndexedDB and block all future reauth attempts.
Onyx.connectWithoutView({
    key: ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
    callback: (value) => {
        isAuthenticatingWithShortLivedToken = !!value;

        // A new short-lived-token SAML sign-in has begun, so allow the redirect again the next time
        // this session's token expires.
        if (value) {
            hasQueuedSAMLReauthRedirect = false;
        }
    },
});

let account: OnyxEntry<Account>;
// Authentication lib is not connected to any changes on the UI
// So it is okay to use connectWithoutView here.
Onyx.connectWithoutView({
    key: ONYXKEYS.ACCOUNT,
    callback: (value) => {
        account = value;
    },
});

// While connected as a delegate, the original user's credentials and session are stashed under these keys.
// The reauth path reads them synchronously when a delegate token expires, and they aren't connected to any
// UI, so it's okay to use connectWithoutView here.
let stashedCredentials: Credentials | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.STASHED_CREDENTIALS,
    callback: (value) => {
        stashedCredentials = value;
    },
});

let stashedSession: Session | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.STASHED_SESSION,
    callback: (value) => {
        stashedSession = value;
    },
});

function Authenticate<TKey extends OnyxKey>(parameters: Parameters): Promise<Response<TKey> | void> {
    const commandName = AUTHENTICATION_COMMAND;

    try {
        requireParameters(['partnerName', 'partnerPassword', 'partnerUserID', 'partnerUserSecret'], parameters, commandName);
    } catch (error) {
        const errorMessage = getErrorMessage(error);
        // Caught values can be non-Error objects, but telemetry expects an Error instance.
        trackAuthenticationError(error instanceof Error ? error : new Error(errorMessage), {
            errorType: 'missing_params',
            functionName: AUTHENTICATION_COMMAND,
            commandName,
            providedParameters: Object.keys(parameters),
        });
        Log.hmmm('[Reauthenticate] Redirecting to Sign In because we failed to reauthenticate', {
            error: errorMessage,
        });
        redirectToSignIn(CONST.SIGN_OUT_REASON.REAUTH_FAILED, errorMessage);
        return Promise.resolve();
    }

    return post(commandName, {
        partnerName: parameters.partnerName,
        partnerPassword: parameters.partnerPassword,
        partnerUserID: parameters.partnerUserID,
        partnerUserSecret: parameters.partnerUserSecret,
        twoFactorAuthCode: parameters.twoFactorAuthCode,
        authToken: parameters.authToken,
        shouldRetry: false,

        // Force this request to be made because the network queue is paused when re-authentication is happening
        forceNetworkRequest: true,

        // Add email param so the first Authenticate request is logged on the server w/ this email
        email: parameters.email,
    });
}

function shouldRetryAuthenticateError(error: unknown): boolean {
    if (!(error instanceof HttpsError)) {
        return true;
    }

    // Only retry transient connectivity/service issues. Real HTTP auth failures,
    // and auth throttling, should fall through to the normal sign-out path so we
    // do not spin on Authenticate before redirecting to sign in.
    return error.message === CONST.ERROR.FAILED_TO_FETCH || error.message === CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED || error.message === CONST.ERROR.SERVICE_UNAVAILABLE;
}

function getAuthenticationErrorResponse(error: HttpsError): Response<OnyxKey> {
    return {
        jsonCode: Number(error.status),
        message: error.message,
    };
}

/**
 * Reauthenticate using the stored credentials and redirect to the sign in page if unable to do so.
 * @param [command] command name for logging purposes
 * @param [authTokenAtFlowStart] the session's authToken when the caller's re-authentication flow started, so retries of one flow share it. Defaults to the current authToken.
 * @return returns an object indicating if reauthentication was successful or restored the original session.
 */
function reauthenticate(command = '', authTokenAtFlowStart?: string | null): Promise<ReauthenticationResult> {
    Log.hmmm('[Reauthenticate] Attempting re-authentication', {
        command,
    });

    // Prevent re-authentication if authentication with shortLiveToken is in progress
    if (isAuthenticatingWithShortLivedToken) {
        // Only treat the short-lived auth state as stale once account loading has
        // explicitly finished. Until then, keep aborting reauth to avoid interrupting
        // a valid short-lived-token login during startup hydration races.
        if (account?.isLoading !== false) {
            Log.hmmm('[Reauthenticate] Authentication with shortLivedToken is in progress. Re-authentication aborted.', {
                command,
                isSupportAuthTokenUsed,
                accountIsLoading: account?.isLoading,
            });
            return Promise.resolve({wasSuccessful: false});
        }

        Log.alert('[Reauthenticate] Found stale shortLivedToken authentication state. Clearing it before re-authenticating.', {
            command,
            isSupportAuthTokenUsed,
        });
        isAuthenticatingWithShortLivedToken = false;
        isSupportAuthTokenUsed = false;
        clearShortLivedAuthState();
    }

    // Prevent any more requests from being processed while authentication happens
    setIsAuthenticating(true);

    Log.hmmm('[Reauthenticate] Waiting for credentials', {
        command,
    });

    return hasReadRequiredDataFromStorage().then(() => {
        const authTokenAtStart = authTokenAtFlowStart === undefined ? getAuthToken() : authTokenAtFlowStart;

        // The session can switch tokens while re-authentication runs, for example by connecting as a copilot or signing out. The result of
        // Authenticate belongs to the session as it was when re-authentication started, so the current session is kept instead.
        const getResultIfSessionChanged = (): ReauthenticationResult | undefined => {
            const currentAuthToken = getAuthToken();
            if (currentAuthToken === authTokenAtStart) {
                return undefined;
            }

            setIsAuthenticating(false);
            Log.hmmm('[Reauthenticate] Session changed during re-authentication. Keeping the current session.', {
                command,
            });
            return {wasSuccessful: !!currentAuthToken};
        };

        const resultBeforeAuthenticate = getResultIfSessionChanged();
        if (resultBeforeAuthenticate) {
            return resultBeforeAuthenticate;
        }

        // While connected as a delegate, ONYXKEYS.CREDENTIALS is wiped by clearOnyxForDelegateTransition; the original user's creds live in stashedCredentials.
        // ACCOUNT can lose `delegate` once access is revoked while SESSION still holds the restricted token
        const isDelegate =
            isDelegateTokenSession ||
            isConnectedAsDelegate({
                delegatedAccess: account?.delegatedAccess,
            });
        const credentials = isDelegate ? stashedCredentials : getCredentials();
        const {partnerName, partnerPassword} = getPartnerCredentials(credentials?.autoGeneratedLogin);

        // Supportal sessions authenticate with a short-lived support auth token and must never be sent through the
        // customer's SAML flow. Skipping the SAML redirect lets a support session fall through to the normal
        // sign-in redirect below instead of bouncing the agent to the customer's IdP (e.g. Okta).
        if (account?.isSAMLRequired && !isSupportSession && !isSupportAuthTokenUsed) {
            setIsAuthenticating(false);

            // Skip the redirect if an earlier expired request in this same burst already queued it, so the
            // sign-in page is not torn down and re-mounted (and SAML re-initiated) once per concurrent 407.
            if (hasQueuedSAMLReauthRedirect) {
                Log.info('[Reauthenticate] SAML sign-in redirect already queued, skipping duplicate redirect');
                return {wasSuccessful: false};
            }

            hasQueuedSAMLReauthRedirect = true;
            Log.info(`[Reauthenticate] Redirecting to Sign In because SAML is required`);
            redirectToSignIn(CONST.SIGN_OUT_REASON.SAML_REQUIRED, undefined, true);
            return {wasSuccessful: false};
        }

        // Prevent reauthentication if credentials are missing (e.g. after sign out)
        if (!credentials?.autoGeneratedLogin || !credentials?.autoGeneratedPassword) {
            setIsAuthenticating(false);
            if (hasRedirectedWithoutCredentials) {
                Log.info('[Reauthenticate] No credentials available and this tab already redirected to sign in, skipping another redirect');
                return {wasSuccessful: false};
            }

            Log.info('[Reauthenticate] No credentials available, redirecting to sign in');
            hasRedirectedWithoutCredentials = true;
            redirectToSignIn(CONST.SIGN_OUT_REASON.NO_CREDENTIALS, 'No credentials available').catch((error: unknown) => {
                Log.info('[Reauthenticate] Clearing storage without credentials failed, the next 407 will retry it', false, {
                    error: error instanceof Error ? error.message : String(error),
                });
                hasRedirectedWithoutCredentials = false;
            });
            return {wasSuccessful: false};
        }

        Log.info(`[Reauthenticate] Re-authenticating with ${checkIfShouldUseNewPartnerName(credentials?.autoGeneratedLogin) ? 'new' : 'old'} partner name`);

        Log.hmmm('[Reauthenticate] Starting authentication process', {
            command,
        });

        return Authenticate({
            partnerName,
            partnerPassword,
            partnerUserID: credentials?.autoGeneratedLogin,
            partnerUserSecret: credentials?.autoGeneratedPassword,
        })
            .then((response) => {
                if (!response) {
                    return {wasSuccessful: false};
                }

                const resultAfterAuthenticate = getResultIfSessionChanged();
                if (resultAfterAuthenticate) {
                    return resultAfterAuthenticate;
                }

                Log.hmmm('[Reauthenticate] Processing authentication result', {
                    command,
                });

                if (response.jsonCode === CONST.JSON_CODE.UNABLE_TO_RETRY) {
                    // When a fetch() fails due to a network issue and an error is thrown we won't log the user out. Most likely they
                    // have a spotty connection and will need to retry reauthenticate when they come back online. Error so it can be handled by the retry mechanism.
                    const error = new UnableToRetryAuthenticateError();
                    trackAuthenticationError(error, {
                        errorType: 'network_retry',
                        functionName: 'reauthenticate',
                        jsonCode: response.jsonCode,
                        command,
                    });
                    throw error;
                }

                // If authentication fails and we are online then log the user out
                if (response.jsonCode !== 200) {
                    const errorMessage = getAuthenticateErrorMessage(response);

                    trackAuthenticationError(new Error('Authentication failed'), {
                        errorType: 'auth_failure',
                        functionName: 'reauthenticate',
                        jsonCode: response.jsonCode,
                        command,
                        errorMessage,
                    });
                    setIsAuthenticating(false);
                    Log.hmmm('[Reauthenticate] Redirecting to Sign In because we failed to reauthenticate', {
                        command,
                        error: errorMessage,
                    });
                    redirectToSignIn(CONST.SIGN_OUT_REASON.REAUTH_FAILED, errorMessage);
                    return {wasSuccessful: false};
                }

                // If we reauthenticate due to an expired delegate token, restore the delegate's original account.
                // This is because the credentials used to reauthenticate were for the delegate's original account, and not for the account they were connected as.
                if (isDelegate) {
                    Log.info('[Reauthenticate] Reauthenticate while connected as a delegate. Restoring original account.');
                    restoreDelegateSession({
                        authToken: response.authToken,
                        encryptedAuthToken: response.encryptedAuthToken,
                        accountID: response.accountID,
                        email: response.email,
                        stashedCredentials,
                        stashedSession,
                    }).catch((error: unknown) => {
                        // If the restore chain is interrupted before it unpauses the network, the queue would stay
                        // paused forever and the app would be stuck loading indefinitely.
                        setIsAuthenticating(false);
                        Log.hmmm('[Reauthenticate] Failed to restore the delegate session', {
                            command,
                            error: getErrorMessage(error),
                        });
                    });
                    return {wasSuccessful: false, didRestoreOriginalSession: true};
                }

                // Update authToken in Onyx and in our local variables so that API requests will use the new authToken
                updateSessionAuthTokens(response.authToken, response.encryptedAuthToken);

                // Note: It is important to manually set the authToken that is in the store here since any requests that are hooked into
                // reauthenticate .then() will immediate post and use the local authToken. Onyx updates subscribers lately so it is not
                // enough to do the updateSessionAuthTokens() call above.
                setAuthToken(response.authToken ?? null);

                // The authentication process is finished so the network can be unpaused to continue processing requests
                setIsAuthenticating(false);

                Log.hmmm('[Reauthenticate] Re-authentication successful', {
                    command,
                });

                return {wasSuccessful: true};
            })
            .catch((error) => {
                // Already tracked as network_retry above, so rethrow for the retry mechanism without reporting it again as unexpected_error
                if (error instanceof UnableToRetryAuthenticateError) {
                    throw error;
                }

                if (error instanceof HttpsError && !shouldRetryAuthenticateError(error)) {
                    const resultAfterAuthenticateError = getResultIfSessionChanged();
                    if (resultAfterAuthenticateError) {
                        return resultAfterAuthenticateError;
                    }

                    // Reuse the standard Authenticate response handling so HTTP
                    // failures and body-level failures produce the same UX.
                    const authenticationErrorResponse = getAuthenticationErrorResponse(error);
                    const errorMessage = getAuthenticateErrorMessage(authenticationErrorResponse);

                    trackAuthenticationError(error, {
                        errorType: 'auth_failure',
                        functionName: 'reauthenticate',
                        jsonCode: Number(error.status),
                        command,
                        errorMessage,
                    });
                    setIsAuthenticating(false);
                    Log.hmmm('[Reauthenticate] Redirecting to Sign In because Authenticate returned a non-retryable HTTP error', {
                        command,
                        error: error.message,
                        status: error.status,
                    });
                    redirectToSignIn(CONST.SIGN_OUT_REASON.REAUTH_HTTP_ERROR, errorMessage);
                    return {wasSuccessful: false};
                }

                // Caught values can be non-Error objects, but telemetry expects an Error instance.
                trackAuthenticationError(error instanceof Error ? error : new Error(getErrorMessage(error)), {
                    errorType: 'unexpected_error',
                    functionName: 'reauthenticate',
                    command,
                });

                Log.alert('[Reauthenticate] Unexpected error during authentication', {
                    error: getErrorMessage(error),
                    command,
                });
                throw error;
            });
    });
}

export default reauthenticate;
export {UnableToRetryAuthenticateError};
export type {ReauthenticationResult};
