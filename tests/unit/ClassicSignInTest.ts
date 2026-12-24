import * as NativeClassicSignIn from '@libs/ClassicSignIn/index.native';
import type * as WebClassicSignIn from '@libs/ClassicSignIn/index.web.ts';

import CONST from '@src/CONST';

import interceptWindowNavigation from '../utils/interceptWindowNavigation';

let mockIsSharedProductHost = true;

// Stands in for the cookies of the domain both products share
const mockSharedCookies = new Map<string, string>();
const mockSharedCookieMaxAges = new Map<string, number>();
jest.mock('@libs/ExperienceCookie', () => ({
    isSharedProductHost: () => mockIsSharedProductHost,
    readCookie: (name: string) => mockSharedCookies.get(name),
    writeSharedCookie: (name: string, value: string, maxAgeSeconds: number) => {
        if (maxAgeSeconds > 0) {
            mockSharedCookies.set(name, value);
            mockSharedCookieMaxAges.set(name, maxAgeSeconds);
            return;
        }
        mockSharedCookies.delete(name);
        mockSharedCookieMaxAges.delete(name);
    },
}));

let mockIsOffline = false;
jest.mock('@libs/NetworkState', () => ({
    getIsOffline: () => mockIsOffline,
}));

// Each isolated copy of the module gets its own Log mock, so they all report to one function
const mockHmmm = jest.fn<void, unknown[]>();
jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {info: jest.fn(), hmmm: (...args: unknown[]) => mockHmmm(...args)},
}));

const SIGN_IN_URL = 'https://expensify.com.dev/signin';
const SIGN_OUT_URL = 'https://expensify.com.dev/signout';
const ONE_MINUTE_MS = 60 * 1000;
const SIGN_OUT_PAGE_LOAD_MS = 30 * 1000;
const SIGN_IN_DESTINATION_MAX_AGE_MS = 60 * ONE_MINUTE_MS;
const SIGN_IN_DESTINATION_COOKIE_MAX_AGE_SECONDS = 60 * 60;
const REPORT_PATH = '/r/123';
const OTHER_REPORT_PATH = '/r/456';
const SIGN_IN_DESTINATION_COOKIE_NAME = 'newDotSignInDestination';
const MAX_SIGN_IN_DESTINATION_COOKIE_LENGTH = 2048;

/** Lets the cleanup promises settle */
async function waitForPromises() {
    await new Promise((resolve) => {
        setImmediate(resolve);
    });
}

/** Dispatches the event the browser fires when it shows the page, with `persisted` set when the page comes from the back/forward cache */
function showPage(persisted: boolean) {
    const event = new Event('pageshow');
    Object.defineProperty(event, 'persisted', {value: persisted});
    window.dispatchEvent(event);
}

/** The path of the destination stored for the next page load of this tab */
function getStoredDestinationPath(): string | null {
    const storedDestination = window.sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION);
    if (!storedDestination) {
        return null;
    }
    const parsedDestination: unknown = JSON.parse(storedDestination);
    if (typeof parsedDestination !== 'object' || parsedDestination === null || !('path' in parsedDestination) || typeof parsedDestination.path !== 'string') {
        return null;
    }
    return parsedDestination.path;
}

/** Stores a destination the way a page that left for the Classic sign-in page does */
function storeDestination(path: string, storedAt = Date.now()) {
    window.sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION, JSON.stringify({path, storedAt}));
}

/** Loads a page with the given path that opens the Classic sign-in page */
function openSignInPageFrom(path: string) {
    setDocumentURL(`https://expensify.com.dev${path}`);
    loadClassicSignIn().openClassicSignIn();
}

/** Loads the page that Classic returns the user to after signing in */
function loadTransitionPage() {
    setDocumentURL('https://expensify.com.dev/transition?shortLivedAuthToken=token&exitTo=%2F');
    return loadClassicSignIn();
}

/** Opens the Classic sign-in page from a freshly loaded page, the way each return to New Expensify does */
function openSignInPageFromNewPage() {
    loadClassicSignIn().openClassicSignIn();
}

const mockReplace = jest.fn<void, [string]>();
let realURL: string;
let restoreNavigation: () => void;
let addEventListenerSpy: jest.SpyInstance<void, Parameters<typeof window.addEventListener>>;

