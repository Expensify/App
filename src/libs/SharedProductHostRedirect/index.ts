/**
 * A browser with the `experience` cookie uses the shared host. When it opens New Expensify on New Expensify's own host,
 * this moves the page to the same path on the shared host and carries the session over with a short-lived token.
 */
import {getCachedEnvironmentURL} from '@libs/Environment/Environment';
import {getSharedProductOrigin, readExperienceCookie} from '@libs/ExperienceCookie';
import getPlaidOAuthReceivedRedirectURI from '@libs/getPlaidOAuthReceivedRedirectURI';
import Log from '@libs/Log';
import {getAccountID, getAuthToken, getAuthTokenType, getCredentials, hasReadRequiredDataFromStorage} from '@libs/Network/NetworkStore';
import {waitForIdle} from '@libs/Network/SequentialQueue';
import {getIsOffline} from '@libs/NetworkState';

import {getShortLivedAuthToken} from '@userActions/Link';
import {getAllIncludingOngoing as getAllPersistedRequests} from '@userActions/PersistedRequests';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Session} from '@src/types/onyx';

import {hasStartedSignInSelector} from '@selectors/Credentials';
import {isAnonymousSessionSelector, isDelegateSessionSelector, isSupportalSessionSelector} from '@selectors/Session';

import type {RedirectToSharedProductHost, ShouldRedirectToSharedProductHost} from './types';

// When the server cannot close a connection popup, it sends it to one of these pages, which only tell the user to close the window
const CONNECTION_COMPLETE_PATHS = new Set<string>([`/${ROUTES.CONNECTION_COMPLETE}`, `/${ROUTES.BANK_CONNECTION_COMPLETE}`]);

// A link that validates or unlinks a login. Expensify Classic serves the deeper paths, like the link that makes a login the primary one
const LOGIN_LINK_PATH = /^\/[uv]\/[^/]+\/[^/]+\/?$/;

function isNewExpensifyOwnHost(): boolean {
    return window.location.origin === new URL(getCachedEnvironmentURL()).origin;
}

/**
 * Whether this tab left for the shared host recently, or recently failed to get a token for it. A page that comes back to this host soon after leaving
 * means the shared host sent it here, and redirecting again would loop. Blocked storage counts as a recent mark, and a mark that isn't a timestamp is ignored.
 */
function hasRedirectedInThisTab(): boolean {
    try {
        const mark = sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT);
        return mark !== null && Date.now() - Number(mark) < CONST.SHARED_PRODUCT_HOST_REDIRECT.TAB_GUARD_DURATION_MS;
    } catch {
        return true;
    }
}

/** Marks this tab so it doesn't try again within the guard duration. Returns false when the mark can't be stored. */
function markRedirectInThisTab(): boolean {
    try {
        sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT, String(Date.now()));
        return true;
    } catch (error) {
        Log.hmmm('[SharedProductHostRedirect] Could not store the tab mark', {error: String(error)});
        return false;
    }
}

/**
 * Whether the live session is an ordinary session of the account that passed the checks.
 * The token request authenticates with the session NetworkStore holds when it is sent, and another tab can change that session through Onyx.
 * A renewed token for the same account is fine, but a Copilot session gets its own long-lived token back, so any other session means the token can't go into a URL.
 */
function isLiveSessionOfCheckedAccount(checkedSession: Session): boolean {
    const authTokenType = getAuthTokenType();
    const isCheckedAccount = !!getAuthToken() && getAccountID() === checkedSession.accountID;
    return isCheckedAccount && authTokenType !== CONST.AUTH_TOKEN_TYPES.SUPPORT && authTokenType !== CONST.AUTH_TOKEN_TYPES.DELEGATE;
}

