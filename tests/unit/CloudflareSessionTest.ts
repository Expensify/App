import type * as ConfigModule from '@libs/CloudflareAccess/Config';
import type * as PKCEModule from '@libs/CloudflareAccess/generatePKCE';
import type WebCryptoProvider from '@libs/CloudflareAccess/getWebCrypto/types';
import type * as OAuthClientModule from '@libs/CloudflareAccess/OAuthClient.web';
import type * as PendingAuthFlowStorageModule from '@libs/CloudflareAccess/PendingAuthFlowStorage.web';
import type * as SessionCleanupModule from '@libs/SessionCleanup';

import type * as SessionActionsModule from '@userActions/CloudflareSession.web';
import type * as CloudflareSessionStorageModule from '@userActions/CloudflareSessionStorage/index.web.ts';

import CONST from '@src/CONST';
import type * as OnyxKeysModule from '@src/ONYXKEYS';
import type CloudflareSession from '@src/types/onyx/CloudflareSession';

// Default type import only: a namespace import would pull in the restricted `useOnyx` name
import type OnyxDefault from 'react-native-onyx';

import interceptWindowNavigation from '../utils/interceptWindowNavigation';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type PKCEPair = PKCEModule.PKCEPair;

const AUTHORIZE_URL = 'https://team.cloudflareaccess.com/cdn-cgi/access/oauth/authorization?mock=1';

jest.mock('@src/CONFIG', () => ({__esModule: true, default: {QA_AUTH: {CLIENT_ID: 'client-123'}}}));

jest.mock('@libs/CloudflareAccess/Config', () => ({
    __esModule: true,
    ...jest.requireActual<typeof ConfigModule>('@libs/CloudflareAccess/Config'),
    isQAAuthConfigured: jest.fn(() => true),
}));

jest.mock('@userActions/CloudflareSessionStorage', () => jest.requireActual<typeof CloudflareSessionStorageModule>('@userActions/CloudflareSessionStorage/index.web.ts'));

jest.mock('@libs/CloudflareAccess/OAuthClient.web', () => ({
    __esModule: true,
    // Keep the real OAuthError class. The terminal/transient split hangs on instanceof
    ...jest.requireActual<typeof OAuthClientModule>('@libs/CloudflareAccess/OAuthClient.web'),
    buildAuthorizeURL: jest.fn(() => Promise.resolve(AUTHORIZE_URL)),
    exchangeCode: jest.fn(),
    refreshTokens: jest.fn(),
}));

const mockLogAlert = jest.fn();

// Log ships its lines to the server, so a real warn enqueues an API request that flushes into a later test
jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {alert: mockLogAlert, warn: jest.fn(), info: jest.fn(), hmmm: jest.fn()},
}));

jest.mock('@libs/CloudflareAccess/generatePKCE', () => ({
    __esModule: true,
    generatePKCEPair: jest.fn(),
    generateState: jest.fn(),
}));

const SESSION_A: CloudflareSession = {accessToken: 'oauth:access-a', refreshToken: 'oauth:refresh-a', expiresAt: 1900000000000};
const SESSION_B: CloudflareSession = {accessToken: 'oauth:access-b', refreshToken: 'oauth:refresh-b', expiresAt: 1900000900000};

const PAIR_1: PKCEPair = {codeVerifier: 'verifier-1', codeChallenge: 'challenge-1'};
const PAIR_2: PKCEPair = {codeVerifier: 'verifier-2', codeChallenge: 'challenge-2'};
const OAUTH_STATE = 'test-state';
const SESSION_STORAGE_KEY = CONST.LOCAL_STORAGE_KEYS.QA_AUTH_SESSION;

let Onyx: typeof OnyxDefault;
let ONYXKEYS: typeof OnyxKeysModule.default;
let SessionActions: typeof SessionActionsModule;
let oAuthClient: typeof OAuthClientModule;
let pkce: typeof PKCEModule;
let pendingAuthFlowStorage: typeof PendingAuthFlowStorageModule;
let sessionCleanup: typeof SessionCleanupModule;
let sessionStorage: typeof CloudflareSessionStorageModule;
let assignSpy: jest.Mock;
let restoreNavigation: () => void;
let realURL: string;
let realLocalStorage: Storage;

