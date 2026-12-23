/**
 * On the host that serves both products, signing in and out happens on the Expensify Classic pages.
 * They own the browser's Expensify Classic session and the `experience` cookie, and send the user back to New Expensify when that's their product.
 */
import {isSharedProductHost, readCookie, writeSharedCookie} from '@libs/ExperienceCookie';
import Log from '@libs/Log';
import {getIsOffline} from '@libs/NetworkState';
import {hasSecureLinkKey} from '@libs/Url';

import CONST from '@src/CONST';
import ROUTES, {PUBLIC_SCREENS_ROUTES} from '@src/ROUTES';

import type {
    CanOpenClassicSignIn,
    ForgetClassicSignOut,
    NoteSignedInSession,
    OpenClassicSignIn,
    OpenClassicSignOutAfter,
    PreventClassicSignInDuring,
    TakeClassicSignInDestination,
} from './types';

// Long enough for the Classic sign-out page to load and end the Classic session, so other tabs don't open the sign-in page before that
const SIGN_OUT_PAGE_LOAD_MS = 30 * 1000;

// Stored while no tab has opened the Classic sign-out page yet, which can take any time, for example while offline
const SIGN_OUT_PENDING = 'pending';

// A tab opens the Classic sign-in page at most this many times within the window, so a sign-in that keeps coming back without a session can't loop
const MAX_SIGN_IN_PAGE_OPENINGS = 2;
const SIGN_IN_PAGE_OPENINGS_WINDOW_MS = 60 * 1000;

// The page keeps running until the browser loads the next one, so the first navigation has to stop later ones from replacing it
let isLeavingPage = false;

let isSignInRequested = false;

let isSigningOut = false;

// A sign-in can wait on an emailed code or an identity provider, so the destination has to outlive a slow one. An older destination belongs to a sign-in that was abandoned
const SIGN_IN_DESTINATION_MAX_AGE_MS = 60 * 60 * 1000;

// The destination is also kept in a cookie on the domain both products share. An Expensify Classic sign-in page served on this host clears session storage,
// and the cookie tells Classic that New Expensify asked for the sign-in, so Classic sends the account back here even when it uses Classic. Classic knows the cookie by this name.
const SIGN_IN_DESTINATION_COOKIE_NAME = 'newDotSignInDestination';

// Browsers send the cookie with page requests to the shared domain, and servers reject a request whose cookies are too long in total, so a long destination isn't kept in it
const MAX_SIGN_IN_DESTINATION_COOKIE_LENGTH = 2048;

// Home, the sign-in pages and the links that work without a session aren't pages to come back to after signing in
const FIRST_SEGMENTS_WITHOUT_DESTINATION = new Set(
    [...Object.values(PUBLIC_SCREENS_ROUTES), ROUTES.HOME, CONST.OLDDOT_URLS.SIGN_IN, ROUTES.SIGN_IN_MODAL].map((route) => route.split('/').at(0)?.toLowerCase()),
);

// React Navigation rewrites the URL of a signed-out page soon after it mounts, so the page the user opened is only known while the module loads
const loadedPath = `${window.location.pathname}${window.location.search}`;

// A page that has had a session was signed out by an expiry or another tab, which isn't a link the user opened to sign in
let hasHadSignedInSession = false;

type StoredSignInDestination = {
    path: string;
    storedAt: number;
};

