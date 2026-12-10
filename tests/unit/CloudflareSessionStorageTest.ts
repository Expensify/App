import type * as CloudflareSessionStorageModule from '@userActions/CloudflareSessionStorage/index.ts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type CloudflareSession from '@src/types/onyx/CloudflareSession';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockLogAlert = jest.fn();
jest.mock('@libs/Log', () => ({__esModule: true, default: {alert: mockLogAlert}}));

// The native module only loads the session from Onyx when QA auth is configured, and it never is on native yet
jest.mock('@libs/CloudflareAccess/Config', () => ({__esModule: true, isQAAuthConfigured: () => true}));

const {readCloudflareSession, removeCloudflareSession, saveCloudflareSession} = jest.requireActual<typeof CloudflareSessionStorageModule>('@userActions/CloudflareSessionStorage/index.ts');
const nativeStorage = jest.requireActual<typeof CloudflareSessionStorageModule>('@userActions/CloudflareSessionStorage/index.native.ts');

const STORAGE_KEY = CONST.LOCAL_STORAGE_KEYS.QA_AUTH_SESSION;
const SESSION: CloudflareSession = {accessToken: 'oauth:access', refreshToken: 'oauth:refresh', expiresAt: 1_700_000_000_000};

const throwSecurityError = () => {
    throw new Error('SecurityError');
};

describe('CloudflareSessionStorage on web', () => {
    const realLocalStorage = window.localStorage;

    // jsdom's Storage methods are not spy-able, so a failing storage replaces the whole object
    function replaceLocalStorage(storage: Partial<Storage>) {
        Object.defineProperty(window, 'localStorage', {value: storage, writable: true, configurable: true});
    }

    /** Writes straight to storage, so the read is checked without relying on the save */
    function seedSession(session: CloudflareSession) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }

    beforeEach(() => {
        mockLogAlert.mockClear();
        window.localStorage.clear();
    });

    afterEach(() => {
        replaceLocalStorage(realLocalStorage);
        window.localStorage.clear();
    });

    it('saves the session under its key, without alerting', () => {
        // Given empty storage
        // When a session is saved
        saveCloudflareSession(SESSION);

        // Then storage holds it as JSON, and a successful save writes no alert
        expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual(SESSION);
        expect(mockLogAlert).not.toHaveBeenCalled();
    });

    it('reads a stored session', () => {
        // Given a session in storage
        seedSession(SESSION);

        // When it is read
        // Then it is the stored session
        expect(readCloudflareSession()).toEqual(SESSION);
    });

    it('reads a session another tab saved after this one last read', () => {
        // Given this tab read the session once
        seedSession(SESSION);
        readCloudflareSession();

        // When another tab writes a renewed session straight to storage
        const renewed = {...SESSION, accessToken: 'oauth:access-2', refreshToken: 'oauth:refresh-2'};
        seedSession(renewed);

        // Then the next read returns the renewed session, since tabs must never decide with a stale copy
        expect(readCloudflareSession()).toEqual(renewed);
    });

    it('reports no session when nothing is stored', () => {
        // Given empty storage
        // When the session is read
        // Then there is none
        expect(readCloudflareSession()).toBeNull();
    });

    it.each([
        ['invalid JSON', '{not json'],
        ['a JSON string', '"oauth:access"'],
        ['a number', '123'],
        ['null', 'null'],
        ['a missing refresh token', JSON.stringify({accessToken: 'oauth:access', expiresAt: 1})],
        ['an expiry that is not a number', JSON.stringify({accessToken: 'oauth:access', refreshToken: 'oauth:refresh', expiresAt: '1'})],
    ])('reports no session when storage holds %s', (_description, raw) => {
        // Given a value that is not a session, e.g. hand-edited or left by an older build
        window.localStorage.setItem(STORAGE_KEY, raw);

        // When the session is read
        // Then it counts as no session, so callers never send undefined tokens
        expect(readCloudflareSession()).toBeNull();
    });

    it('returns only the session fields', () => {
        // Given a stored session with an extra field
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({...SESSION, extra: 'field'}));

        // When the session is read
        // Then the extra field is dropped, so it never travels further as part of the session
        expect(readCloudflareSession()).toEqual(SESSION);
    });

    it('reports no session when storage throws, rather than failing the request that asked', () => {
        // Given a hardened configuration whose storage methods throw
        replaceLocalStorage({getItem: throwSecurityError, setItem: throwSecurityError, removeItem: throwSecurityError});

        // When the session is read and removed
        // Then the read counts as no session and the removal gives up quietly
        expect(readCloudflareSession()).toBeNull();
        expect(() => removeCloudflareSession()).not.toThrow();
    });

    it('alerts without the tokens when a save fails, instead of throwing', () => {
        // Given storage whose writes fail
        replaceLocalStorage({
            getItem: () => null,
            setItem: () => {
                throw new Error('QuotaExceededError');
            },
        });

        // When a session is saved
        expect(() => saveCloudflareSession(SESSION)).not.toThrow();

        // Then the alert carries the error, never the tokens
        expect(mockLogAlert).toHaveBeenCalledTimes(1);
        expect(mockLogAlert).toHaveBeenCalledWith(expect.stringContaining('Failed to save the Cloudflare session'), {message: 'QuotaExceededError'});
        expect(JSON.stringify(mockLogAlert.mock.calls)).not.toContain('oauth:');
    });

    it('alerts and reads no session when the browser provides no storage', () => {
        // Given a browser with no `localStorage` at all
        Object.defineProperty(window, 'localStorage', {value: undefined, writable: true, configurable: true});

        // When a session is saved
        expect(() => saveCloudflareSession(SESSION)).not.toThrow();

        // Then the lost save still writes an alert, the read counts as no session, and the removal gives up quietly
        expect(mockLogAlert).toHaveBeenCalledWith(expect.stringContaining('Failed to save the Cloudflare session'), {message: 'Local storage is unavailable'});
        expect(readCloudflareSession()).toBeNull();
        expect(() => removeCloudflareSession()).not.toThrow();
    });

    it('removes the session', () => {
        // Given a session in storage
        seedSession(SESSION);

        // When it is removed
        removeCloudflareSession();

        // Then nothing is left to read
        expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
        expect(readCloudflareSession()).toBeNull();
    });
});