function buildTransitionURL(origin: string, shortLivedAuthToken: string, email: string | undefined, exitTo: string): string {
    const params = new URLSearchParams({shortLivedAuthToken});
    if (email) {
        params.set('email', email);
    }
    if (exitTo) {
        params.set('exitTo', exitTo);
    }
    return `${origin}/${ROUTES.TRANSITION_BETWEEN_APPS}?${params.toString()}`;
}

/** Whether requests are still queued. Leaving drops them, because the queue is stored on this host and the shared host can't send it. */
function hasUnsentRequests(): boolean {
    if (getAllPersistedRequests().length === 0) {
        return false;
    }
    Log.info('[SharedProductHostRedirect] Staying on this host because queued requests have not been sent');
    return true;
}

/**
 * Checked before the token request and again before navigating with the token. Offline, the shared host may not open,
 * and leaving drops requests that haven't reached the server, including any queued while the token was fetched.
 */
function canLeaveWithToken(checkedSession: Session): boolean {
    if (!isLiveSessionOfCheckedAccount(checkedSession)) {
        Log.info('[SharedProductHostRedirect] Staying on this host because the session changed');
        return false;
    }
    if (getIsOffline()) {
        Log.info('[SharedProductHostRedirect] Staying on this host while offline');
        return false;
    }
    return !hasUnsentRequests();
}

/**
 * A token request that failed or timed out while online and in the same session points at the server, which is likely to fail again,
 * so the tab mark stops every reload from repeating it. Offline or after a session change, the next load can try again.
 */
function markTabAfterFailedTokenRequest(checkedSession: Session) {
    if (navigator.onLine === false || !canLeaveWithToken(checkedSession)) {
        return;
    }
    markRedirectInThisTab();
}

/**
 * Resolves to undefined once the timeout passes, so a slow queue or token request never holds startup.
 * onTimeout runs only when the timeout wins, and the timer is always cleared.
 */
function withTimeout<T>(promise: Promise<T>, onTimeout?: () => void): Promise<T | undefined> {
    let timeoutID: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<undefined>((resolve) => {
        timeoutID = setTimeout(() => {
            onTimeout?.();
            resolve(undefined);
        }, CONST.SHARED_PRODUCT_HOST_REDIRECT.TIMEOUT_MS);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutID));
}

/** Fetches the token once the queue has gone idle and the live session is still the checked one. The queue and the token request share one timeout. */
function getShortLivedAuthTokenWithTimeout(checkedSession: Session): Promise<string | undefined> {
    let hasTimedOut = false;
    let hasRequestedToken = false;

    const getShortLivedAuthTokenAfterQueue = async (): Promise<string | undefined> => {
        await waitForIdle();
        if (hasTimedOut || !canLeaveWithToken(checkedSession)) {
            return undefined;
        }
        hasRequestedToken = true;
        const shortLivedAuthToken = await getShortLivedAuthToken();
        if (!shortLivedAuthToken && !hasTimedOut) {
            markTabAfterFailedTokenRequest(checkedSession);
        }
        return shortLivedAuthToken;
    };

    return withTimeout(getShortLivedAuthTokenAfterQueue(), () => {
        hasTimedOut = true;

        // A queue that is still draining is shorter on the next load, so only a slow token request marks the tab
        if (hasRequestedToken) {
            markTabAfterFailedTokenRequest(checkedSession);
        }
        Log.hmmm('[SharedProductHostRedirect] Staying on this host because the queue or the short-lived token took too long');
    });
}

