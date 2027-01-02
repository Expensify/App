import {reconnect} from '@libs/actions/Reconnect';
import redirectToSignIn from '@libs/actions/SignInRedirect';
import HttpsError from '@libs/Errors/HttpsError';
import HttpUtils from '@libs/HttpUtils';
import Log from '@libs/Log';
import {replay as replayMainQueue} from '@libs/Network/MainQueue';
import {getAccountID, getAuthToken, getAuthTokenType, isAuthenticating as isAuthenticatingNetworkStore, setIsAuthenticating} from '@libs/Network/NetworkStore';
import {waitForIdle as waitForSequentialQueueIdle} from '@libs/Network/SequentialQueue';
import type {RequestError} from '@libs/Network/SequentialQueue';
import {getIsOffline} from '@libs/NetworkState';
import reauthenticateLibs, {UnableToRetryAuthenticateError} from '@libs/Reauthentication';
import type {ReauthenticationResult} from '@libs/Reauthentication';
import {getSentRequestState, resendFromMiddleware} from '@libs/Request';
import RequestThrottle from '@libs/RequestThrottle';
import trackAuthenticationError from '@libs/telemetry/trackAuthenticationError';

import CONST from '@src/CONST';
import type Request from '@src/types/onyx/Request';
import type {PaginatedRequest} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import type Middleware from './types';
import type {SessionChange} from './types';

// We store a reference to the active authentication request so that we are only ever making one request to authenticate at a time.
let isAuthenticating: Promise<ReauthenticationResult> | null = null;

const reauthThrottle = new RequestThrottle('Re-authentication');

// Counted so that Authenticate failing while the app stays online (for example an app-level 503) ends in a sign-out
// instead of an endless loop of re-authentications. Any other re-authentication result resets it.
let consecutiveNetworkGiveUps = 0;

// The token the counted give-ups happened under. Another tab or a new sign-in can replace the token without going
// through this flow, and the new session must not inherit give-ups counted against the old one.
let networkGiveUpsAuthToken: string | null = null;

// A 407 right after a fresh token means the request itself is broken, so it gets one inline replay. A queue rollback copies the request, so each attempt gets its own.
const requestsReplayedAfterReauth = new WeakSet<WeakKey>();

function reauthenticate(commandName?: string): Promise<ReauthenticationResult> {
    if (isAuthenticating) {
        return isAuthenticating;
    }

    // Every retry compares against the token this flow started with, so a session switch during a retry's backoff is not taken as the new baseline.
    const authTokenAtFlowStart = getAuthToken() ?? null;
    isAuthenticating = retryReauthenticate(authTokenAtFlowStart, commandName)
        .then((result) => {
            // Only a network give-up rejects, so any result here ends a run of give-ups, including a sign-out or a restored copilot session.
            consecutiveNetworkGiveUps = 0;
            return result;
        })
        .finally(() => {
            // Reset the isAuthenticating state to allow new reauthentication flows to start fresh
            isAuthenticating = null;
            reauthThrottle.clear();
        });

    return isAuthenticating;
}