describe('CloudflareSessionStorage on native', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockLogAlert.mockClear();
        nativeStorage.removeCloudflareSession();
        return waitForBatchedUpdates();
    });

    it('reads a saved session back at once and keeps it in Onyx', async () => {
        // Given a saved session
        nativeStorage.saveCloudflareSession(SESSION);

        // When it is read right away, before Onyx has written it
        // Then it is already there, because the request that renewed is about to send it
        expect(nativeStorage.readCloudflareSession()).toEqual(SESSION);

        // Then it also reaches Onyx, so the session survives an app restart
        await waitForBatchedUpdates();
        await expect(getOnyxValue(ONYXKEYS.CLOUDFLARE_SESSION)).resolves.toEqual(SESSION);
    });

    it('reads a session Onyx loads at startup', async () => {
        // Given a session already in Onyx, e.g. from before an app restart
        await Onyx.set(ONYXKEYS.CLOUDFLARE_SESSION, SESSION);
        await waitForBatchedUpdates();

        // When it is read
        // Then it is the stored session
        expect(nativeStorage.readCloudflareSession()).toEqual(SESSION);
    });

    it('alerts without the tokens when Onyx fails to save the session', async () => {
        // Given an Onyx write that fails
        const setSpy = jest.spyOn(Onyx, 'set').mockRejectedValueOnce(new Error('Storage is full'));

        // When a session is saved
        nativeStorage.saveCloudflareSession(SESSION);
        await waitForBatchedUpdates();

        // Then the alert carries the error, never the tokens
        expect(mockLogAlert).toHaveBeenCalledWith(expect.stringContaining('Failed to save the Cloudflare session'), {message: 'Storage is full'});
        expect(JSON.stringify(mockLogAlert.mock.calls)).not.toContain('oauth:');
        setSpy.mockRestore();
    });

    it('removes the session', async () => {
        // Given a session in Onyx
        await Onyx.set(ONYXKEYS.CLOUDFLARE_SESSION, SESSION);
        await waitForBatchedUpdates();

        // When it is removed
        nativeStorage.removeCloudflareSession();

        // Then nothing is left to read, and Onyx no longer has it, so it doesn't come back on the next app start
        expect(nativeStorage.readCloudflareSession()).toBeNull();
        await waitForBatchedUpdates();
        await expect(getOnyxValue(ONYXKEYS.CLOUDFLARE_SESSION)).resolves.toBeUndefined();
    });
});
