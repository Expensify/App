import * as NetworkStore from '@libs/Network/NetworkStore';
import * as NativeSharedProductHostRedirect from '@libs/SharedProductHostRedirect/index.native';
import type * as WebSharedProductHostRedirect from '@libs/SharedProductHostRedirect/index.web.ts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Session} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import interceptWindowNavigation from '../utils/interceptWindowNavigation';

const OWN_HOST_ORIGIN = 'https://dev.new.expensify.com:8082';
const SHARED_ORIGIN = 'https://expensify.com.dev';

const mockGetShortLivedAuthToken = jest.fn<Promise<string | undefined>, []>();
const mockWaitForIdle = jest.fn<Promise<unknown>, unknown[]>();
let mockIsOffline = false;
let mockInMemoryRequests: unknown[] = [];

jest.mock('@src/CONFIG', () => {
    const actualConfig = jest.requireActual<{default: Record<string, unknown>}>('@src/CONFIG').default;
    return {__esModule: true, default: {...actualConfig, ENVIRONMENT: 'development'}};
});
jest.mock('@libs/Environment/Environment', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/Environment/Environment'),
    getCachedEnvironmentURL: () => 'https://dev.new.expensify.com:8082',
}));

// The React Native preset resolves index.native.ts first, so the web implementations are loaded by their file names
jest.mock('@libs/ExperienceCookie', () => jest.requireActual<Record<string, unknown>>('@libs/ExperienceCookie/index.web.ts'));
jest.mock('@libs/getPlaidOAuthReceivedRedirectURI', () => jest.requireActual<Record<string, unknown>>('@libs/getPlaidOAuthReceivedRedirectURI/index.web.ts'));
jest.mock('@userActions/Link', () => ({getShortLivedAuthToken: () => mockGetShortLivedAuthToken()}));
jest.mock('@libs/Network/SequentialQueue', () => ({waitForIdle: () => mockWaitForIdle()}));
jest.mock('@libs/NetworkState', () => ({getIsOffline: () => mockIsOffline}));
jest.mock('@userActions/PersistedRequests', () => ({getAllIncludingOngoing: () => mockInMemoryRequests}));
jest.mock('@libs/Log', () => ({__esModule: true, default: {info: jest.fn(), hmmm: jest.fn()}}));

const {shouldRedirectToSharedProductHost, redirectToSharedProductHost} = jest.requireActual<typeof WebSharedProductHostRedirect>('@libs/SharedProductHostRedirect/index.web.ts');

const SIGNED_IN_SESSION: Session = {authToken: 'authToken', email: 'user+beta@example.com', accountID: 1};
const EXPERIENCE_VALUES = [CONST.EXPERIENCE_COOKIE.VALUES.NEW, CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC];

const mockReplace = jest.fn<void, [string]>();
let realURL: string;
let restoreNavigation: () => void;
let cookieGetter: jest.SpyInstance<string, []>;

function arrangeLocation(href: string) {
    setDocumentURL(href);
}

function arrangeCookies(cookies: string) {
    cookieGetter.mockReturnValue(cookies);
}

function arrangeBrowserOffline() {
    jest.spyOn(Navigator.prototype, 'onLine', 'get').mockReturnValue(false);
}

function getNavigatedURL(): URL {
    return new URL(mockReplace.mock.calls.at(0)?.at(0) ?? '');
}

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

beforeEach(async () => {
    jest.clearAllMocks();
    await Onyx.set(ONYXKEYS.SESSION, SIGNED_IN_SESSION);
    await Onyx.set(ONYXKEYS.CREDENTIALS, {});
    realURL = window.location.href;
    restoreNavigation = interceptWindowNavigation({replace: mockReplace});
    cookieGetter = jest.spyOn(Document.prototype, 'cookie', 'get');
    sessionStorage.clear();
    mockIsOffline = false;
    mockInMemoryRequests = [];
    mockWaitForIdle.mockResolvedValue(undefined);
    mockGetShortLivedAuthToken.mockResolvedValue('short+lived/token');
    arrangeLocation(`${OWN_HOST_ORIGIN}/r/123?foo=bar#hash`);
    arrangeCookies('other=1; experience=new');
});

afterEach(() => {
    jest.useRealTimers();
    cookieGetter.mockRestore();
    jest.restoreAllMocks();
    restoreNavigation();
    setDocumentURL(realURL);
});

