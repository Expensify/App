/**
 * Owns the Cloudflare Access OAuth session for the QA server: reading and saving it through
 * CloudflareSessionStorage, the same-tab redirect flow, and the single-flight refresh. Web-only until
 * native claims Universal/App Links.
 */
import {isQAAuthConfigured} from '@libs/CloudflareAccess/Config';
import {generatePKCEPair, generateState} from '@libs/CloudflareAccess/generatePKCE';
import {buildAuthorizeURL, exchangeCode, OAuthError, refreshTokens} from '@libs/CloudflareAccess/OAuthClient';
import type {AuthorizationCodeExchange} from '@libs/CloudflareAccess/OAuthClient';
import {savePendingAuthFlow} from '@libs/CloudflareAccess/PendingAuthFlowStorage';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';

import type {CloudflareSession} from '@src/types/onyx';

import {readCloudflareSession, removeCloudflareSession, saveCloudflareSession} from './CloudflareSessionStorage';

/** Refresh proactively when the access token has less lifetime left than this */
const ACCESS_TOKEN_EXPIRY_BUFFER_MS = 60_000;

/** Every async continuation here, after an `await` or in a `.then` or `.catch`, must re-check the captured generation before acting on its result */
let sessionGeneration = 0;

let codeExchangeErrorMessage: string | undefined;

function resetSessionState() {
    sessionGeneration++;
    codeExchangeErrorMessage = undefined;
}

if (isQAAuthConfigured()) {
    // Every tab runs this on sign-out, so a session one of them renewed after the signing-out tab removed it is removed too
    registerSessionCleanupCallback(clearCloudflareSession);
}

function isSessionNearExpiry(session: CloudflareSession): boolean {
    return session.expiresAt - Date.now() < ACCESS_TOKEN_EXPIRY_BUFFER_MS;
}

const CF_SIGN_IN_ABANDONED = 'Cloudflare sign-in was abandoned';

let redirectPromise: Promise<never> | null = null;

async function startCloudflareSignInRoundTrip(returnURL: string): Promise<never> {
    const generation = sessionGeneration;
    const pkce = await generatePKCEPair();
    const state = generateState();
    // Resolved before the flow record is stored, so a failed discovery leaves nothing behind
    const authorizeURL = await buildAuthorizeURL({state, codeChallenge: pkce.codeChallenge});
    if (generation !== sessionGeneration) {
        throw new Error('Cloudflare auth flow was cancelled');
    }
    // Must be stored before the navigation. Module memory does not survive the unload
    savePendingAuthFlow({state, codeVerifier: pkce.codeVerifier, returnURL, createdAt: Date.now()});
    window.location.assign(authorizeURL);
    return new Promise<never>((_resolve, reject) => {
        window.addEventListener('pageshow', () => reject(new Error(CF_SIGN_IN_ABANDONED)), {once: true});
    });
}

function redirectToCloudflareSignIn(returnURL: string = window.location.href): Promise<never> {
    redirectPromise ??= startCloudflareSignInRoundTrip(returnURL).finally(() => {
        redirectPromise = null;
    });
    return redirectPromise;
}

let codeExchangePromise: Promise<void> | null = null;

function exchangeCodeForCloudflareSession({code, codeVerifier}: AuthorizationCodeExchange): Promise<void> {
    const generation = sessionGeneration;
    codeExchangePromise ??= exchangeCode({code, codeVerifier})
        .then((session) => {
            if (generation !== sessionGeneration) {
                return;
            }
            saveCloudflareSession(session);
        })
        .catch((error: unknown) => {
            if (generation === sessionGeneration) {
                codeExchangeErrorMessage = error instanceof Error ? error.message : String(error);
            }
            throw error;
        })
        .finally(() => {
            codeExchangePromise = null;
        });
    return codeExchangePromise;
}

/** Non-null only mid-exchange, so callers join it instead of starting a second redirect */
function getPendingCloudflareCodeExchange(): Promise<void> | null {
    return codeExchangePromise;
}

function getCloudflareCodeExchangeError(): string | undefined {
    return codeExchangeErrorMessage;
}

/** `refreshed` carries the renewed pair, which may not have been saved, so the request that asked for it can still go out with it */
type CloudflareRefreshResult = {status: 'refreshed'; session: CloudflareSession} | {status: 'skipped-newer-token'} | {status: 'reauth-required'};

let refreshPromise: Promise<CloudflareRefreshResult> | null = null;

/**
 * Cloudflare rotates the refresh token on every call, so two tabs refreshing at once each spend a token
 * the other still needs. Web Locks serialize the read-refresh-persist across the origin's tabs.
 */
function withCrossTabRefreshLock(callback: () => Promise<CloudflareRefreshResult>): Promise<CloudflareRefreshResult> {
    if (!navigator.locks) {
        return callback();
    }
    return navigator.locks.request('cloudflareSessionRefresh', callback);
}

async function refreshCloudflareSessionUnderLock(staleAccessToken: string): Promise<CloudflareRefreshResult> {
    const generation = sessionGeneration;
    const current = readCloudflareSession();
    if (!current?.refreshToken) {
        return {status: 'reauth-required'};
    }
    if (current.accessToken !== staleAccessToken) {
        return {status: 'skipped-newer-token'};
    }

    const submittedRefreshToken = current.refreshToken;
    try {
        const session = await refreshTokens(submittedRefreshToken);
        if (generation !== sessionGeneration) {
            return {status: 'reauth-required'};
        }
        // A sign-out in another tab and a finished round trip write without the lock. Saving over either would
        // bring back a session that was signed out, or replace a newer one with this pair
        if (readCloudflareSession()?.refreshToken === submittedRefreshToken) {
            saveCloudflareSession(session);
        }
        return {status: 'refreshed', session};
    } catch (error) {
        if (!(error instanceof OAuthError) || (error.code !== 'invalid_grant' && error.code !== 'invalid_response')) {
            throw error;
        }
        if (generation !== sessionGeneration) {
            return {status: 'reauth-required'};
        }
        if (readCloudflareSession()?.refreshToken !== submittedRefreshToken) {
            // Another tab already rotated the token this call submitted. The caller retries with the newer one
            return {status: 'skipped-newer-token'};
        }
        // Both codes mean the submitted token is spent (invalid_response = CF rotated but the new pair was
        // unreadable). Never delete the shared session here. Another tab may hold a working rotation.
        return {status: 'reauth-required'};
    }
}

function refreshCloudflareSession(staleAccessToken: string): Promise<CloudflareRefreshResult> {
    if (refreshPromise) {
        return refreshPromise;
    }

    refreshPromise = withCrossTabRefreshLock(() => refreshCloudflareSessionUnderLock(staleAccessToken)).finally(() => {
        refreshPromise = null;
    });
    return refreshPromise;
}

/**
 * Ends the Cloudflare session in every tab and stops an in-flight renewal or exchange in this tab from saving it back.
 * It lives outside Onyx, so no `Onyx.clear` reaches it, and every sign-out calls this next to its clear.
 */
function clearCloudflareSession() {
    resetSessionState();
    removeCloudflareSession();
}

export {
    CF_SIGN_IN_ABANDONED,
    redirectToCloudflareSignIn,
    clearCloudflareSession,
    exchangeCodeForCloudflareSession,
    getCloudflareCodeExchangeError,
    getPendingCloudflareCodeExchange,
    isSessionNearExpiry,
    refreshCloudflareSession,
};