beforeEach(() => {
    jest.resetModules();
    // Nothing here makes an HTTP request, but resetModules gives every test its own copy of the network
    // queues, and one of those flushes during an await in this suite, reaching jsdom's missing `Request`.
    global.fetch = jest.fn(() => Promise.reject(new Error('fetch is not available in CloudflareSessionTest')));
    realLocalStorage = window.localStorage;
    window.localStorage.clear();
    // jsdom throws "Not implemented: navigation" on a real location.assign
    realURL = window.location.href;
    setDocumentURL('http://localhost/settings/troubleshoot');
    assignSpy = jest.fn<void, [string]>();
    restoreNavigation = interceptWindowNavigation({assign: assignSpy});
    Onyx = require<{default: typeof OnyxDefault}>('react-native-onyx').default;
    ONYXKEYS = require<typeof OnyxKeysModule>('@src/ONYXKEYS').default;
    Onyx.init({keys: ONYXKEYS});
    oAuthClient = require<typeof OAuthClientModule>('@libs/CloudflareAccess/OAuthClient.web');
    pkce = require<typeof PKCEModule>('@libs/CloudflareAccess/generatePKCE');
    jest.mocked(pkce.generateState).mockReturnValue(OAUTH_STATE);
    pendingAuthFlowStorage = require<typeof PendingAuthFlowStorageModule>('@libs/CloudflareAccess/PendingAuthFlowStorage.web');
    sessionCleanup = require<typeof SessionCleanupModule>('@libs/SessionCleanup');
    mockLogAlert.mockClear();
    sessionStorage = require<typeof CloudflareSessionStorageModule>('@userActions/CloudflareSessionStorage');
    SessionActions = require<typeof SessionActionsModule>('@userActions/CloudflareSession.web');
});

/** jsdom's Storage methods are not spy-able, so a failing storage replaces the whole object */
function replaceLocalStorage(storage: Partial<Storage>) {
    Object.defineProperty(window, 'localStorage', {value: storage, writable: true, configurable: true});
}

afterEach(() => {
    restoreNavigation();
    setDocumentURL(realURL);
    replaceLocalStorage(realLocalStorage);
    // jsdom ships no Web Locks, so the lock test installs one. Every other test must see it absent again
    Object.defineProperty(navigator, 'locks', {value: undefined, writable: true, configurable: true});
});

/** Writes straight to storage, the way another tab's save reaches this one */
function seedSession(session: CloudflareSession | null) {
    if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
}

/** Writes fail, reads still see what was stored */
function makeSavesFail() {
    const storage = window.localStorage;
    replaceLocalStorage({
        getItem: (key: string) => storage.getItem(key),
        removeItem: (key: string) => storage.removeItem(key),
        setItem: () => {
            throw new Error('QuotaExceededError');
        },
    });
}