function retryReauthenticate(authTokenAtFlowStart: string | null, commandName?: string): Promise<ReauthenticationResult> {
    return reauthenticateLibs(commandName, authTokenAtFlowStart).catch((error: RequestError) => {
        // The second callback runs only when this attempt is out of retries. Don't turn it into a catch(): the network branch below
        // rethrows, so a catch() would also run this handler for every earlier attempt, and an earlier attempt's error could sign the user out.
        return reauthThrottle.sleep(error, 'Authenticate').then(
            () => retryReauthenticate(authTokenAtFlowStart, commandName),
            () => {
                // The session switched to another token while this flow was retrying, so its failure does not apply to the current session.
                const currentAuthToken = getAuthToken();
                if (currentAuthToken !== authTokenAtFlowStart) {
                    setIsAuthenticating(false);
                    Log.hmmm('[Reauthenticate] Session changed while retrying re-authentication. Keeping the current session.', {command: commandName});
                    return {wasSuccessful: !!currentAuthToken};
                }

                // The server never checked the stored credentials, so the session may still be valid. Signing out here would also delete the
                // writes that haven't been sent yet. Rejecting lets the waiting requests handle it like any other network failure, and the next
                // expired request starts a new re-authentication. Once the give-ups reach the limit in a row, it falls through to the sign-out below.
                if (error instanceof UnableToRetryAuthenticateError) {
                    if (authTokenAtFlowStart !== networkGiveUpsAuthToken) {
                        networkGiveUpsAuthToken = authTokenAtFlowStart;
                        consecutiveNetworkGiveUps = 0;
                    }
                    consecutiveNetworkGiveUps++;
                    if (consecutiveNetworkGiveUps < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS) {
                        trackAuthenticationError(error, {
                            errorType: 'network_retries_exhausted',
                            functionName: 'reauthenticate',
                            command: commandName,
                        });
                        setIsAuthenticating(false);
                        Log.hmmm('[Reauthenticate] Keeping the session because re-authentication failed on the network after multiple attempts', {
                            command: commandName,
                            consecutiveNetworkGiveUps,
                        });
                        throw error;
                    }
                }

                trackAuthenticationError(error, {
                    errorType: 'retries_exhausted',
                    functionName: 'reauthenticate',
                    command: commandName,
                });
                setIsAuthenticating(false);
                Log.hmmm('[Reauthenticate] Redirecting to Sign In because we failed to reauthenticate after multiple attempts', {error});
                redirectToSignIn(CONST.SIGN_OUT_REASON.REAUTH_FAILED, 'passwordForm.error.fallback');
                return {wasSuccessful: false};
            },
        );
    });
}

/** Resolves once the re-authentication in progress, if any, ends, whether it succeeded or not. */
async function waitForReauthentication(): Promise<void> {
    try {
        await isAuthenticating;
    } catch {
        // A failed re-authentication leaves no valid token, and the caller checks the token after waiting.
    }
}

// Used in tests to reset the reauthentication state
function resetReauthentication(): void {
    // Resets the authentication state flag to allow new reauthentication flows to start fresh
    isAuthenticating = null;

    // Clears any pending reauth timeouts set by reauthThrottle.sleep()
    reauthThrottle.clear();

    consecutiveNetworkGiveUps = 0;
    networkGiveUpsAuthToken = null;
}

function isExpiredSessionError(error: unknown): error is HttpsError {
    return error instanceof HttpsError && Number(error.status) === CONST.JSON_CODE.NOT_AUTHENTICATED;
}

// Preserve hard HTTP failures from Authenticate as response-shaped data so the
// auth flow can map them to the right sign-in error instead of retrying them
// like transient transport failures.
function shouldResolveAuthenticateHTTPError(error: unknown, request: {command: string}): error is HttpsError {
    return (
        request.command === 'Authenticate' &&
        error instanceof HttpsError &&
        !!error.status &&
        error.message !== CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED &&
        error.message !== CONST.ERROR.SERVICE_UNAVAILABLE
    );
}

/**
 * Compares the session a request was sent with to the current session. A 407 for a token that has since been
 * replaced does not mean the current session expired, and a request sent for another account (for example before
 * connecting as a copilot) must not run under the current account's token.
 */
function getSessionChangeSinceSent<TKey extends OnyxKey>(request: Request<TKey> | PaginatedRequest<TKey>): SessionChange {
    const sentRequestState = getSentRequestState(request);

    // A request that carries its own authToken is always sent with it, and one sent without a token is waiting for a session.
    if (!sentRequestState?.authToken || request.data?.authToken) {
        return 'unchanged';
    }

    const currentAuthToken = getAuthToken();
    if (sentRequestState.authToken === currentAuthToken) {
        return 'unchanged';
    }

    // Connecting as a copilot and returning to the original account both change the token type. The session's accountID is only compared for reads below:
    // the ConnectAsDelegate response updates it before the copilot token is saved, while requests still use the original account's token.
    if (sentRequestState.authTokenType !== getAuthTokenType()) {
        return 'accountChanged';
    }

    // Without a current token there is nothing to retry with, so re-authentication decides what happens next.
    if (!currentAuthToken) {
        return 'unchanged';
    }

    // Signing out and in to another account keeps the token type. Only reads are compared, because a write wrongly dropped while connecting as a copilot would be lost.
    if (request.data?.apiRequestType === CONST.API_REQUEST_TYPE.READ && sentRequestState.accountID !== getAccountID()) {
        return 'accountChanged';
    }

    return 'tokenReplaced';
}