/** Loads a fresh copy of the web implementation, since the React Native preset resolves index.native.ts first and the module remembers that it's leaving the page */
function loadClassicSignIn() {
    let classicSignIn: typeof WebClassicSignIn | undefined;
    jest.isolateModules(() => {
        classicSignIn = jest.requireActual<typeof WebClassicSignIn>('@libs/ClassicSignIn/index.web.ts');
    });
    if (!classicSignIn) {
        throw new Error('ClassicSignIn failed to load');
    }
    return classicSignIn;
}

beforeEach(() => {
    mockIsSharedProductHost = true;
    mockIsOffline = false;
    mockReplace.mockClear();
    mockHmmm.mockClear();
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockSharedCookies.clear();
    mockSharedCookieMaxAges.clear();

    // Every copy of the module listens to the window, so the listeners are tracked and removed after each test
    addEventListenerSpy = jest.spyOn(window, 'addEventListener');
    realURL = window.location.href;
    setDocumentURL('https://expensify.com.dev/');
    restoreNavigation = interceptWindowNavigation({replace: mockReplace});
});

afterEach(() => {
    for (const [type, listener] of addEventListenerSpy.mock.calls) {
        window.removeEventListener(type, listener);
    }
    restoreNavigation();
    setDocumentURL(realURL);
    jest.restoreAllMocks();
});

