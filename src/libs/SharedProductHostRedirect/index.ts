/**
 * A browser with the `experience` cookie uses the shared host. When it opens New Expensify on New Expensify's own host,
 * this moves the page to the same path on the shared host and carries the session over with a short-lived token.
 */
import {getCachedEnvironmentURL} from '@libs/Environment/Environment';
import {getSharedProductOrigin, hasSharedProductHostBrake, readExperienceCookie} from '@libs/ExperienceCookie';
import Log from '@libs/Log';
import {waitForIdle} from '@libs/Network/SequentialQueue';
import {getIsOffline} from '@libs/NetworkState';

import {getShortLivedAuthToken} from '@userActions/Link';
import {getAllIncludingOngoing as getAllPersistedRequests, waitForInitialization as waitForPersistedRequests} from '@userActions/PersistedRequests';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isAnonymousSessionSelector, isDelegateSessionSelector, isSupportalSessionSelector} from '@selectors/Session';
import Onyx from 'react-native-onyx';

import type {RedirectToSharedProductHost, ShouldRedirectToSharedProductHost} from './types';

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

type SessionWatch = {
    /** Resolves once the watch has seen the live session. From then on it gets each session value Onyx delivers, which is where the request takes its token from. */
    waitUntilWatching: () => Promise<void>;

    /** Whether every session seen so far was a signed in, ordinary session of the checked account */
    hasOnlySeenCheckedAccount: () => boolean;

    stop: () => void;
};

/**
 * The token request authenticates with whichever session is live when it is sent, and another tab can change that session through Onyx.
 * A renewed token for the same account is fine, but a Copilot session gets its own long-lived token back, so any other session seen while waiting means the token can't go into a URL.
 */