const shouldRedirectToSharedProductHost: ShouldRedirectToSharedProductHost = () => {
    const experience = readExperienceCookie();
    if (!isNewExpensifyOwnHost() || !experience) {
        return false;
    }
    const {pathname} = window.location;

    // The shared host would open the link in Expensify Classic, which can't complete a link made for New Expensify
    if (experience === CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC && LOGIN_LINK_PATH.test(pathname)) {
        Log.info('[SharedProductHostRedirect] Staying on this host to open a login link in New Expensify');
        return false;
    }

    // Plaid sends its OAuth return to this host, and Plaid Link has to resume the flow on the page it returned to
    if (getPlaidOAuthReceivedRedirectURI()) {
        Log.info('[SharedProductHostRedirect] Staying on this host for the Plaid OAuth return');
        return false;
    }

    // A connection popup has no state to carry over, so moving it would only load the same page again on the shared host
    if (CONNECTION_COMPLETE_PATHS.has(pathname)) {
        Log.info('[SharedProductHostRedirect] Staying on this host on a connection complete page');
        return false;
    }

    // The App learns its own network state only after startup, so the browser's flag is the one offline signal here.
    // Offline, the cached app on this host still opens, while the shared host may not.
    if (navigator.onLine === false) {
        Log.info('[SharedProductHostRedirect] Staying on this host while the browser is offline');
        return false;
    }
    if (hasRedirectedInThisTab()) {
        Log.hmmm('[SharedProductHostRedirect] Staying on this host because this tab recently left for the shared host or failed to get a token');
        return false;
    }
    return !!getSharedProductOrigin();
};

const redirectToSharedProductHost: RedirectToSharedProductHost = async (session) => {
    const origin = getSharedProductOrigin();
    if (!origin || !shouldRedirectToSharedProductHost()) {
        return false;
    }

    // OpenOldDotLink fails for Supportal and returns a Copilot session's long-lived token, which must not go into a URL
    if (isSupportalSessionSelector(session) || isDelegateSessionSelector(session)) {
        Log.info('[SharedProductHostRedirect] Staying on this host in a Supportal or Copilot session');
        return false;
    }

    // Offline, the shared host may not open, the queue can't drain and no token can be fetched
    if (getIsOffline()) {
        Log.info('[SharedProductHostRedirect] Staying on this host while offline');
        return false;
    }
    const {pathname, search, hash} = window.location;
    const isTransitionLink = pathname === `/${ROUTES.TRANSITION_BETWEEN_APPS}`;
    const isSignedIn = !!session?.authToken && !isAnonymousSessionSelector(session);

    // The shared host has its own storage, so a sign-in started here would start again there.
    // The credentials keep the login and validate code after a sign-in completes, so only a signed out page checks them, once NetworkStore has read them from storage.
    if (!isSignedIn) {
        await hasReadRequiredDataFromStorage();
        if (hasStartedSignInSelector(getCredentials() ?? undefined)) {
            Log.info('[SharedProductHostRedirect] Staying on this host while a sign-in is in progress');
            return false;
        }
    }

    // A /transition link carries its own token, and a signed out page needs no session, so both move as they are
    if (!isSignedIn || isTransitionLink) {
        // A signed in tab sends its queued requests first, and stays if the App went offline or some are still queued after the wait
        if (isSignedIn) {
            await withTimeout(waitForIdle());
            if (getIsOffline() || hasUnsentRequests()) {
                return false;
            }
        }

        // Marked right before leaving, so a tab stopped by a check above can try again on the next load
        if (!markRedirectInThisTab()) {
            return false;
        }
        Log.info('[SharedProductHostRedirect] Moving to the shared host without a token', false, {isTransitionLink});
        window.location.replace(`${origin}${pathname}${search}${hash}`);
        return true;
    }

    // A token that arrives after the timeout is dropped here, because only the race's result can navigate
    const shortLivedAuthToken = await getShortLivedAuthTokenWithTimeout(session);
    if (!shortLivedAuthToken) {
        Log.hmmm('[SharedProductHostRedirect] Staying on this host without a short-lived token');
        return false;
    }
    if (!canLeaveWithToken(session) || !markRedirectInThisTab()) {
        return false;
    }

    Log.info('[SharedProductHostRedirect] Moving to the shared host with a short-lived token');
    window.location.replace(buildTransitionURL(origin, shortLivedAuthToken, session.email, `${pathname.slice(1)}${search}`));
    return true;
};

export {shouldRedirectToSharedProductHost, redirectToSharedProductHost};