describe('ClassicSignIn', () => {
    it('opens the Classic sign-in page on the shared product host', () => {
        // Given a page on the shared product host
        const {openClassicSignIn} = loadClassicSignIn();

        // When the Classic sign-in page is opened
        openClassicSignIn();

        // Then the page is replaced with the sign-in page of the same host
        expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
    });

    it('opens the Classic sign-in page only once', () => {
        // Given a page that already started opening the Classic sign-in page
        const {openClassicSignIn} = loadClassicSignIn();
        openClassicSignIn();

        // When it's opened again
        openClassicSignIn();

        // Then the page is replaced only once, since a second navigation would cancel the first
        expect(mockReplace).toHaveBeenCalledTimes(1);
    });

    it('opens the Classic sign-out page after the cleanup settles', async () => {
        // Given a cleanup that is still running
        const {openClassicSignOutAfter} = loadClassicSignIn();
        const cleanup = Promise.withResolvers<void>();

        // When the Classic sign-out page is requested
        openClassicSignOutAfter(cleanup.promise);

        // Then the page stays until the cleanup finishes, since leaving earlier would keep the local session
        expect(mockReplace).not.toHaveBeenCalled();

        cleanup.resolve();
        await waitForPromises();
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('opens the Classic sign-out page when the cleanup fails', async () => {
        // Given a cleanup that fails
        const {openClassicSignOutAfter} = loadClassicSignIn();

        // When the Classic sign-out page is requested
        openClassicSignOutAfter(Promise.reject(new Error('cleanup failed')));
        await waitForPromises();

        // Then the sign-out page still opens, so the Classic session ends
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('does not open the Classic sign-in page while signing out', async () => {
        // Given a sign out that waits for its cleanup
        const {openClassicSignIn, openClassicSignOutAfter} = loadClassicSignIn();
        openClassicSignOutAfter(Promise.resolve());

        // When the sign-in screen appears before the cleanup finishes
        openClassicSignIn();
        await waitForPromises();

        // Then only the sign-out page opens, since the sign-in page would sign the live Classic session back in
        expect(mockReplace).toHaveBeenCalledTimes(1);
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('opens the Classic sign-out page when another tab started signing out', () => {
        // Given another tab that just started signing out, which signs this tab out before the Classic session ends
        loadClassicSignIn().openClassicSignOutAfter(new Promise(() => {}));
        const {openClassicSignIn} = loadClassicSignIn();

        // When the sign-in screen of this tab appears
        openClassicSignIn();

        // Then this tab ends the Classic session too, instead of letting the sign-in page sign it back in
        expect(mockReplace).toHaveBeenCalledTimes(1);
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('keeps a sign out unfinished until a tab opens the Classic sign-out page', () => {
        // Given another tab that started signing out long ago and never opened the sign-out page
        loadClassicSignIn().openClassicSignOutAfter(new Promise(() => {}));
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 24 * 60 * ONE_MINUTE_MS);
        const {openClassicSignIn} = loadClassicSignIn();

        // When the sign-in screen of a freshly loaded tab appears
        openClassicSignIn();

        // Then the sign-out page opens, since the Classic session is still alive
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('stores the time the Classic sign-out page opened', async () => {
        // Given a sign out that waits for its cleanup
        const openedAt = Date.now();
        jest.spyOn(Date, 'now').mockReturnValue(openedAt);
        const cleanup = Promise.withResolvers<void>();
        loadClassicSignIn().openClassicSignOutAfter(cleanup.promise);
        expect(window.localStorage.getItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT)).not.toBe(String(openedAt));

        // When the sign-out page opens
        cleanup.resolve();
        await waitForPromises();

        // Then other tabs know when the page opened
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
        expect(window.localStorage.getItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT)).toBe(String(openedAt));
    });

    it('opens the Classic sign-out page while the sign-out page of another tab is still loading', async () => {
        // Given another tab that opened the sign-out page moments ago
        loadClassicSignIn().openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();
        mockReplace.mockClear();
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + SIGN_OUT_PAGE_LOAD_MS - 1000);
        const {openClassicSignIn} = loadClassicSignIn();

        // When the sign-in screen of this tab appears
        openClassicSignIn();

        // Then this tab opens the sign-out page too, since the Classic session may not have ended yet
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('keeps the time the sign-out page of another tab opened', () => {
        // Given another tab that opened the sign-out page 10 seconds ago
        const openedAt = Date.now() - 10 * 1000;
        window.localStorage.setItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT, String(openedAt));
        const {openClassicSignIn} = loadClassicSignIn();

        // When the sign-in screen of this tab appears
        openClassicSignIn();

        // Then this tab opens the sign-out page too, without extending the time other tabs wait for it
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
        expect(window.localStorage.getItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT)).toBe(String(openedAt));
    });

    it('stops opening the Classic sign-out page for a page that keeps coming back', async () => {
        // Given a sign out that opened the sign-out page
        const openedAt = Date.now();
        const now = jest.spyOn(Date, 'now').mockReturnValue(openedAt);
        loadClassicSignIn().openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();
        mockReplace.mockClear();

        // When the tab keeps landing back on the sign-in screen every 5 seconds
        const openedPages: string[] = [];
        for (let elapsed = 5 * 1000; elapsed <= SIGN_OUT_PAGE_LOAD_MS; elapsed += 5 * 1000) {
            now.mockReturnValue(openedAt + elapsed);
            loadClassicSignIn().openClassicSignIn();
            openedPages.push(mockReplace.mock.calls.at(-1)?.at(0) ?? '');
        }

        // Then it opens the sign-out page until the first opening is 30 seconds old, and the sign-in page from then on
        expect(openedPages).toEqual([SIGN_OUT_URL, SIGN_OUT_URL, SIGN_OUT_URL, SIGN_OUT_URL, SIGN_OUT_URL, SIGN_IN_URL]);
    });

    it('opens the Classic sign-in page once the sign-out page of another tab had time to load', async () => {
        // Given another tab that opened the sign-out page a while ago
        loadClassicSignIn().openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();
        mockReplace.mockClear();
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + SIGN_OUT_PAGE_LOAD_MS + 1000);
        const {openClassicSignIn} = loadClassicSignIn();

        // When the sign-in screen of this tab appears
        openClassicSignIn();

        // Then the sign-in page opens, so a live Classic session can sign the user in
        expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
    });

    it('waits for the connection before opening the Classic sign-out page', async () => {
        // Given a sign out that finishes its cleanup offline
        mockIsOffline = true;
        const {openClassicSignIn, openClassicSignOutAfter} = loadClassicSignIn();
        openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();

        // Then the page stays, since the browser would show its own error page
        expect(mockReplace).not.toHaveBeenCalled();

        // When the connection is back and the sign-in screen asks for the Classic sign-in page
        mockIsOffline = false;
        openClassicSignIn();

        // Then the sign-out page opens, since the Classic session is still alive
        expect(mockReplace).toHaveBeenCalledTimes(1);
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('opens the Classic sign-out page after a sign out that started offline and a reload', async () => {
        // Given a sign out that finished its cleanup offline
        mockIsOffline = true;
        loadClassicSignIn().openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();
        expect(mockReplace).not.toHaveBeenCalled();

        // When the page is reloaded much later and the sign-in screen appears once the connection is back
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + ONE_MINUTE_MS);
        const {openClassicSignIn} = loadClassicSignIn();
        mockIsOffline = false;
        openClassicSignIn();

        // Then the sign-out page opens, since the Classic session is still alive
        expect(mockReplace).toHaveBeenCalledTimes(1);
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('does not open the Classic sign-in page while another page is about to open', async () => {
        // Given a sign out that opens another page itself
        const {openClassicSignIn, preventClassicSignInDuring} = loadClassicSignIn();
        preventClassicSignInDuring(Promise.resolve());

        // When the sign-in screen appears
        openClassicSignIn();
        await waitForPromises();

        // Then the page stays for the other navigation
        expect(mockReplace).not.toHaveBeenCalled();
    });

    it('opens the Classic sign-in page when the other page fails to open', async () => {
        // Given a sign out whose own navigation fails while the sign-in screen is waiting
        const {openClassicSignIn, preventClassicSignInDuring} = loadClassicSignIn();
        preventClassicSignInDuring(Promise.reject(new Error('navigation failed')));
        openClassicSignIn();
        expect(mockReplace).not.toHaveBeenCalled();

        // When the failure is known
        await waitForPromises();

        // Then the sign-in page opens, so the user isn't left on an empty screen
        expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
    });

    it('does not open the Classic sign-in page once the request is withdrawn', async () => {
        // Given a sign-in screen that stopped waiting, for example because a sign-in started in New Expensify
        const {openClassicSignIn, preventClassicSignInDuring} = loadClassicSignIn();
        preventClassicSignInDuring(Promise.reject(new Error('navigation failed')));
        const withdraw = openClassicSignIn();
        withdraw();

        // When the other navigation fails
        await waitForPromises();

        // Then the page stays, since nothing asks for the sign-in page anymore
        expect(mockReplace).not.toHaveBeenCalled();
    });

    it('opens the Classic sign-in page when the browser restores the page from the back/forward cache', () => {
        // Given a sign-in screen waiting for another page that the user left with the back button
        const {openClassicSignIn, preventClassicSignInDuring} = loadClassicSignIn();
        preventClassicSignInDuring(new Promise(() => {}));
        openClassicSignIn();
        expect(mockReplace).not.toHaveBeenCalled();

        // When the browser restores the page from the back/forward cache
        showPage(true);

        // Then the sign-in page opens, so the user isn't left on the loading indicator
        expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
    });

    it('opens the Classic sign-out page when the browser restores the page during an unfinished sign out', () => {
        // Given a sign-in screen waiting for another page that the user left with the back button, while another tab signs out
        const {openClassicSignIn, preventClassicSignInDuring} = loadClassicSignIn();
        preventClassicSignInDuring(new Promise(() => {}));
        openClassicSignIn();
        loadClassicSignIn().openClassicSignOutAfter(new Promise(() => {}));

        // When the browser restores the page from the back/forward cache
        showPage(true);

        // Then the sign-out page opens, since the sign-in page would sign the live Classic session back in
        expect(mockReplace).toHaveBeenCalledTimes(1);
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('stays on the page when the browser shows it without restoring it', () => {
        // Given a sign-in screen waiting for another page
        const {openClassicSignIn, preventClassicSignInDuring} = loadClassicSignIn();
        preventClassicSignInDuring(new Promise(() => {}));
        openClassicSignIn();

        // When the browser shows a page that isn't restored from the back/forward cache
        showPage(false);

        // Then the page keeps waiting for the other navigation
        expect(mockReplace).not.toHaveBeenCalled();
    });

    it('allows opening the Classic sign-in page twice within a minute', () => {
        // Given a tab that opened the sign-in page once
        openSignInPageFromNewPage();

        // When the sign-in screen of the next page load checks the limit
        const {canOpenClassicSignIn} = loadClassicSignIn();

        // Then the sign-in page can open again
        expect(canOpenClassicSignIn()).toBe(true);
        expect(mockHmmm).not.toHaveBeenCalled();
    });

    it('refuses a third opening of the Classic sign-in page within a minute', () => {
        // Given a tab that opened the sign-in page twice and came back without a session each time
        openSignInPageFromNewPage();
        openSignInPageFromNewPage();

        // When the sign-in screen of the next page load checks the limit
        const {canOpenClassicSignIn} = loadClassicSignIn();

        // Then the sign-in page can't open, so the tab stops going around in a loop
        expect(canOpenClassicSignIn()).toBe(false);
        expect(mockHmmm).toHaveBeenCalledTimes(1);
    });

    it('allows opening the Classic sign-in page again after a minute', () => {
        // Given a tab that opened the sign-in page twice a minute ago
        openSignInPageFromNewPage();
        openSignInPageFromNewPage();
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + ONE_MINUTE_MS);

        // When the sign-in screen of the next page load checks the limit
        const {canOpenClassicSignIn} = loadClassicSignIn();

        // Then the sign-in page can open again
        expect(canOpenClassicSignIn()).toBe(true);
    });

    it('does not count openings of the Classic sign-out page', async () => {
        // Given a tab that opened the sign-out page twice
        loadClassicSignIn().openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();
        loadClassicSignIn().openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();
        expect(mockReplace).toHaveBeenCalledTimes(2);

        // When the sign-in screen checks the limit once the sign-out pages had time to load
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + SIGN_OUT_PAGE_LOAD_MS + 1000);
        const {canOpenClassicSignIn} = loadClassicSignIn();

        // Then the sign-in page can open
        expect(canOpenClassicSignIn()).toBe(true);
    });

    it('does not hold back a sign out that has not reached Classic yet', () => {
        // Given a tab that opened the sign-in page twice, and another tab that started signing out
        openSignInPageFromNewPage();
        openSignInPageFromNewPage();
        loadClassicSignIn().openClassicSignOutAfter(new Promise(() => {}));
        mockReplace.mockClear();

        // When the sign-in screen of the next page load checks the limit and asks for the sign-in page
        const {canOpenClassicSignIn, openClassicSignIn} = loadClassicSignIn();
        const canOpen = canOpenClassicSignIn();
        openClassicSignIn();

        // Then the request goes ahead and opens the sign-out page, which ends the Classic session
        expect(canOpen).toBe(true);
        expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
    });

    it('allows opening the Classic sign-in page when storage is unavailable', () => {
        // Given a tab that opened the sign-in page twice, in a browser whose storage now throws
        openSignInPageFromNewPage();
        openSignInPageFromNewPage();
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('Storage is disabled');
        });

        // When the sign-in screen of the next page load checks the limit
        const {canOpenClassicSignIn} = loadClassicSignIn();

        // Then the sign-in page can open, since the limit can't be known
        expect(canOpenClassicSignIn()).toBe(true);
    });

    it('opens the Classic sign-in page after a sign out that was forgotten', () => {
        // Given a sign out that never reached Classic, and a user who has signed in again since
        window.localStorage.setItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT, 'pending');
        loadClassicSignIn().forgetClassicSignOut();

        // When a later page asks for the Classic sign-in page
        openSignInPageFromNewPage();

        // Then the sign-in page opens, so the Classic session the user has by then stays
        expect(window.localStorage.getItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT)).toBeNull();
        expect(mockReplace).toHaveBeenCalledTimes(1);
        expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
    });

    it('forgets the time the Classic sign-out page opened', () => {
        // Given a sign-out page that opened a moment ago, and a user who has signed in again since
        window.localStorage.setItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT, String(Date.now()));
        loadClassicSignIn().forgetClassicSignOut();

        // When a later page asks for the Classic sign-in page
        openSignInPageFromNewPage();

        // Then the sign-in page opens instead of the sign-out page
        expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
    });

    it('keeps the sign out when storage is unavailable', () => {
        // Given a browser that blocks storage
        const {forgetClassicSignOut} = loadClassicSignIn();
        jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
            throw new Error('blocked');
        });

        // When the sign out is forgotten
        const forget = () => forgetClassicSignOut();

        // Then it doesn't throw, and the failure is logged
        expect(forget).not.toThrow();
        expect(mockHmmm).toHaveBeenCalledTimes(1);
    });

    it('does not forget a sign out on other hosts', () => {
        // Given a host that serves only New Expensify, with a mark left in storage
        mockIsSharedProductHost = false;
        window.localStorage.setItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT, 'pending');

        // When the sign out is forgotten
        loadClassicSignIn().forgetClassicSignOut();

        // Then storage stays untouched, since the Classic pages never open there
        expect(window.localStorage.getItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT)).toBe('pending');
    });

    it('does nothing on other hosts', async () => {
        // Given a page on a host that serves only New Expensify
        mockIsSharedProductHost = false;
        const {openClassicSignIn, openClassicSignOutAfter} = loadClassicSignIn();

        // When the Classic pages are requested
        openClassicSignIn();
        openClassicSignOutAfter(Promise.resolve());
        await waitForPromises();

        // Then the page stays and other tabs aren't told about a sign out
        expect(mockReplace).not.toHaveBeenCalled();
        expect(window.localStorage.getItem(CONST.LOCAL_STORAGE_KEYS.CLASSIC_SIGN_OUT)).toBeNull();
    });

    describe('sign-in destination', () => {
        it.each([REPORT_PATH, '/workspaces/ABC123/overview', '/settings/profile', '/search?q=type:expense%20status:outstanding'])(
            'remembers %s as the page to open after signing in',
            (path) => {
                // Given a signed-out page loaded with a link
                // When it opens the Classic sign-in page
                openSignInPageFrom(path);

                // Then the link is stored for the page Classic returns to, and in the cookie Classic reads, which lives as long as the stored link
                expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
                expect(getStoredDestinationPath()).toBe(path);
                expect(mockSharedCookies.get(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(encodeURIComponent(path));
                expect(mockSharedCookieMaxAges.get(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(SIGN_IN_DESTINATION_COOKIE_MAX_AGE_SECONDS);
            },
        );

        it('remembers the page the tab loaded with, not the URL navigation rewrote since', () => {
            // Given a page loaded with a report link whose URL was rewritten to the root once the sign-in screen mounted
            setDocumentURL(`https://expensify.com.dev${REPORT_PATH}`);
            const {openClassicSignIn} = loadClassicSignIn();
            setDocumentURL('https://expensify.com.dev/');

            // When it opens the Classic sign-in page
            openClassicSignIn();

            // Then the link the user opened is stored
            expect(getStoredDestinationPath()).toBe(REPORT_PATH);
        });

        it.each([
            '/',
            '/home',
            '/Home',
            '/transition?exitTo=%2F',
            '/signin',
            '/sign-in-modal',
            '/v/123/456789',
            '/u/123/456789',
            '/connection-complete',
            '/bank-connection-complete',
            '/sign-in-with-saml',
            `${REPORT_PATH}?secureKey=abc`,
            `${REPORT_PATH}?secureKe%79=abc`,
        ])('does not remember %s', (path) => {
            // Given a signed-out page loaded with Home, a public screen or a secure link
            // When it opens the Classic sign-in page
            openSignInPageFrom(path);

            // Then nothing is stored, so the sign-in lands where it does today
            expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
            expect(getStoredDestinationPath()).toBeNull();
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it('keeps a page that just fits the length limit in the cookie', () => {
            // Given a link that is exactly as long as the limit once it's encoded
            const pathStart = `${REPORT_PATH}?q=`;
            const path = `${pathStart}${'a'.repeat(MAX_SIGN_IN_DESTINATION_COOKIE_LENGTH - encodeURIComponent(pathStart).length)}`;

            // When its page opens the Classic sign-in page
            openSignInPageFrom(path);

            // Then the cookie holds the link
            expect(mockSharedCookies.get(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(encodeURIComponent(path));
        });

        it('keeps a page over the length limit only in session storage', () => {
            // Given a cookie left by a sign-in that was abandoned, and a link that is over the limit only once it's encoded
            mockSharedCookies.set(SIGN_IN_DESTINATION_COOKIE_NAME, encodeURIComponent(OTHER_REPORT_PATH));
            const path = `${REPORT_PATH}?q=${'%20'.repeat(MAX_SIGN_IN_DESTINATION_COOKIE_LENGTH / 4)}`;
            expect(path.length).toBeLessThan(MAX_SIGN_IN_DESTINATION_COOKIE_LENGTH);

            // When its page opens the Classic sign-in page
            openSignInPageFrom(path);

            // Then only this tab remembers the link, and the older cookie is gone so the sign-in doesn't end on the earlier page
            expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
            expect(getStoredDestinationPath()).toBe(path);
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it('does not remember the page once it has had a signed-in session', () => {
            // Given a page loaded with a report link whose session ended, for example by expiring
            setDocumentURL(`https://expensify.com.dev${REPORT_PATH}`);
            const {noteSignedInSession, openClassicSignIn} = loadClassicSignIn();
            noteSignedInSession();

            // When it opens the Classic sign-in page
            openClassicSignIn();

            // Then nothing is stored, since the user didn't open the link to sign in
            expect(getStoredDestinationPath()).toBeNull();
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it('does not remember the page on other hosts', () => {
            // Given a page on a host that serves only New Expensify
            mockIsSharedProductHost = false;

            // When it asks for the Classic sign-in page
            openSignInPageFrom(REPORT_PATH);

            // Then nothing is stored
            expect(getStoredDestinationPath()).toBeNull();
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it('returns the remembered page once after the sign-in brings the user back', () => {
            // Given a page that left for the Classic sign-in page from a report link
            openSignInPageFrom(REPORT_PATH);

            // When the page Classic returns to loads
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then the link is returned once and removed from storage right away
            expect(window.sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION)).toBeNull();
            expect(takeClassicSignInDestination()).toBe(REPORT_PATH);
            expect(takeClassicSignInDestination()).toBeUndefined();
        });

        it('returns the page from the cookie when the Classic sign-in page cleared session storage', () => {
            // Given a page that left for a Classic sign-in page on this host, which clears session storage
            openSignInPageFrom(REPORT_PATH);
            window.sessionStorage.clear();

            // When the page Classic returns to loads
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then the link comes from the cookie, which is deleted so Classic doesn't send a later sign-in back for it
            expect(takeClassicSignInDestination()).toBe(REPORT_PATH);
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
            expect(takeClassicSignInDestination()).toBeUndefined();
        });

        it('returns the page from the cookie after another tab loaded a page that does not sign in', () => {
            // Given a tab waiting on a Classic sign-in page on this host, which cleared session storage
            openSignInPageFrom(REPORT_PATH);
            window.sessionStorage.clear();

            // When another tab loads a public page, and the sign-in then brings the first tab back
            setDocumentURL('https://expensify.com.dev/bank-connection-complete');
            loadClassicSignIn();
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then the first tab still opens its link, since only the page a sign-in returns to takes the cookie
            expect(takeClassicSignInDestination()).toBe(REPORT_PATH);
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it('returns the page this tab remembered when the cookie holds the page of another tab', () => {
            // Given a tab that stored a report link, and another tab that left for the sign-in page later with another link
            storeDestination(REPORT_PATH);
            mockSharedCookies.set(SIGN_IN_DESTINATION_COOKIE_NAME, encodeURIComponent(OTHER_REPORT_PATH));

            // When the page Classic returns to loads in the first tab
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then the tab opens its own link, and the cookie is deleted so Classic doesn't send a later sign-in back for it
            expect(takeClassicSignInDestination()).toBe(REPORT_PATH);
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it.each([
            ['a sign-in page', encodeURIComponent('/signin')],
            ['a link with a secure key', encodeURIComponent(`${REPORT_PATH}?secureKey=abc`)],
            ['a link with a secure key whose name is encoded', encodeURIComponent(`${REPORT_PATH}?secureKe%79=abc`)],
            ['another site', encodeURIComponent('https://example.com/r/123')],
            ['a value that cannot be decoded', '%E0%A4%A'],
        ])('does not return %s from the cookie', (_, cookieValue) => {
            // Given a cookie whose value isn't a page to come back to
            mockSharedCookies.set(SIGN_IN_DESTINATION_COOKIE_NAME, cookieValue);

            // When the page Classic returns to loads
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then nothing opens and the cookie is deleted
            expect(takeClassicSignInDestination()).toBeUndefined();
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it('forgets the remembered page when a later sign-in starts from a page that is not remembered', () => {
            // Given a sign-in that was abandoned after storing a report link
            openSignInPageFrom(REPORT_PATH);

            // When the tab loads Home, which opens the sign-in page again, and then returns from that sign-in
            openSignInPageFrom('/');
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then the old link isn't opened, and the cookie is gone so Classic doesn't send the sign-in back for it
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
            expect(takeClassicSignInDestination()).toBeUndefined();
        });

        it('forgets the remembered page when it opens the Classic sign-out page', async () => {
            // Given a page that has a destination stored by the time it signs out
            setDocumentURL('https://expensify.com.dev/');
            const {openClassicSignOutAfter} = loadClassicSignIn();
            storeDestination(REPORT_PATH);
            mockSharedCookies.set(SIGN_IN_DESTINATION_COOKIE_NAME, encodeURIComponent(REPORT_PATH));

            // When it opens the Classic sign-out page
            openClassicSignOutAfter(Promise.resolve());
            await waitForPromises();

            // Then the destination is gone, since it belonged to the previous sign-in
            expect(mockReplace).toHaveBeenCalledWith(SIGN_OUT_URL);
            expect(getStoredDestinationPath()).toBeNull();
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(false);
        });

        it('does not return a page remembered an hour ago', () => {
            // Given a destination stored an hour ago
            storeDestination(REPORT_PATH, Date.now() - SIGN_IN_DESTINATION_MAX_AGE_MS);

            // When the page Classic returns to loads
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then it's treated as an abandoned sign-in
            expect(takeClassicSignInDestination()).toBeUndefined();
        });

        it('returns a page remembered just under an hour ago', () => {
            // Given a destination stored just under an hour ago
            storeDestination(REPORT_PATH, Date.now() - SIGN_IN_DESTINATION_MAX_AGE_MS + 1000);

            // When the page Classic returns to loads
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then it's returned
            expect(takeClassicSignInDestination()).toBe(REPORT_PATH);
        });

        it('does not return a page remembered in the future', () => {
            // Given a destination with a time in the future, since the clock changed
            storeDestination(REPORT_PATH, Date.now() + ONE_MINUTE_MS);

            // When the page Classic returns to loads
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then it isn't returned
            expect(takeClassicSignInDestination()).toBeUndefined();
        });

        it.each([
            ['not JSON', 'not json'],
            ['missing the time', JSON.stringify({path: REPORT_PATH})],
            ['a path that is not a destination', JSON.stringify({path: '/transition', storedAt: Date.now()})],
            ['a full URL', JSON.stringify({path: 'https://example.com/r/123', storedAt: Date.now()})],
        ])('does not return an entry that is %s', (_, storedDestination) => {
            // Given a corrupt entry
            window.sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION, storedDestination);

            // When the page Classic returns to loads
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then nothing is returned and the entry is gone
            expect(takeClassicSignInDestination()).toBeUndefined();
            expect(window.sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION)).toBeNull();
        });

        it('does not read the remembered page on other hosts', () => {
            // Given a stored destination on a host that serves only New Expensify
            mockIsSharedProductHost = false;
            storeDestination(REPORT_PATH);
            mockSharedCookies.set(SIGN_IN_DESTINATION_COOKIE_NAME, encodeURIComponent(REPORT_PATH));

            // When a page loads there
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then nothing is returned, and storage and the cookie stay untouched
            expect(takeClassicSignInDestination()).toBeUndefined();
            expect(getStoredDestinationPath()).toBe(REPORT_PATH);
            expect(mockSharedCookies.has(SIGN_IN_DESTINATION_COOKIE_NAME)).toBe(true);
        });

        it('returns the page from the cookie when storage is unavailable', () => {
            // Given a browser whose storage throws
            jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
                throw new Error('Storage is disabled');
            });
            jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new Error('Storage is disabled');
            });

            // When a page loaded with a report link opens the sign-in page and the page Classic returns to loads
            openSignInPageFrom(REPORT_PATH);
            const {takeClassicSignInDestination} = loadTransitionPage();

            // Then the sign-in page still opens and the link comes from the cookie
            expect(mockReplace).toHaveBeenCalledWith(SIGN_IN_URL);
            expect(takeClassicSignInDestination()).toBe(REPORT_PATH);
        });
    });

    it('does nothing in native apps', () => {
        // Given the native implementation of the module

        // When it is asked to open the Classic pages
        NativeClassicSignIn.openClassicSignIn();
        NativeClassicSignIn.openClassicSignOutAfter(Promise.resolve());
        NativeClassicSignIn.forgetClassicSignOut();
        NativeClassicSignIn.noteSignedInSession();

        // Then the page stays, and nothing limits the sign-in
        expect(mockReplace).not.toHaveBeenCalled();
        expect(NativeClassicSignIn.canOpenClassicSignIn()).toBe(true);
        expect(NativeClassicSignIn.takeClassicSignInDestination()).toBeUndefined();
    });
});