describe('refreshCloudflareSession', () => {
    it('is single-flight: concurrent callers share one refreshTokens call', async () => {
        // Given a stored session and a refresh request that has not resolved yet
        seedSession(SESSION_A);
        const refreshDeferred = Promise.withResolvers<CloudflareSession>();
        jest.mocked(oAuthClient.refreshTokens).mockReturnValue(refreshDeferred.promise);

        // When a second caller asks for a refresh while the first is still in flight
        const first = SessionActions.refreshCloudflareSession(SESSION_A.accessToken);
        const second = SessionActions.refreshCloudflareSession(SESSION_A.accessToken);
        // Then it must join the same promise: refresh tokens are single-use (Cloudflare rotates them),
        // so two parallel refreshes would spend the same token and one of them would be rejected
        expect(second).toBe(first);

        // Then both callers observe the single rotation and the rotated pair is the stored session
        refreshDeferred.resolve(SESSION_B);
        await expect(first).resolves.toBe('refreshed');
        await expect(second).resolves.toBe('refreshed');
        expect(oAuthClient.refreshTokens).toHaveBeenCalledTimes(1);
        expect(sessionStorage.readCloudflareSession()).toEqual(SESSION_B);
    });

    it('skips with no network call when the token was already rotated and no refresh is in flight', async () => {
        // Given a store already holding a newer pair. Another context rotated while this caller held the old token
        seedSession(SESSION_B);
        // When the caller submits the outdated token, Then it resolves skipped-newer-token with no network
        // call: the caller should retry with the newer token rather than needlessly spend a refresh token
        await expect(SessionActions.refreshCloudflareSession(SESSION_A.accessToken)).resolves.toBe('skipped-newer-token');
        expect(oAuthClient.refreshTokens).not.toHaveBeenCalled();
    });

    it.each(['invalid_grant', 'invalid_response'])('keeps the session in storage, reads it as none in this tab and resolves reauth-required on the terminal %s', async (code) => {
        // Given a stored session whose refresh the server rejects with a terminal OAuth error (each
        // parametrized code means this refresh token can never succeed again)
        seedSession(SESSION_A);
        jest.mocked(oAuthClient.refreshTokens).mockRejectedValue(new oAuthClient.OAuthError(code));

        // When the refresh runs, Then it resolves reauth-required rather than rejecting: only a fresh
        // authorize round trip can recover, so callers must be told to re-auth, not tempted to retry
        await expect(SessionActions.refreshCloudflareSession(SESSION_A.accessToken)).resolves.toBe('reauth-required');
        // Then the session is deliberately not cleared: the store is shared across tabs and recovery is by
        // replacement. A deletion here could destroy a working rotation another tab persisted moments earlier
        expect(JSON.parse(window.localStorage.getItem(SESSION_STORAGE_KEY) ?? 'null')).toEqual(SESSION_A);
        // Then this tab reads it as no session, so its next request does not renew the spent token again
        expect(sessionStorage.readCloudflareSession()).toBeNull();

        // When the next request asks for a renewal, Then the spent token is not sent again
        await expect(SessionActions.refreshCloudflareSession(SESSION_A.accessToken)).resolves.toBe('reauth-required');
        expect(oAuthClient.refreshTokens).toHaveBeenCalledTimes(1);
    });

    it('rethrows transient failures and keeps the session', async () => {
        // Given a stored session and a refresh that fails at the network level
        seedSession(SESSION_A);
        const transientError = new TypeError('Failed to fetch');
        jest.mocked(oAuthClient.refreshTokens).mockRejectedValue(transientError);

        // When the refresh runs, Then the error propagates so callers can retry, and the session stays
        // alive: a network blip says nothing about the token, so it must not force a re-auth
        await expect(SessionActions.refreshCloudflareSession(SESSION_A.accessToken)).rejects.toBe(transientError);
        expect(sessionStorage.readCloudflareSession()).toEqual(SESSION_A);
    });

    it('reports the rotation as refreshed and alerts when the rotated pair cannot be saved', async () => {
        // Given a rotation that succeeds while every storage write fails
        seedSession(SESSION_A);
        jest.mocked(oAuthClient.refreshTokens).mockResolvedValue(SESSION_B);
        makeSavesFail();

        // When the refresh runs
        // Then it reports success and alerts: the pair is lost, so the tester has to sign in again
        await expect(SessionActions.refreshCloudflareSession(SESSION_A.accessToken)).resolves.toBe('refreshed');
        expect(mockLogAlert).toHaveBeenCalledWith(expect.stringContaining('Failed to save the Cloudflare session'), {message: 'QuotaExceededError'});
    });

    it('resolves reauth-required without a network call when there is no session', async () => {
        // Given an empty store: there is no refresh token to spend
        seedSession(null);
        // When a refresh is requested, Then it resolves reauth-required without touching the network,
        // because the authorize round trip is the only path that can produce a session from nothing
        await expect(SessionActions.refreshCloudflareSession(SESSION_A.accessToken)).resolves.toBe('reauth-required');
        expect(oAuthClient.refreshTokens).not.toHaveBeenCalled();
    });

    it('leaves the session another tab already rotated alone when the token this one submitted is rejected', async () => {
        // Given a stored session and this tab's refresh still in flight
        seedSession(SESSION_A);
        const refreshDeferred = Promise.withResolvers<CloudflareSession>();
        jest.mocked(oAuthClient.refreshTokens).mockReturnValue(refreshDeferred.promise);

        const refresh = SessionActions.refreshCloudflareSession(SESSION_A.accessToken);
        // When the other tab rotates first and the server rejects the token this tab submitted
        seedSession(SESSION_B);
        refreshDeferred.reject(new oAuthClient.OAuthError('invalid_grant'));

        // Then the rejection is terminal only for the spent token: clearing here would destroy the pair the
        // other tab just persisted, so the caller is told to retry with the newer token instead
        await expect(refresh).resolves.toBe('skipped-newer-token');
        expect(sessionStorage.readCloudflareSession()).toEqual(SESSION_B);
    });

    it('re-reads the session after acquiring the cross-tab lock, so the tab that waited cannot spend a rotated token', async () => {
        // Given a Web Lock held by another tab, so this tab's refresh queues behind it
        seedSession(SESSION_A);
        const lockDeferred = Promise.withResolvers<void>();
        Object.defineProperty(navigator, 'locks', {
            value: {request: (_name: string, callback: () => Promise<unknown>) => lockDeferred.promise.then(callback)},
            writable: true,
            configurable: true,
        });

        const refresh = SessionActions.refreshCloudflareSession(SESSION_A.accessToken);
        // When, while this call is queued behind the other tab's lock, that tab rotates and persists
        seedSession(SESSION_B);
        lockDeferred.resolve();

        await expect(refresh).resolves.toBe('skipped-newer-token');
        // Then no request was ever sent: the staleness check that matched at call time must be repeated once
        // the lock is held, or the tab that waited would spend a token that was rotated while it queued
        expect(oAuthClient.refreshTokens).not.toHaveBeenCalled();
    });

    it('does not persist a rotation that resolves after the session was dropped', async () => {
        // Given a stored session and a refresh that will still be in flight when the session is dropped
        seedSession(SESSION_A);
        const refreshDeferred = Promise.withResolvers<CloudflareSession>();
        jest.mocked(oAuthClient.refreshTokens).mockReturnValue(refreshDeferred.promise);

        // When the session is dropped, bumping the generation, before the rotation resolves
        const refresh = SessionActions.refreshCloudflareSession(SESSION_A.accessToken);
        SessionActions.clearCloudflareSession();
        refreshDeferred.resolve(SESSION_B);

        // Then the late result must be dropped, so a session deliberately thrown away is never resurrected
        await expect(refresh).resolves.toBe('reauth-required');
        expect(sessionStorage.readCloudflareSession()).toBeNull();
    });

    it('requires reauth when the submitted token is rejected after an Expensify sign-out', async () => {
        // Given a stored session and a refresh still in flight when the user signs out of Expensify
        seedSession(SESSION_A);
        const refreshDeferred = Promise.withResolvers<CloudflareSession>();
        jest.mocked(oAuthClient.refreshTokens).mockReturnValue(refreshDeferred.promise);

        // When sign-out runs its cleanup, which removes the stored session, before the server rejects the token
        const refresh = SessionActions.refreshCloudflareSession(SESSION_A.accessToken);
        sessionCleanup.runSessionCleanupCallbacks();
        refreshDeferred.reject(new oAuthClient.OAuthError('invalid_grant'));

        // Then the caller learns it must sign in again. The cleared session also no longer holds the submitted
        // token, which reads like another tab's rotation, so without the sign-out bump the caller would be told
        // to retry with a newer token that does not exist
        await expect(refresh).resolves.toBe('reauth-required');
        expect(sessionStorage.readCloudflareSession()).toBeNull();
    });

    it('removes a session this tab renewed after another tab signed out', async () => {
        // Given a stored session and a refresh in flight in this tab
        seedSession(SESSION_A);
        const refreshDeferred = Promise.withResolvers<CloudflareSession>();
        jest.mocked(oAuthClient.refreshTokens).mockReturnValue(refreshDeferred.promise);
        const refresh = SessionActions.refreshCloudflareSession(SESSION_A.accessToken);

        // When another tab signs out and removes the session, and this tab's refresh saves the renewed pair
        // before this tab learns of the sign-out and runs its cleanup
        seedSession(null);
        refreshDeferred.resolve(SESSION_B);
        await expect(refresh).resolves.toBe('refreshed');
        sessionCleanup.runSessionCleanupCallbacks();

        // Then the renewed session is gone too, so it does not outlive the sign-out
        expect(sessionStorage.readCloudflareSession()).toBeNull();
    });
});