describe('SharedProductHostRedirect', () => {
    describe('shouldRedirectToSharedProductHost', () => {
        it.each(EXPERIENCE_VALUES)('redirects on the New Expensify host with experience=%s', (value) => {
            // Given a page on New Expensify's own host in a browser with either experience value
            arrangeCookies(`experience=${value}`);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it redirects, since the cookie marks a browser that uses the shared host whichever product it prefers
            expect(shouldRedirect).toBe(true);
        });

        it.each([
            ['no experience cookie', 'other=1'],
            ['an unknown experience value', 'experience=foo'],
            ['an empty experience value', 'experience='],
        ])('stays with %s', (_, cookies) => {
            // Given a browser without a valid experience cookie
            arrangeCookies(cookies);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because only browsers with the cookie use the shared host
            expect(shouldRedirect).toBe(false);
        });

        it.each([
            ['the shared host', `${SHARED_ORIGIN}/r/123`],
            ['another port of the New Expensify host', 'https://dev.new.expensify.com:8083/r/123'],
            ['an unrelated host', 'http://localhost/r/123'],
        ])('stays on %s', (_, href) => {
            // Given a page on a host other than New Expensify's own host
            arrangeLocation(href);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because only New Expensify's own host moves pages
            expect(shouldRedirect).toBe(false);
        });

        it('stays on the page Plaid returns to after OAuth', () => {
            // Given the page Plaid sends the user back to after the bank's OAuth step
            arrangeLocation(`${OWN_HOST_ORIGIN}/bank-account/new?oauth_state_id=abc`);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because Plaid Link resumes the flow only on the origin that opened it
            expect(shouldRedirect).toBe(false);
        });

        it.each([`/${ROUTES.CONNECTION_COMPLETE}`, `/${ROUTES.BANK_CONNECTION_COMPLETE}`])('stays on the connection complete page %s', (path) => {
            // Given a connection popup that the server sent to its last page on New Expensify's own host
            arrangeLocation(`${OWN_HOST_ORIGIN}${path}`);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because the page only tells the user to close the window and has nothing to move
            expect(shouldRedirect).toBe(false);
        });

        it.each(['/v/123/456789?exitTo=%2Fr%2F123', '/u/123/456789'])('stays on the login link %s with experience=classic', (path) => {
            // Given a link that validates or unlinks a login, in a browser whose account uses Expensify Classic
            arrangeLocation(`${OWN_HOST_ORIGIN}${path}`);
            arrangeCookies(`experience=${CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC}`);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because the shared host would open the link in Classic, which can't complete it
            expect(shouldRedirect).toBe(false);
        });

        it.each(['/v/123/456789?exitTo=%2Fr%2F123', '/u/123/456789'])('redirects from the login link %s with experience=new', (path) => {
            // Given a link that validates or unlinks a login, in a browser whose account uses New Expensify
            arrangeLocation(`${OWN_HOST_ORIGIN}${path}`);
            arrangeCookies(`experience=${CONST.EXPERIENCE_COOKIE.VALUES.NEW}`);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it redirects, since the shared host opens the link in New Expensify
            expect(shouldRedirect).toBe(true);
        });

        it.each(['/verify-account', '/v/123/456789/primary', '/v/123'])('redirects from %s, which only starts like a login link, with experience=classic', (path) => {
            // Given a page that isn't a login link New Expensify completes, like the make-primary link that Classic serves
            arrangeLocation(`${OWN_HOST_ORIGIN}${path}`);
            arrangeCookies(`experience=${CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC}`);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it redirects, because only the login links stay
            expect(shouldRedirect).toBe(true);
        });

        it('redirects from a page whose path only starts like a connection complete page', () => {
            // Given a page whose path has more segments after the connection complete route
            arrangeLocation(`${OWN_HOST_ORIGIN}/${ROUTES.CONNECTION_COMPLETE}/other`);

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it redirects, because only the two pages that end a connection popup stay
            expect(shouldRedirect).toBe(true);
        });

        it('stays while the browser is offline', () => {
            // Given a browser that reports it has no network
            arrangeBrowserOffline();

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because the shared host can't load while the cached app on this host can
            expect(shouldRedirect).toBe(false);
        });

        it('stays when this tab redirected within the guard duration', () => {
            // Given this tab left for the shared host shortly before
            sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT, String(Date.now() - CONST.SHARED_PRODUCT_HOST_REDIRECT.TAB_GUARD_DURATION_MS + 1000));

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because the shared host sent the page back and redirecting again would loop
            expect(shouldRedirect).toBe(false);
        });

        it('redirects again once the guard duration has passed', () => {
            // Given this tab left for the shared host long ago
            sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT, String(Date.now() - CONST.SHARED_PRODUCT_HOST_REDIRECT.TAB_GUARD_DURATION_MS - 1));

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it redirects, because an old mark doesn't mean a loop
            expect(shouldRedirect).toBe(true);
        });

        it('redirects when the tab mark is not a timestamp and replaces it', async () => {
            // Given a tab mark that isn't a timestamp
            sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT, 'abc');

            // When a signed out page redirects
            const redirect = redirectToSharedProductHost(undefined);

            // Then it moves and stores a timestamp, so a page sent back still stays
            await expect(redirect).resolves.toBe(true);
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toMatch(/^\d+$/);
            expect(shouldRedirectToSharedProductHost()).toBe(false);
        });

        it('stays when sessionStorage throws', () => {
            // Given sessionStorage can't be read
            jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
                throw new Error('blocked');
            });

            // When startup asks whether to redirect
            const shouldRedirect = shouldRedirectToSharedProductHost();

            // Then it stays, because without the tab mark a loop can't be ruled out
            expect(shouldRedirect).toBe(false);
        });

        it('never redirects on native', async () => {
            // Given the native implementation

            // When startup asks whether to redirect and tries to redirect
            const shouldRedirect = NativeSharedProductHostRedirect.shouldRedirectToSharedProductHost();
            const redirect = NativeSharedProductHostRedirect.redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then nothing moves, because native apps don't run on a web host
            expect(shouldRedirect).toBe(false);
            await expect(redirect).resolves.toBe(false);
        });
    });

    describe('redirectToSharedProductHost', () => {
        it.each(EXPERIENCE_VALUES)('moves a signed out page to the same path on the shared host with experience=%s', async (value) => {
            // Given a signed out page in a browser with either experience value
            arrangeCookies(`experience=${value}`);

            // When the page redirects
            const redirect = redirectToSharedProductHost(undefined);

            // Then it moves as it is, because there is no session to carry over
            await expect(redirect).resolves.toBe(true);
            expect(mockReplace).toHaveBeenCalledWith(`${SHARED_ORIGIN}/r/123?foo=bar#hash`);
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).not.toBeNull();
        });

        it('moves an anonymous session without a token', async () => {
            // Given an anonymous session used to view a public room
            const session: Session = {authToken: 'anon', authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS};

            // When the page redirects
            const redirect = redirectToSharedProductHost(session);

            // Then it moves as it is, because an anonymous session has no account to carry over
            await expect(redirect).resolves.toBe(true);
            expect(mockReplace).toHaveBeenCalledWith(`${SHARED_ORIGIN}/r/123?foo=bar#hash`);
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
        });

        it('forwards a /transition link as it is', async () => {
            // Given a /transition link that already carries its own token
            arrangeLocation(`${OWN_HOST_ORIGIN}/transition?shortLivedAuthToken=abc&email=a%40b.com&exitTo=r%2F1`);

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then the link moves unchanged and no second token is fetched
            await expect(redirect).resolves.toBe(true);
            expect(mockReplace).toHaveBeenCalledWith(`${SHARED_ORIGIN}/transition?shortLivedAuthToken=abc&email=a%40b.com&exitTo=r%2F1`);
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
        });

        it.each([
            ['a page', `${OWN_HOST_ORIGIN}/r/123`],
            ['a SAML /transition return', `${OWN_HOST_ORIGIN}/transition?isSAML=true&shortLivedAuthToken=abc&email=a%40b.com`],
        ])('keeps %s here while a sign-in is in progress on a signed out page', async (_, href) => {
            // Given a signed out page whose sign-in started on this host
            arrangeLocation(href);
            await Onyx.set(ONYXKEYS.CREDENTIALS, {login: 'user@example.com'});

            // When the page redirects
            const redirect = redirectToSharedProductHost(undefined);

            // Then it stays without marking the tab, because the shared host has its own storage and the sign-in would start again there
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toBeNull();
        });

        it('waits for the stored credentials before a signed out page decides', async () => {
            // Given a signed out page whose credentials haven't been read from storage yet
            let resolveStorageRead: (value?: unknown) => void = () => {};
            jest.spyOn(NetworkStore, 'hasReadRequiredDataFromStorage').mockReturnValue(
                new Promise((resolve) => {
                    resolveStorageRead = resolve;
                }),
            );
            const getCredentials = jest.spyOn(NetworkStore, 'getCredentials').mockReturnValue(undefined);

            // When the page redirects and storage then yields a sign-in at the validate code step
            const redirect = redirectToSharedProductHost(undefined);
            getCredentials.mockReturnValue({validateCode: '123456'});
            resolveStorageRead();

            // Then it stays, because it decided with the stored credentials
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
        });

        it('moves a signed in page through /transition even though its sign-in left credentials behind', async () => {
            // Given a signed in page whose credentials still hold the validate code from signing in
            await Onyx.set(ONYXKEYS.CREDENTIALS, {validateCode: '123456'});

            // When the page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it moves with a token, because the sign-in is complete
            await expect(redirect).resolves.toBe(true);
            expect(mockGetShortLivedAuthToken).toHaveBeenCalled();
            expect(getNavigatedURL().pathname).toBe('/transition');
        });

        it('moves a signed out page even while requests are queued', async () => {
            // Given a signed out page with a request left in the queue
            mockInMemoryRequests = [{command: 'AddComment'}];

            // When the page redirects
            const redirect = redirectToSharedProductHost(undefined);

            // Then it moves, because the queue holds nothing of a signed in account
            await expect(redirect).resolves.toBe(true);
            expect(mockReplace).toHaveBeenCalledWith(`${SHARED_ORIGIN}/r/123?foo=bar#hash`);
        });

        it('forwards a signed in /transition link once the queue has drained', async () => {
            // Given a /transition link opened in a signed in tab whose queued write is sent while the page waits
            arrangeLocation(`${OWN_HOST_ORIGIN}/transition?shortLivedAuthToken=abc`);
            mockInMemoryRequests = [{command: 'AddComment'}];
            mockWaitForIdle.mockImplementation(() => {
                mockInMemoryRequests = [];
                return Promise.resolve();
            });

            // When the page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then the link moves unchanged, because nothing is left behind
            await expect(redirect).resolves.toBe(true);
            expect(mockReplace).toHaveBeenCalledWith(`${SHARED_ORIGIN}/transition?shortLivedAuthToken=abc`);
        });

        it('keeps a signed in /transition link here when the queue does not drain before the timeout', async () => {
            // Given a /transition link opened in a signed in tab whose queue never goes idle
            jest.useFakeTimers();
            arrangeLocation(`${OWN_HOST_ORIGIN}/transition?shortLivedAuthToken=abc`);
            mockInMemoryRequests = [{command: 'AddComment'}];
            mockWaitForIdle.mockReturnValue(new Promise(() => {}));

            // When the page redirects and the timeout passes
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);
            await jest.advanceTimersByTimeAsync(CONST.SHARED_PRODUCT_HOST_REDIRECT.TIMEOUT_MS);

            // Then it stays without marking the tab, so a slow queue never holds startup and the next load can try again
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(shouldRedirectToSharedProductHost()).toBe(true);
        });

        it('keeps a signed in /transition link here while requests are queued', async () => {
            // Given a /transition link opened in a signed in tab with a write that hasn't been sent
            arrangeLocation(`${OWN_HOST_ORIGIN}/transition?shortLivedAuthToken=abc`);
            mockInMemoryRequests = [{command: 'AddComment'}];

            // When the page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays without marking the tab, because leaving would drop the write, and the next load can try again
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(shouldRedirectToSharedProductHost()).toBe(true);
        });

        it.each(EXPERIENCE_VALUES)('waits for the write queue, then moves a signed in page through /transition with experience=%s', async (value) => {
            // Given a signed in page in a browser with either experience value
            arrangeCookies(`experience=${value}`);

            // When the page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then the token is fetched after the queue drains, and the page moves through /transition to the same path
            await expect(redirect).resolves.toBe(true);
            expect(mockWaitForIdle.mock.invocationCallOrder.at(0)).toBeLessThan(mockGetShortLivedAuthToken.mock.invocationCallOrder.at(0) ?? 0);
            const url = getNavigatedURL();
            expect(url.origin + url.pathname).toBe(`${SHARED_ORIGIN}/transition`);
            expect(url.searchParams.get('shortLivedAuthToken')).toBe('short+lived/token');
            expect(url.searchParams.get('email')).toBe('user+beta@example.com');
            expect(url.searchParams.get('exitTo')).toBe('r/123?foo=bar');
        });

        it('leaves out exitTo for the root path', async () => {
            // Given a signed in page at the root path
            arrangeLocation(`${OWN_HOST_ORIGIN}/`);

            // When the page redirects
            await redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then the transition URL has no exitTo, so the shared host opens its default page
            expect(getNavigatedURL().searchParams.has('exitTo')).toBe(false);
        });

        it.each([
            ['no token', undefined],
            ['an empty token', ''],
        ])('stays when the token request returns %s and does not retry in this tab', async (_, token) => {
            // Given the token request returns no usable token
            mockGetShortLivedAuthToken.mockResolvedValue(token);

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays, and the tab mark stops a retry on every reload
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(shouldRedirectToSharedProductHost()).toBe(false);
        });

        it('stays when queued requests remain after waiting', async () => {
            // Given a write that is still queued after the queue went idle
            mockInMemoryRequests = [{command: 'AddComment'}];

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays without a token, because leaving would drop the write, and the next load can try again
            await expect(redirect).resolves.toBe(false);
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
            expect(mockReplace).not.toHaveBeenCalled();
            expect(shouldRedirectToSharedProductHost()).toBe(true);
        });

        it('stays when a request is queued while the token is fetched', async () => {
            // Given a write that enters the queue while the token request is in flight
            mockGetShortLivedAuthToken.mockImplementation(() => {
                mockInMemoryRequests = [{command: 'AddComment'}];
                return Promise.resolve('short+lived/token');
            });

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays, because leaving would drop the write
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
        });

        it('stays when the App goes offline while the token is fetched', async () => {
            // Given the App loses the network after the token request is sent, and the response still arrives
            mockGetShortLivedAuthToken.mockImplementation(() => {
                mockIsOffline = true;
                return Promise.resolve('short+lived/token');
            });

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays, because the shared host may not open offline
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
        });

        it.each([
            ['a signed out page', undefined, `${OWN_HOST_ORIGIN}/r/123`],
            ['an anonymous session', {authToken: 'anon', authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS}, `${OWN_HOST_ORIGIN}/r/123`],
            ['a /transition link', SIGNED_IN_SESSION, `${OWN_HOST_ORIGIN}/transition?shortLivedAuthToken=abc`],
            ['a signed in page', SIGNED_IN_SESSION, `${OWN_HOST_ORIGIN}/r/123`],
        ])('stays with %s while the App is offline', async (_, session: Session | undefined, href) => {
            // Given the App knows it is offline while the browser still reports a network
            arrangeLocation(href);
            mockIsOffline = true;

            // When the page redirects
            const redirect = redirectToSharedProductHost(session);

            // Then it stays without waiting for the queue or marking the tab, so the redirect can happen once the App is back online
            await expect(redirect).resolves.toBe(false);
            expect(mockWaitForIdle).not.toHaveBeenCalled();
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
            expect(mockReplace).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toBeNull();
        });

        it.each([
            ['a signed out page', undefined, `${OWN_HOST_ORIGIN}/r/123`],
            ['an anonymous session', {authToken: 'anon', authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS}, `${OWN_HOST_ORIGIN}/r/123`],
            ['a /transition link', SIGNED_IN_SESSION, `${OWN_HOST_ORIGIN}/transition?shortLivedAuthToken=abc`],
            ['a signed in page', SIGNED_IN_SESSION, `${OWN_HOST_ORIGIN}/r/123`],
        ])('stays with %s while the browser is offline', async (_, session: Session | undefined, href) => {
            // Given a browser that reports it has no network before the App knows its own network state
            arrangeLocation(href);
            arrangeBrowserOffline();

            // When the page redirects
            const redirect = redirectToSharedProductHost(session);

            // Then it stays on the cached app here without marking the tab, so the redirect can happen once the browser is back online
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toBeNull();
        });

        it('moves a signed in page when the auth token is renewed for the same account while the token is fetched', async () => {
            // Given the stored auth token has expired, so the token request reauthenticates the same account and is sent again
            mockGetShortLivedAuthToken.mockImplementation(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'renewedAuthToken'});
                return 'short+lived/token';
            });

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it still moves, because a renewed token belongs to the account that passed the checks
            await expect(redirect).resolves.toBe(true);
            expect(getNavigatedURL().searchParams.get('shortLivedAuthToken')).toBe('short+lived/token');
        });

        it('does not request a token when the live session is already a Copilot session', async () => {
            // Given the live session became a Copilot session after the page captured its session
            await Onyx.set(ONYXKEYS.SESSION, {...SIGNED_IN_SESSION, authToken: 'delegateAuthToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE});

            // When a page redirects with the session it captured earlier
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays without sending the request, since the server would answer with the Copilot session's long-lived token
            await expect(redirect).resolves.toBe(false);
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
        });

        it('stays when the checked session has no account ID', async () => {
            // Given a session without an account ID, which can't be told apart from another account's
            const session: Session = {authToken: 'authToken', email: 'user+beta@example.com'};
            await Onyx.set(ONYXKEYS.SESSION, session);

            // When the page redirects
            const redirect = redirectToSharedProductHost(session);

            // Then it stays, because the account behind the token can't be confirmed
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
        });

        it.each([
            ['another account signed in', {authToken: 'otherAuthToken', email: 'other@example.com', accountID: 2}],
            ['the session became a Copilot session', {...SIGNED_IN_SESSION, authToken: 'delegateAuthToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE}],
            ['the session became a Supportal session', {...SIGNED_IN_SESSION, authToken: 'supportAuthToken', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT}],
            ['the session signed out', {}],
            ['the session lost its auth token', {...SIGNED_IN_SESSION, authToken: undefined}],
        ])('stays when %s while the token was fetched', async (_, liveSession: Session) => {
            // Given the session changes in another tab while the token request is in flight
            mockGetShortLivedAuthToken.mockImplementation(async () => {
                await Onyx.set(ONYXKEYS.SESSION, liveSession);
                return 'short+lived/token';
            });

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays, because the token may belong to a session that never passed the checks, and the next load can try again
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toBeNull();
        });

        it('stays when the queue does not drain before the timeout', async () => {
            // Given a queue that never goes idle
            jest.useFakeTimers();
            mockWaitForIdle.mockReturnValue(new Promise(() => {}));

            // When a signed in page redirects and the timeout passes
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);
            jest.advanceTimersByTime(CONST.SHARED_PRODUCT_HOST_REDIRECT.TIMEOUT_MS);

            // Then it stays, so a slow queue never holds startup, and the next load can try again with a shorter queue
            await expect(redirect).resolves.toBe(false);
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
            expect(mockReplace).not.toHaveBeenCalled();
            expect(shouldRedirectToSharedProductHost()).toBe(true);
        });

        it('stays and marks the tab when the token request does not answer before the timeout', async () => {
            // Given a token request that never answers
            jest.useFakeTimers();
            mockGetShortLivedAuthToken.mockReturnValue(new Promise(() => {}));

            // When a signed in page redirects and the timeout passes
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);
            await jest.advanceTimersByTimeAsync(CONST.SHARED_PRODUCT_HOST_REDIRECT.TIMEOUT_MS);

            // Then it stays, and the tab mark stops every reload from waiting for the server again
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(shouldRedirectToSharedProductHost()).toBe(false);
        });

        it('gives the queue and the token request one timeout together', async () => {
            // Given a queue that goes idle halfway through the timeout and a token request that never answers
            jest.useFakeTimers();
            const halfTimeoutMs = CONST.SHARED_PRODUCT_HOST_REDIRECT.TIMEOUT_MS / 2;
            mockWaitForIdle.mockReturnValue(
                new Promise((resolve) => {
                    setTimeout(resolve, halfTimeoutMs);
                }),
            );
            mockGetShortLivedAuthToken.mockReturnValue(new Promise(() => {}));

            // When a signed in page redirects and the rest of the timeout passes
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);
            await jest.advanceTimersByTimeAsync(halfTimeoutMs);
            expect(mockGetShortLivedAuthToken).toHaveBeenCalledTimes(1);
            await jest.advanceTimersByTimeAsync(halfTimeoutMs);

            // Then it stays once the shared timeout passes, so the token request doesn't get a timeout of its own on top of the wait
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(shouldRedirectToSharedProductHost()).toBe(false);
        });

        it.each([
            ['the browser went offline', async () => arrangeBrowserOffline()],
            [
                'the App went offline',
                async () => {
                    mockIsOffline = true;
                },
            ],
            ['the session signed out', () => Onyx.set(ONYXKEYS.SESSION, {})],
        ])('stays without marking the tab when the token request fails because %s', async (_, arrange: () => Promise<void>) => {
            // Given a token request that fails after the network or the session changed
            mockGetShortLivedAuthToken.mockImplementation(async () => {
                await arrange();
                return undefined;
            });

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays, and the next load can try again
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toBeNull();
        });

        it('ignores a token that arrives after the timeout', async () => {
            // Given a token request that answers only after the timeout
            jest.useFakeTimers();
            let resolveToken: (token: string) => void = () => {};
            mockGetShortLivedAuthToken.mockReturnValue(
                new Promise((resolve) => {
                    resolveToken = resolve;
                }),
            );

            // When a signed in page redirects and the timeout passes
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);
            await jest.advanceTimersByTimeAsync(CONST.SHARED_PRODUCT_HOST_REDIRECT.TIMEOUT_MS);
            await expect(redirect).resolves.toBe(false);
            expect(mockGetShortLivedAuthToken).toHaveBeenCalledTimes(1);

            // When the token finally arrives
            resolveToken('late-token');
            await Promise.resolve();

            // Then the page doesn't move, because startup has already continued here
            expect(mockReplace).not.toHaveBeenCalled();
        });

        it.each([
            ['Supportal', {...SIGNED_IN_SESSION, authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT}],
            ['Supportal with a used support token', {...SIGNED_IN_SESSION, isSupportAuthTokenUsed: true}],
            ['Copilot', {...SIGNED_IN_SESSION, authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE}],
        ])('stays in a %s session without marking the tab', async (_, session: Session) => {
            // Given a session whose token request fails or returns a long-lived token

            // When the page redirects
            const redirect = redirectToSharedProductHost(session);

            // Then it stays without asking for a token, and leaves the tab free to redirect in a later session
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(mockGetShortLivedAuthToken).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toBeNull();
        });

        it.each([
            ['without the experience cookie', () => arrangeCookies('other=1')],
            ['on the shared host', () => arrangeLocation(`${SHARED_ORIGIN}/r/123`)],
        ])('does nothing %s', async (_, arrange) => {
            // Given a page that shouldn't redirect
            arrange();

            // When the page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then nothing happens and the tab stays unmarked
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
            expect(mockWaitForIdle).not.toHaveBeenCalled();
            expect(sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.SHARED_PRODUCT_HOST_REDIRECT)).toBeNull();
        });

        it('redirects only once per tab', async () => {
            // Given a page that has already redirected
            await redirectToSharedProductHost(undefined);

            // When it tries to redirect again
            const secondRedirect = redirectToSharedProductHost(undefined);

            // Then the second attempt stays, so a page sent back by the shared host doesn't loop
            await expect(secondRedirect).resolves.toBe(false);
            expect(mockReplace).toHaveBeenCalledTimes(1);
        });

        it('stays with a token when the tab mark cannot be stored', async () => {
            // Given sessionStorage can't be written
            jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new Error('quota');
            });

            // When a signed in page redirects
            const redirect = redirectToSharedProductHost(SIGNED_IN_SESSION);

            // Then it stays, because without the mark a page sent back could loop
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
        });

        it('stays when the tab mark cannot be stored', async () => {
            // Given sessionStorage can't be written
            jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new Error('quota');
            });

            // When the page redirects
            const redirect = redirectToSharedProductHost(undefined);

            // Then it stays, because without the mark a page sent back could loop
            await expect(redirect).resolves.toBe(false);
            expect(mockReplace).not.toHaveBeenCalled();
        });
    });
});