function isSignInDestination(path: string): boolean {
    if (!path.startsWith('/') || hasSecureLinkKey(path)) {
        return false;
    }
    const firstSegment = path.slice(1).split(/[/?#]/).at(0)?.toLowerCase();
    return !FIRST_SEGMENTS_WITHOUT_DESTINATION.has(firstSegment);
}

function isStoredSignInDestination(value: unknown): value is StoredSignInDestination {
    return typeof value === 'object' && value !== null && 'path' in value && typeof value.path === 'string' && 'storedAt' in value && typeof value.storedAt === 'number';
}

function getValidSignInDestination(storedDestination: string): string | undefined {
    const parsedDestination: unknown = JSON.parse(storedDestination);
    if (!isStoredSignInDestination(parsedDestination)) {
        return undefined;
    }
    const {path, storedAt} = parsedDestination;
    const elapsed = Date.now() - storedAt;

    // A time in the future means the clock changed, so the entry says nothing about this sign-in
    if (elapsed < 0 || elapsed >= SIGN_IN_DESTINATION_MAX_AGE_MS || !isSignInDestination(path)) {
        return undefined;
    }
    return path;
}

function deleteSignInDestinationCookie() {
    writeSharedCookie(SIGN_IN_DESTINATION_COOKIE_NAME, '', 0);
}

/**
 * Reads the destination from the cookie and deletes the cookie, so Classic sends only one sign-in back here for it.
 * Only the page a sign-in returns to does this. Any other page can load in another tab while the sign-in is still waiting on Classic.
 */
function takeSignInDestinationCookie(): string | undefined {
    const encodedPath = readCookie(SIGN_IN_DESTINATION_COOKIE_NAME);
    if (encodedPath === undefined) {
        return undefined;
    }
    deleteSignInDestinationCookie();
    try {
        const path = decodeURIComponent(encodedPath);
        return isSignInDestination(path) ? path : undefined;
    } catch (error) {
        Log.hmmm('[ClassicSignIn] Unable to decode the page to open after signing in', {error});
        return undefined;
    }
}

/** Reads the destination the previous page of this tab stored and removes it, so it lives for one trip to the sign-in page and back */
function readStoredSignInDestination(): string | undefined {
    if (!isSharedProductHost()) {
        return undefined;
    }
    try {
        const storedDestination = window.sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION);
        window.sessionStorage.removeItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION);
        return storedDestination ? getValidSignInDestination(storedDestination) : undefined;
    } catch (error) {
        Log.hmmm('[ClassicSignIn] Unable to read the page to open after signing in', {error});
        return undefined;
    }
}

let signInDestination = readStoredSignInDestination();

function storeSignInDestination() {
    // The cookie holds the destination of the sign-in that started last, so an older one is deleted even when this sign-in doesn't write its own
    deleteSignInDestinationCookie();
    if (hasHadSignedInSession || !isSignInDestination(loadedPath)) {
        return;
    }
    const destination: StoredSignInDestination = {path: loadedPath, storedAt: Date.now()};
    try {
        window.sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION, JSON.stringify(destination));
    } catch (error) {
        Log.hmmm('[ClassicSignIn] Unable to remember the page to open after signing in', {error});
    }
    const encodedPath = encodeURIComponent(loadedPath);
    if (encodedPath.length > MAX_SIGN_IN_DESTINATION_COOKIE_LENGTH) {
        return;
    }
    writeSharedCookie(SIGN_IN_DESTINATION_COOKIE_NAME, encodedPath, SIGN_IN_DESTINATION_MAX_AGE_MS / CONST.MILLISECONDS_PER_SECOND);
}

function forgetSignInDestination() {
    try {
        window.sessionStorage.removeItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION);
    } catch (error) {
        Log.hmmm('[ClassicSignIn] Unable to forget the page to open after signing in', {error});
    }
    deleteSignInDestinationCookie();
}

/** Keeps the state of a sign out for the browser's other tabs and for this tab after a reload. Storage access throws in hardened browser configurations. */
function storeSignOut(value: string) {
    try {
        window.localStorage.setItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT, value);
    } catch (error) {
        Log.hmmm('[ClassicSignIn] Unable to tell other tabs about a sign out', {error});
    }
}

function getStoredSignOut(): string | null {
    try {
        return window.localStorage.getItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT);
    } catch {
        return null;
    }
}

/** Whether a sign out in this tab or any other hasn't opened the Classic sign-out page yet, or opened it too recently to have ended the Classic session */
function isSignOutUnfinished(): boolean {
    if (isSigningOut) {
        return true;
    }
    const signOut = getStoredSignOut();
    if (signOut === SIGN_OUT_PENDING) {
        return true;
    }
    if (!signOut) {
        return false;
    }
    const elapsed = Date.now() - Number(signOut);

    // A time in the future means the clock changed, so the mark says nothing about a sign out
    return elapsed >= 0 && elapsed < SIGN_OUT_PAGE_LOAD_MS;
}

/** The times this tab opened the Classic sign-in page within the window. Session storage keeps them across the page loads of one tab. */
function getRecentSignInPageOpenings(): number[] {
    const now = Date.now();
    const openings = window.sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_OPENED_AT) ?? '';
    return openings
        .split(',')
        .map(Number)
        .filter((openedAt) => {
            const elapsed = now - openedAt;
            return elapsed >= 0 && elapsed < SIGN_IN_PAGE_OPENINGS_WINDOW_MS;
        });
}

function recordSignInPageOpening() {
    try {
        const openings = [...getRecentSignInPageOpenings(), Date.now()];
        window.sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_OPENED_AT, openings.join(','));
    } catch (error) {
        Log.hmmm('[ClassicSignIn] Unable to record that the sign-in page opened', {error});
    }
}