function watchSession(checkedSession: Session): SessionWatch {
    let hasOnlySeenCheckedAccount = true;
    let resolveWatching: () => void = () => {};
    const watching = new Promise<void>((resolve) => {
        resolveWatching = resolve;
    });

    // Uses connectWithoutView because this runs outside React and has to see each session value the request could be sent with, while a render only sees the latest one
    const connection = Onyx.connectWithoutView({
        key: ONYXKEYS.SESSION,
        callback: (liveSession: OnyxEntry<Session>) => {
            // Without an account ID on the checked session, no live session can be confirmed as the same account
            const isCheckedAccount = !!liveSession?.authToken && checkedSession.accountID !== undefined && liveSession.accountID === checkedSession.accountID;
            if (!isCheckedAccount || isSupportalSessionSelector(liveSession) || isDelegateSessionSelector(liveSession)) {
                hasOnlySeenCheckedAccount = false;
            }
            resolveWatching();
        },
    });

    return {
        waitUntilWatching: () => watching,
        hasOnlySeenCheckedAccount: () => hasOnlySeenCheckedAccount,
        stop: () => connection.unsubscribe(),
    };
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

/**
 * Checked before the token request and again before navigating with the token. Offline, the shared host may not open,
 * and leaving drops requests that haven't reached the server, including any queued while the token was fetched.
 */
function canLeaveWithToken(sessionWatch: SessionWatch): boolean {
    if (!sessionWatch.hasOnlySeenCheckedAccount()) {
        Log.info('[SharedProductHostRedirect] Staying on this host because the session changed');
        return false;
    }
    if (getIsOffline()) {
        Log.info('[SharedProductHostRedirect] Staying on this host while offline');
        return false;
    }
    if (getAllPersistedRequests().length > 0) {
        Log.info('[SharedProductHostRedirect] Staying on this host because queued requests have not been sent');
        return false;
    }
    return true;
}

/**
 * A token request that failed or timed out while online and in the same session points at the server, which is likely to fail again,
 * so the tab mark stops every reload from repeating it. Offline or after a session change, the next load can try again.
 */
function markTabAfterFailedTokenRequest(sessionWatch: SessionWatch) {
    if (navigator.onLine === false || !canLeaveWithToken(sessionWatch)) {
        return;
    }
    markRedirectInThisTab();
}

/**
 * The token is fetched only once the queue has drained, and only after the session watch has seen the live session the request is sent with.
 */
async function getShortLivedAuthTokenAfterQueue(sessionWatch: SessionWatch, hasTimedOut: () => boolean, onTokenRequested: () => void): Promise<string | undefined> {
    await waitForPersistedRequests();
    await waitForIdle();
    await sessionWatch.waitUntilWatching();
    if (hasTimedOut() || !canLeaveWithToken(sessionWatch)) {
        return undefined;
    }
    onTokenRequested();
    const shortLivedAuthToken = await getShortLivedAuthToken();
    if (!shortLivedAuthToken && !hasTimedOut()) {
        markTabAfterFailedTokenRequest(sessionWatch);
    }
    return shortLivedAuthToken;
}

/** Resolves to undefined after the timeout, so a slow queue or token request never holds startup */
function getShortLivedAuthTokenWithTimeout(sessionWatch: SessionWatch): Promise<string | undefined> {
    let timeoutID: ReturnType<typeof setTimeout> | undefined;
    let hasTimedOut = false;
    let hasRequestedToken = false;
    const timeout = new Promise<undefined>((resolve) => {
        timeoutID = setTimeout(() => {
            hasTimedOut = true;

            // A queue that is still draining is shorter on the next load, so only a slow token request marks the tab
            if (hasRequestedToken) {
                markTabAfterFailedTokenRequest(sessionWatch);
            }
            Log.hmmm('[SharedProductHostRedirect] Staying on this host because the queue or the short-lived token took too long');
            resolve(undefined);
        }, CONST.SHARED_PRODUCT_HOST_REDIRECT.TIMEOUT_MS);
    });
    return Promise.race([
        getShortLivedAuthTokenAfterQueue(
            sessionWatch,
            () => hasTimedOut,
            () => {
                hasRequestedToken = true;
            },
        ),
        timeout,
    ]).finally(() => clearTimeout(timeoutID));
}

const shouldRedirectToSharedProductHost: ShouldRedirectToSharedProductHost = () => {
    if (!isNewExpensifyOwnHost() || !readExperienceCookie()) {
        return false;
    }

    // The App learns its own network state only after startup, so the browser's flag is the one offline signal here.
    // Offline, the cached app on this host still opens, while the shared host may not.
    if (navigator.onLine === false) {
        Log.info('[SharedProductHostRedirect] Staying on this host while the browser is offline');
        return false;
    }
    if (hasSharedProductHostBrake()) {
        Log.info('[SharedProductHostRedirect] Staying on this host because the router asked this browser to stay off the shared host');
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

    // A /transition link carries its own token, and a signed out page needs no session, so both move as they are
    const isTransitionLink = pathname === `/${ROUTES.TRANSITION_BETWEEN_APPS}`;
    if (!session?.authToken || isAnonymousSessionSelector(session) || isTransitionLink) {
        // Marked right before leaving, so a tab stopped by a check above can try again on the next load
        if (!markRedirectInThisTab()) {
            return false;
        }
        Log.info('[SharedProductHostRedirect] Moving to the shared host without a token', false, {isTransitionLink});
        window.location.replace(`${origin}${pathname}${search}${hash}`);
        return true;
    }

    const sessionWatch = watchSession(session);
    try {
        // A token that arrives after the timeout is dropped here, because only the race's result can navigate
        const shortLivedAuthToken = await getShortLivedAuthTokenWithTimeout(sessionWatch);
        if (!shortLivedAuthToken) {
            Log.hmmm('[SharedProductHostRedirect] Staying on this host without a short-lived token');
            return false;
        }
        if (!canLeaveWithToken(sessionWatch) || !markRedirectInThisTab()) {
            return false;
        }

        Log.info('[SharedProductHostRedirect] Moving to the shared host with a short-lived token');
        window.location.replace(buildTransitionURL(origin, shortLivedAuthToken, session.email, `${pathname.slice(1)}${search}`));
        return true;
    } finally {
        sessionWatch.stop();
    }
};

export {shouldRedirectToSharedProductHost, redirectToSharedProductHost};