describe('a session whose renewal was refused', () => {
    beforeEach(async () => {
        // Given a stored session whose renewal Cloudflare refused in this tab
        seedSession(SESSION_A);
        jest.mocked(oAuthClient.refreshTokens).mockRejectedValue(new oAuthClient.OAuthError('invalid_grant'));
        await SessionActions.refreshCloudflareSession(SESSION_A.accessToken);
    });

    it('is replaced by a newer session another tab saves', () => {
        // When another tab saves a session from its own round trip
        seedSession(SESSION_B);

        // Then this tab uses it: only the refused refresh token counts as no session, not every later one
        expect(sessionStorage.readCloudflareSession()).toEqual(SESSION_B);
    });

    it('is read again when Back restores the page from the back/forward cache', () => {
        // When Back restores the page, which keeps its memory
        window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));

        // Then the page reads the stored session again, so its next request renews it, is refused, and starts
        // the sign-in instead of going out with no session
        expect(sessionStorage.readCloudflareSession()).toEqual(SESSION_A);
    });

    it('still reads as none after a pageshow that is not a restore', () => {
        // When the page shows without coming from the back/forward cache, as on its first load
        window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: false}));

        // Then the mark stays: only a restored page has to forget it
        expect(sessionStorage.readCloudflareSession()).toBeNull();
    });
});