async function retryWithCurrentSession<TKey extends OnyxKey>(
    request: Request<TKey> | PaginatedRequest<TKey>,
    isFromSequentialQueue: boolean,
    apiRequestType: unknown,
    resend: () => Promise<Response<TKey> | void>,
    data: Response<TKey>,
): Promise<Response<TKey> | void> {
    if (apiRequestType === CONST.API_REQUEST_TYPE.READ) {
        requestsReplayedAfterReauth.add(request);

        // Like API.read, wait for the changes made in the meantime, otherwise the answer could overwrite their optimistic data
        await waitForSequentialQueueIdle();

        const hasSignedOut = !!getSentRequestState(request)?.authToken && !getAuthToken();
        if (hasSignedOut || getSessionChangeSinceSent(request) === 'accountChanged') {
            return resolveRequestForChangedAccount(request, isFromSequentialQueue, data);
        }

        // ReconnectApp brings the account changes the app missed, which may not include the data this page asked for.
        // It is queued after the wait, so the read doesn't have to wait for it too.
        reconnect();
        return resend();
    }

    if (isFromSequentialQueue || apiRequestType) {
        return resend();
    }

    replayMainQueue(request);
}

function resolveRequestForChangedAccount<TKey extends OnyxKey>(request: Request<TKey> | PaginatedRequest<TKey>, isFromSequentialQueue: boolean, data: Response<TKey>): Response<TKey> {
    Log.hmmm('[Reauthenticate] Not retrying a request that was sent for a different account', {command: request.command});

    // The request's Onyx updates target the account it was sent for, so applying them would write into the current account.
    request.failureData = undefined;
    request.finallyData = undefined;

    if (!isFromSequentialQueue && request.resolve) {
        request.resolve(data);
    }
    return data;
}

function handleExpiredSession<TKey extends OnyxKey>(
    request: Request<TKey> | PaginatedRequest<TKey>,
    isFromSequentialQueue: boolean,
    resend: () => Promise<Response<TKey> | void>,
    data: Response<TKey> = {jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED} as Response<TKey>,
): Promise<Response<TKey> | void> {
    if (getIsOffline()) {
        // Both body-level and HTTP-level 407 responses should honor the existing
        // offline pause so flaky connectivity does not trigger sign-out retries.
        throw new Error('Unable to reauthenticate because we are offline');
    }

    // There are some API requests that should not be retried when there is an auth failure like
    // creating and deleting logins. In those cases, they should handle the original response instead
    // of the new response created by handleExpiredAuthToken.
    const shouldRetry = request?.data?.shouldRetry;
    const apiRequestType = request?.data?.apiRequestType;

    // For the SignInWithShortLivedAuthToken command, if the short token expires, the server returns a 407 error,
    // and credentials are still empty at this time, which causes reauthenticate to throw an error (requireParameters),
    // and the subsequent SaveResponseInOnyx also cannot be executed, so we need this parameter to skip the reauthentication logic.
    const skipReauthentication = request?.data?.skipReauthentication;
    if ((!shouldRetry && !apiRequestType) || skipReauthentication) {
        if (isFromSequentialQueue) {
            return Promise.resolve(data);
        }

        if (request.resolve) {
            request.resolve(data);
        }
        return Promise.resolve(data);
    }

    const sessionChange = getSessionChangeSinceSent(request);
    if (sessionChange === 'accountChanged') {
        return Promise.resolve(resolveRequestForChangedAccount(request, isFromSequentialQueue, data));
    }

    // Another request already re-authenticated, so retry with the newer token. Re-authenticating again could
    // overwrite a token the session switched to in the meantime, such as a copilot token.
    if (sessionChange === 'tokenReplaced') {
        Log.hmmm('[Reauthenticate] Retrying a request that failed with a replaced authToken', {command: request.command});
        return retryWithCurrentSession(request, isFromSequentialQueue, apiRequestType, resend, data);
    }

    // We are already authenticating and using the DeprecatedAPI so we will replay the request
    if (!apiRequestType && isAuthenticatingNetworkStore()) {
        replayMainQueue(request);
        return Promise.resolve(data);
    }

    if (requestsReplayedAfterReauth.has(request)) {
        Log.hmmm('[Reauthenticate] Request rejected again after a successful reauthentication, not replaying it', {command: request.command, isFromSequentialQueue});
        if (isFromSequentialQueue) {
            throw new Error(CONST.ERROR.REAUTH_REPLAY_REJECTED);
        }
        return Promise.resolve(data);
    }

    return reauthenticate(request?.commandName).then(
        (result) => {
            if (!result.wasSuccessful) {
                if (isFromSequentialQueue) {
                    // A resolved 407 reads as success to SequentialQueue, which deletes the persisted write.
                    // Throw on every give-up: the latched short-lived-token abort and the delegate restore return
                    // false with the session alive. One that did sign out costs nothing, its Onyx.clear empties the queue first.
                    throw new Error('Failed to reauthenticate');
                }

                // Reauth already handled the sign-in redirect, so do not briefly show the failed request UI before sign-in.
                // However, during a delegate auth failure, restoreDelegateSession restores the original account rather than
                // signing out. Preserve failureData and finallyData so that loading states are properly cleared.
                if (!result.didRestoreOriginalSession) {
                    request.failureData = undefined;
                    request.finallyData = undefined;
                }
                return data;
            }

            // The session can switch accounts while re-authentication is in flight, for example when connecting as a copilot.
            if (getSessionChangeSinceSent(request) === 'accountChanged') {
                return resolveRequestForChangedAccount(request, isFromSequentialQueue, data);
            }

            if (isFromSequentialQueue || apiRequestType === CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS) {
                requestsReplayedAfterReauth.add(request);
            }
            return retryWithCurrentSession(request, isFromSequentialQueue, apiRequestType, resend, data);
        },
        () => {
            if (isFromSequentialQueue || apiRequestType) {
                throw new Error('Failed to reauthenticate');
            }

            // If we make it here, then our reauthenticate request could not be made due to a networking issue. The original request can be retried safely.
            replayMainQueue(request);
        },
    );
}

