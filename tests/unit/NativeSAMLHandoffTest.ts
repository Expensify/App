import {getNativeSAMLCallbackCode, startNativeSAMLAttempt, supportsHTTPSCallback} from '@libs/NativeSAMLHandoff.native';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';

import type * as NodeCrypto from 'node:crypto';

import {createHash} from 'node:crypto';
import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';

jest.mock('react-native-quick-crypto', () => {
    const {webcrypto} = jest.requireActual<typeof NodeCrypto>('node:crypto');
    return {getRandomValues: webcrypto.getRandomValues.bind(webcrypto), subtle: webcrypto.subtle};
});

const httpsCallbackURL = 'https://new.expensify.com/saml/native-callback';
const idpURL = 'https://idp.example.com/sso';
const state = 'example-state';
const code = 'example-code';
const originalFetch = globalThis.fetch;

beforeEach(() => {
    globalThis.fetch = jest.fn().mockResolvedValue({ok: true, json: () => Promise.resolve({url: idpURL})});
});

afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
});

it('starts native SAML with a challenge and keeps the verifier out of the browser URL', async () => {
    // Given the account selected for native SAML
    const email = 'user@example.com';

    // When the app starts the flow with its native crypto provider
    const {idpURL: startURL, codeVerifier, state: attemptState} = await startNativeSAMLAttempt(email);
    const [url, parameters] = jest.mocked(fetch).mock.lastCall ?? [];
    const body = parameters?.body;

    // Then only the app holds the verifier, and the browser opens the IdP directly
    expect(startURL).toBe(idpURL);
    expect(url).toBe(`${CONFIG.EXPENSIFY.SAML_URL}/login`);
    expect(parameters?.method).toBe('post');
    expect(body instanceof FormData && body.get('email')).toBe(email);
    expect(body instanceof FormData && body.get('nativeSAMLState')).toBe(attemptState);
    expect(attemptState).toHaveLength(22);
    expect(body instanceof FormData && body.get('code_challenge')).toBe(createHash('sha256').update(codeVerifier).digest('base64url'));
    expect(body instanceof FormData && body.get('code_verifier')).toBeNull();
    expect(startURL).not.toContain(codeVerifier);
});

it('expects the production App Link when a staging build uses production SAML', async () => {
    // Given a staging build that uses production for SAML
    jest.replaceProperty(Platform, 'OS', CONST.PLATFORM.ANDROID);
    jest.replaceProperty(CONFIG.EXPENSIFY, 'NEW_EXPENSIFY_URL', CONST.STAGING_NEW_EXPENSIFY_URL);
    jest.replaceProperty(CONFIG.EXPENSIFY, 'SAML_URL', `${CONST.EXPENSIFY_URL}/authentication/saml`);

    // When the app starts sign-in
    const {callbackURL} = await startNativeSAMLAttempt('user@example.com');

    // Then it expects the App Link returned by production SAML
    expect(callbackURL).toBe(httpsCallbackURL);
});

it.each([
    ['17.3', false],
    ['17.4', true],
])('checks HTTPS auth-session callback support on iOS %s', (version, expected) => {
    // Given a device around the iOS version that introduced HTTPS callbacks
    jest.replaceProperty(Platform, 'OS', CONST.PLATFORM.IOS);
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version);
    jest.spyOn(DeviceInfo, 'getBundleId').mockReturnValue('com.expensify.expensifylite');
    jest.replaceProperty(CONFIG.EXPENSIFY, 'SAML_URL', `${CONST.EXPENSIFY_URL}/authentication/saml`);

    // When the app checks callback support
    const supported = supportsHTTPSCallback();

    // Then only supported devices offer native sign-in
    expect(supported).toBe(expected);
});

it.each([
    ['com.expensify.expensifylite.adhoc', CONST.EXPENSIFY_URL],
    ['com.expensify.expensifylite', 'https://staging.expensify.com'],
])('uses web fallback when %s has no association for SAML origin %s', (bundleID, origin) => {
    // Given an iOS build with no webcredentials association for its configured callback
    jest.replaceProperty(Platform, 'OS', CONST.PLATFORM.IOS);
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue('17.4');
    jest.spyOn(DeviceInfo, 'getBundleId').mockReturnValue(bundleID);
    jest.replaceProperty(CONFIG.EXPENSIFY, 'SAML_URL', `${origin}/authentication/saml`);
    jest.replaceProperty(CONFIG.EXPENSIFY, 'NEW_EXPENSIFY_URL', CONST.STAGING_NEW_EXPENSIFY_URL);

    // When the app checks whether it can deliver the callback to the native browser session
    const supported = supportsHTTPSCallback();

    // Then it falls back to web sign-in
    expect(supported).toBe(false);
});

describe('getNativeSAMLCallbackCode', () => {
    it('accepts a code for the matching HTTPS callback and attempt', () => {
        // Given a callback for the active sign-in attempt
        const url = `${httpsCallbackURL}?code=${code}&state=${state}`;

        // When the app reads the delivered code
        const result = getNativeSAMLCallbackCode(url, httpsCallbackURL, state);

        // Then it can proceed with the exchange
        expect(result).toBe(code);
    });

    it.each([
        ['an unrelated origin', `https://example.com/saml/native-callback?code=${code}&state=${state}`],
        ['a custom scheme', `expensify://open/saml/native-callback?code=${code}&state=${state}`],
        ['a different path', `${httpsCallbackURL}/extra?code=${code}&state=${state}`],
        ['another attempt', `${httpsCallbackURL}?code=${code}&state=other-state`],
        ['duplicate state', `${httpsCallbackURL}?code=${code}&state=${state}&state=${state}`],
        ['duplicate code', `${httpsCallbackURL}?code=${code}&state=${state}&code=other-code`],
        ['a legacy token', `${httpsCallbackURL}?json=${encodeURIComponent(JSON.stringify({shortLivedAuthToken: 'token'}))}`],
        ['no code', `${httpsCallbackURL}?state=${state}`],
    ])('rejects a callback with %s', (_reason, url) => {
        // Given a callback that could not complete this attempt
        const expectedCallbackURL = httpsCallbackURL;

        // When the app tries to read its code
        const result = getNativeSAMLCallbackCode(url, expectedCallbackURL, state);

        // Then no code is available to exchange
        expect(result).toBeNull();
    });
});