describe('redirectToCloudflareSignIn', () => {
    let addEventListenerSpy: jest.SpiedFunction<typeof window.addEventListener>;

    beforeEach(() => {
        addEventListenerSpy = jest.spyOn(window, 'addEventListener');
    });

    afterEach(() => {
        // jsdom's window outlives each test, so a pageshow listener left behind
        // would reject this test's pending redirect, unhandled, when a later test dispatches the event
        for (const [type, listener] of addEventListenerSpy.mock.calls) {
            if (type === 'pageshow') {
                window.removeEventListener(type, listener);
            }
        }
        addEventListenerSpy.mockRestore();
    });

    it('stores the flow record before navigating: module memory does not survive the unload', async () => {
        // Given key material ready and a navigation spy that captures what storage held at the exact
        // moment the browser was asked to leave the page
        jest.mocked(pkce.generatePKCEPair).mockResolvedValue(PAIR_1);
        const savedBeforeAssign: Array<PendingAuthFlowStorageModule.PendingAuthFlow | null> = [];
        assignSpy.mockImplementation(() => {
            savedBeforeAssign.push(pendingAuthFlowStorage.consumePendingAuthFlow(OAUTH_STATE));
        });

        // When the redirect begins
        SessionActions.redirectToCloudflareSignIn('http://localhost/settings/troubleshoot');
        await waitForBatchedUpdates();

        expect(assignSpy).toHaveBeenCalledWith(AUTHORIZE_URL);
        // Then the record must already be readable at the moment the navigation is requested:
        // without the stored verifier the returning code could never be exchanged
        expect(savedBeforeAssign.at(0)).toMatchObject({
            state: OAUTH_STATE,
            codeVerifier: PAIR_1.codeVerifier,
            returnURL: 'http://localhost/settings/troubleshoot',
        });
        expect(jest.mocked(oAuthClient.buildAuthorizeURL)).toHaveBeenCalledWith({state: OAUTH_STATE, codeChallenge: PAIR_1.codeChallenge});
    });

    it('stays pending once the navigation is requested, so callers run nothing after it while the page leaves', async () => {
        // Given a redirect that reaches the point of navigation
        jest.mocked(pkce.generatePKCEPair).mockResolvedValue(PAIR_1);

        // When the returned promise is observed after the navigation has been requested
        let isSettled = false;
        SessionActions.redirectToCloudflareSignIn().then(
            () => {
                isSettled = true;
            },
            () => {
                isSettled = true;
            },
        );
        await waitForBatchedUpdates();

        // Then it stays pending: the document is about to unload, so any continuation would run in a dying
        // page and could act on a navigation that is already under way
        expect(assignSpy).toHaveBeenCalledTimes(1);
        expect(isSettled).toBe(false);
    });

    it('refuses to navigate when the flow record cannot be stored', async () => {
        jest.mocked(pkce.generatePKCEPair).mockResolvedValue(PAIR_1);
        // Given valid key material (mocked above) but a localStorage whose writes fail
        makeSavesFail();

        // When the redirect begins, Then it must reject and stay on the page: navigating away without a
        // stored verifier would strand the flow with no way to exchange the code that comes back
        await expect(SessionActions.redirectToCloudflareSignIn()).rejects.toThrow('QuotaExceededError');
        expect(assignSpy).not.toHaveBeenCalled();
    });

    it('refuses to navigate when the session was dropped while the key material was generated', async () => {
        // Given key-material generation still pending when the redirect starts
        const pkceDeferred = Promise.withResolvers<PKCEPair>();
        jest.mocked(pkce.generatePKCEPair).mockReturnValue(pkceDeferred.promise);

        // When the session is dropped, invalidating the flow, before the key material arrives
        const redirect = SessionActions.redirectToCloudflareSignIn('http://localhost/settings/troubleshoot');
        SessionActions.clearCloudflareSession();
        pkceDeferred.resolve(PAIR_1);

        // Then it must reject without navigating or storing anything: dropping the session cannot cancel the
        // in-flight work, so its late result is discarded rather than sending the tab into a stale authorize
        await expect(redirect).rejects.toThrow();
        expect(assignSpy).not.toHaveBeenCalled();
        expect(pendingAuthFlowStorage.consumePendingAuthFlow(OAUTH_STATE)).toBeNull();
    });

    it('a second press while the first navigation settles joins it instead of starting a second round trip', async () => {
        // Given a first press whose navigation has been requested but has not torn the page down yet
        jest.mocked(pkce.generatePKCEPair).mockResolvedValue(PAIR_1);

        // When the button is pressed again before the unload completes
        SessionActions.redirectToCloudflareSignIn();
        SessionActions.redirectToCloudflareSignIn();
        await waitForBatchedUpdates();

        // Then the second press joins the first and the flow runs once
        expect(assignSpy).toHaveBeenCalledTimes(1);
        expect(pkce.generatePKCEPair).toHaveBeenCalledTimes(1);
    });

    it('rejects a press that joined a redirect which could not start', async () => {
        // Given a first press whose discovery fails, and a second press that joined it while it was still running
        jest.mocked(pkce.generatePKCEPair).mockResolvedValue(PAIR_1);
        jest.mocked(oAuthClient.buildAuthorizeURL).mockRejectedValueOnce(new Error('Discovery failed'));
        const firstPress = SessionActions.redirectToCloudflareSignIn();
        const secondPress = SessionActions.redirectToCloudflareSignIn();

        // When the first press fails
        // Then the joined press fails with it rather than waiting on a navigation that will never happen
        await expect(firstPress).rejects.toThrow('Discovery failed');
        await expect(secondPress).rejects.toThrow('Discovery failed');
        expect(assignSpy).not.toHaveBeenCalled();
    });

    it('rejects every press when Back restores the page from the back/forward cache', async () => {
        // Given a redirect whose navigation has been requested, and a second press that joined it before the page left.
        // Both callers are waiting on the same round trip, so both must hear when it is abandoned
        jest.mocked(pkce.generatePKCEPair).mockResolvedValue(PAIR_1);
        const firstPress = SessionActions.redirectToCloudflareSignIn();
        const secondPress = SessionActions.redirectToCloudflareSignIn();
        await waitForBatchedUpdates();

        // When Back brings the page out of the back/forward cache
        window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));

        // Then both presses hear about it: the restored page keeps its React state,
        // so a redirect left pending would keep its caller's spinner running
        await expect(firstPress).rejects.toThrow(SessionActions.CF_SIGN_IN_ABANDONED);
        await expect(secondPress).rejects.toThrow(SessionActions.CF_SIGN_IN_ABANDONED);
    });

    it('starts a new round trip with fresh key material on the first press after Back', async () => {
        // Given a redirect that Back abandoned by restoring the page from the back/forward cache
        jest.mocked(pkce.generatePKCEPair).mockResolvedValueOnce(PAIR_1).mockResolvedValueOnce(PAIR_2);
        const abandonedPress = SessionActions.redirectToCloudflareSignIn();
        await waitForBatchedUpdates();
        window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));
        await expect(abandonedPress).rejects.toThrow(SessionActions.CF_SIGN_IN_ABANDONED);

        // When the user presses again
        SessionActions.redirectToCloudflareSignIn();
        await waitForBatchedUpdates();

        // Then it navigates again with a newly stored verifier: the restored page keeps its module memory,
        // so a redirect slot left filled would swallow every later press
        expect(assignSpy).toHaveBeenCalledTimes(2);
        expect(pendingAuthFlowStorage.consumePendingAuthFlow(OAUTH_STATE)).toMatchObject({codeVerifier: PAIR_2.codeVerifier});
    });

    it.each<{trigger: string; reset: () => void}>([
        {trigger: 'Clear session', reset: () => SessionActions.clearCloudflareSession()},
        {trigger: 'an Expensify sign-out', reset: () => sessionCleanup.runSessionCleanupCallbacks()},
    ])('keeps a round trip still waiting on its callback through $trigger', async ({reset}) => {
        // Given a round trip whose navigation to the Authorize screen has been requested
        jest.mocked(pkce.generatePKCEPair).mockResolvedValue(PAIR_1);
        SessionActions.redirectToCloudflareSignIn();
        await waitForBatchedUpdates();

        // When the session is reset before the callback arrives
        reset();

        // Then the record is still there, for another tab that may still be on the consent page
        expect(pendingAuthFlowStorage.consumePendingAuthFlow(OAUTH_STATE)).toMatchObject({codeVerifier: PAIR_1.codeVerifier});
    });
});