const Reauthentication: Middleware = (response, request, isFromSequentialQueue) => {
    const abortSignal = isFromSequentialQueue ? undefined : HttpUtils.getAbortSignal(request.command, request.data);
    const resend = () => {
        // Cancelled while the session was being renewed, for example by a newer search whose results it would replace
        if (abortSignal?.aborted) {
            return Promise.resolve();
        }
        return resendFromMiddleware(request, isFromSequentialQueue, Reauthentication);
    };

    return response
        .then((data) => {
            // If there is no data for some reason then we cannot reauthenticate
            if (!data) {
                Log.hmmm('[Reauthenticate] Undefined data in Reauthentication');
                return;
            }

            if (data.jsonCode === CONST.JSON_CODE.NOT_AUTHENTICATED) {
                return handleExpiredSession(request, isFromSequentialQueue, resend, data);
            }

            if (isFromSequentialQueue) {
                return data;
            }

            if (request.resolve) {
                request.resolve(data);
            }

            // Return response data so we can chain the response with the following middlewares.
            return data;
        })
        .catch((error) => {
            if (isExpiredSessionError(error)) {
                return Promise.resolve()
                    .then(() => handleExpiredSession(request, isFromSequentialQueue, resend))
                    .catch((reauthenticationError) => {
                        if (isFromSequentialQueue) {
                            throw reauthenticationError;
                        }

                        if (request.resolve) {
                            request.resolve({jsonCode: CONST.JSON_CODE.UNABLE_TO_RETRY});
                        }
                    });
            }

            if (shouldResolveAuthenticateHTTPError(error, request)) {
                if (request.resolve) {
                    request.resolve({
                        jsonCode: Number(error.status),
                        message: error.message,
                        title: error.title,
                    });
                }
                return;
            }

            // If the request is on the sequential queue, re-throw the error so we can decide to retry or not
            if (isFromSequentialQueue) {
                throw error;
            }

            // If we have caught a networking error from a DeprecatedAPI request, resolve it as unable to retry, otherwise the request will never resolve or reject.
            if (request.resolve) {
                request.resolve({jsonCode: CONST.JSON_CODE.UNABLE_TO_RETRY});
            }
        });
};

export default Reauthentication;
export {resetReauthentication, waitForReauthentication};