function replacePage(path: string) {
    isLeavingPage = true;

    // The page is unloading, so the log is sent right away
    Log.info('[ClassicSignIn] Opening an Expensify Classic page', true, {path});
    window.location.replace(`${window.location.origin}/${path}`);
}

function openSignInPage() {
    recordSignInPageOpening();
    storeSignInDestination();
    replacePage(CONST.OLDDOT_URLS.SIGN_IN);
}

function openSignOutPage() {
    // The time starts the window in which sign-in requests open the sign-out page instead.
    // Later openings keep it, so a page that keeps coming back reaches the sign-in page and its opening limit.
    if (isSigningOut || getStoredSignOut() === SIGN_OUT_PENDING) {
        storeSignOut(String(Date.now()));
    }

    // The user signs out on the way, so a link they opened before belongs to the previous sign-in
    forgetSignInDestination();
    replacePage(CONST.OLDDOT_URLS.SIGN_OUT);
}

function openRequestedSignIn() {
    if (!isSignInRequested || isLeavingPage) {
        return;
    }

    // The Classic sign-in page signs a live Classic session back in, which would undo a sign out that hasn't reached Classic yet.
    // The sign-out page ends that session and then shows the sign-in page.
    if (isSignOutUnfinished()) {
        openSignOutPage();
        return;
    }
    openSignInPage();
}

// The browser can restore a page from the back/forward cache with the state it had while leaving, so the sign-in page has to be able to open again
window.addEventListener('pageshow', (event) => {
    if (!event.persisted) {
        return;
    }
    isLeavingPage = false;
    openRequestedSignIn();
});

const openClassicSignIn: OpenClassicSignIn = () => {
    if (!isSharedProductHost()) {
        return () => {};
    }
    isSignInRequested = true;
    openRequestedSignIn();
    return () => {
        isSignInRequested = false;
    };
};

const canOpenClassicSignIn: CanOpenClassicSignIn = () => {
    // A sign-in request during an unfinished sign out opens the sign-out page, which is never limited
    if (isSignOutUnfinished()) {
        return true;
    }

    let openingCount: number;
    try {
        openingCount = getRecentSignInPageOpenings().length;
    } catch {
        // The limit only stops a loop, so without storage the sign-in page can still open
        return true;
    }
    if (openingCount < MAX_SIGN_IN_PAGE_OPENINGS) {
        return true;
    }
    Log.hmmm('[ClassicSignIn] The sign-in page keeps coming back without a session, so the New Expensify sign-in form shows instead', {openingCount});
    return false;
};

const openClassicSignOutAfter: OpenClassicSignOutAfter = (cleanup) => {
    if (!isSharedProductHost()) {
        return;
    }
    isLeavingPage = true;
    isSigningOut = true;

    // The cleanup signs out every other tab, which would otherwise open the sign-in page while the Classic session is still alive.
    // The mark has no time limit, so a reload before the sign-out page opens doesn't forget the sign out.
    storeSignOut(SIGN_OUT_PENDING);

    const openSignOut = () => {
        // The page can't load offline, so the sign-in screen opens it once the connection is back
        if (getIsOffline()) {
            isLeavingPage = false;
            openRequestedSignIn();
            return;
        }
        openSignOutPage();
    };
    cleanup.then(openSignOut, openSignOut);
};

const preventClassicSignInDuring: PreventClassicSignInDuring = (navigation) => {
    isLeavingPage = true;
    navigation.catch((error: unknown) => {
        Log.hmmm('[ClassicSignIn] A sign out failed to open its page', {error});
        isLeavingPage = false;
        openRequestedSignIn();
    });
};

const forgetClassicSignOut: ForgetClassicSignOut = () => {
    if (!isSharedProductHost()) {
        return;
    }
    try {
        window.localStorage.removeItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT);
    } catch (error) {
        Log.hmmm('[ClassicSignIn] Unable to forget a sign out', {error});
    }
};

const noteSignedInSession: NoteSignedInSession = () => {
    hasHadSignedInSession = true;
};

const takeClassicSignInDestination: TakeClassicSignInDestination = () => {
    if (!isSharedProductHost()) {
        return undefined;
    }
    const cookieDestination = takeSignInDestinationCookie();

    // Session storage belongs to this tab, while the cookie holds the destination of the tab that left for the sign-in page last
    const destination = signInDestination ?? cookieDestination;
    signInDestination = undefined;
    return destination;
};

export {canOpenClassicSignIn, forgetClassicSignOut, noteSignedInSession, openClassicSignIn, openClassicSignOutAfter, preventClassicSignInDuring, takeClassicSignInDestination};