describe('exchangeCodeForCloudflareSession', () => {
    it('saves the exchanged session to storage', async () => {
        // Given an exchange the server accepts
        jest.mocked(oAuthClient.exchangeCode).mockResolvedValue(SESSION_A);

        // When the redirect completion runs
        await SessionActions.exchangeCodeForCloudflareSession({code: 'auth-code-1', codeVerifier: PAIR_1.codeVerifier});

        // Then the session is in storage, so the next requests carry it
        expect(oAuthClient.exchangeCode).toHaveBeenCalledWith({code: 'auth-code-1', codeVerifier: PAIR_1.codeVerifier});
        expect(sessionStorage.readCloudflareSession()).toEqual(SESSION_A);
    });

    it('is single-flight: a joiner shares the exchange instead of burning the single-use code twice', async () => {
        // Given an exchange that has not resolved yet
        const exchangeDeferred = Promise.withResolvers<CloudflareSession>();
        jest.mocked(oAuthClient.exchangeCode).mockReturnValue(exchangeDeferred.promise);

        // When a second caller completes with the same code while the first is still in flight
        const first = SessionActions.exchangeCodeForCloudflareSession({code: 'auth-code-1', codeVerifier: PAIR_1.codeVerifier});
        expect(SessionActions.getPendingCloudflareCodeExchange()).toBe(first);
        // Then it must join the first: the authorization code is single-use, so a second exchange would burn
        // it at the server and fail both callers
        expect(SessionActions.exchangeCodeForCloudflareSession({code: 'auth-code-1', codeVerifier: PAIR_1.codeVerifier})).toBe(first);
        expect(oAuthClient.exchangeCode).toHaveBeenCalledTimes(1);

        // Then the pending handle is released once settled, so a future flow can start a fresh exchange
        exchangeDeferred.resolve(SESSION_A);
        await first;
        expect(SessionActions.getPendingCloudflareCodeExchange()).toBeNull();
    });

    it('resolves and alerts when the exchange succeeded but the session cannot be saved', async () => {
        // Given an exchange that succeeds while every storage write fails
        jest.mocked(oAuthClient.exchangeCode).mockResolvedValue(SESSION_A);
        makeSavesFail();

        // When the completion runs
        // Then it resolves without recording an exchange error, which would block the only way back to a session
        await expect(SessionActions.exchangeCodeForCloudflareSession({code: 'auth-code-1', codeVerifier: PAIR_1.codeVerifier})).resolves.toBeUndefined();
        expect(SessionActions.getCloudflareCodeExchangeError()).toBeUndefined();
        expect(mockLogAlert).toHaveBeenCalledWith(expect.stringContaining('Failed to save the Cloudflare session'), {message: 'QuotaExceededError'});
    });

    it.each<{outcome: string; settle: (exchange: PromiseWithResolvers<CloudflareSession>) => void}>([
        {outcome: 'resolves', settle: (exchange) => exchange.resolve(SESSION_A)},
        {outcome: 'rejects', settle: (exchange) => exchange.reject(new oAuthClient.OAuthError('invalid_grant'))},
    ])('keeps nothing from an exchange that $outcome after Clear session, so clearing cannot be undone', async ({settle}) => {
        // Given a code exchange that is still in flight when the user presses Clear session
        const exchangeDeferred = Promise.withResolvers<CloudflareSession>();
        jest.mocked(oAuthClient.exchangeCode).mockReturnValue(exchangeDeferred.promise);
        const completion = SessionActions.exchangeCodeForCloudflareSession({code: 'auth-code-1', codeVerifier: PAIR_1.codeVerifier});

        // When the session is cleared and the exchange settles afterwards
        SessionActions.clearCloudflareSession();
        settle(exchangeDeferred);
        await Promise.allSettled([completion]);

        // Then neither outcome survives the clear. A late session would silently undo it, and a late failure
        // would make the next probe report that failure instead of redirecting
        expect(sessionStorage.readCloudflareSession()).toBeNull();
        expect(SessionActions.getCloudflareCodeExchangeError()).toBeUndefined();
    });

    it('exposes no pending completion before an exchange starts', () => {
        // Given a fresh module, When no exchange has started, Then the pending handle is null so boot code
        // never awaits work that will never run
        expect(SessionActions.getPendingCloudflareCodeExchange()).toBeNull();
    });

    it('propagates an exchange failure and leaves the session empty', async () => {
        // Given an empty store and an exchange the server rejects
        seedSession(null);
        const exchangeError = new oAuthClient.OAuthError('invalid_grant');
        jest.mocked(oAuthClient.exchangeCode).mockRejectedValue(exchangeError);

        // When the completion runs, Then the failure must reach the caller. Only a fresh authorize round
        // trip can recover, and nothing is cached or left pending, because a failed exchange produced no session
        await expect(SessionActions.exchangeCodeForCloudflareSession({code: 'bad-code', codeVerifier: PAIR_1.codeVerifier})).rejects.toMatchObject({code: 'invalid_grant'});
        expect(sessionStorage.readCloudflareSession()).toBeNull();
        expect(SessionActions.getPendingCloudflareCodeExchange()).toBeNull();
        // Then the failure outlives the cleared handle, so a reader arriving after the exchange settled still
        // learns this page load's callback failed, rather than starting a round trip into the same failure
        expect(SessionActions.getCloudflareCodeExchangeError()).toBe(exchangeError.message);
    });

    it.each<{trigger: string; reset: () => void}>([
        {trigger: 'Clear session', reset: () => SessionActions.clearCloudflareSession()},
        {trigger: 'an Expensify sign-out', reset: () => sessionCleanup.runSessionCleanupCallbacks()},
    ])('forgets a recorded exchange failure on $trigger', async ({reset}) => {
        // Given an exchange the server rejected, so this page load has a recorded failure
        jest.mocked(oAuthClient.exchangeCode).mockRejectedValue(new oAuthClient.OAuthError('invalid_grant'));
        await expect(SessionActions.exchangeCodeForCloudflareSession({code: 'bad-code', codeVerifier: PAIR_1.codeVerifier})).rejects.toThrow();

        // When the session is reset
        reset();

        // Then the failure is gone with the session.
        // While a failure is recorded, the probe reports it instead of redirecting unasked
        expect(SessionActions.getCloudflareCodeExchangeError()).toBeUndefined();
    });
});

describe('isSessionNearExpiry', () => {
    it.each([
        {when: 'with less than a minute left', expiresIn: 30_000, isNearExpiry: true},
        {when: 'already expired', expiresIn: -1_000, isNearExpiry: true},
        {when: 'with more than a minute left', expiresIn: 5 * 60_000, isNearExpiry: false},
    ])('is $isNearExpiry for a session $when', ({expiresIn, isNearExpiry}) => {
        // Given a session expiring at this point
        const session = {...SESSION_A, expiresAt: Date.now() + expiresIn};

        // When the caller checks whether to renew before sending
        // Then a session inside the last minute counts as near expiry, so it is renewed before a request can carry a dead token
        expect(SessionActions.isSessionNearExpiry(session)).toBe(isNearExpiry);
    });
});

describe('native platform safety', () => {
    it('the real getWebCrypto resolves to the native stub here: import-safe and inert', () => {
        // Given the real (unmocked) getWebCrypto. Jest-expo's haste config resolves index.native.ts, the same file native builds get.
        // When the stub is exercised, Then it must be import-safe and inert: it is unreachable behind the
        // native isQAAuthConfigured() gate, so it only needs to be a typed no-op that never crashes a native bundle.
        const actualProvider = jest.requireActual<{default: WebCryptoProvider}>('@libs/CloudflareAccess/getWebCrypto').default;
        const array = new Uint8Array(1);
        expect(actualProvider.getRandomValues(array)).toBe(array);
    });
});
