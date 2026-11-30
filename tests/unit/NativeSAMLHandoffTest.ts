import {getNativeSAMLCallbackCode, startNativeSAMLAttempt} from '@libs/NativeSAMLHandoff.native';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';

import type * as NodeCrypto from 'node:crypto';

import {createHash} from 'node:crypto';
import {Platform} from 'react-native';

jest.mock('react-native-quick-crypto', () => {
    const {webcrypto} = jest.requireActual<typeof NodeCrypto>('node:crypto');
    return {getRandomValues: webcrypto.getRandomValues.bind(webcrypto), subtle: webcrypto.subtle};
});

const androidCallbackURL = 'https://new.expensify.com/saml/native-callback';
const iosCallbackURL = 'expensify://open/saml/native-callback';
const state = 'example-state';
const code = 'example-code';

afterEach(() => jest.restoreAllMocks());

it('starts native SAML with a challenge and keeps the verifier out of the browser URL', async () => {
    // Given the account selected for native SAML
    const email = 'user@example.com';

    // When the app starts the flow with its native crypto provider
    const {startURL, codeVerifier, state: attemptState} = await startNativeSAMLAttempt(email);
    const {searchParams} = new URL(startURL);

    // Then the browser only gets a state and a challenge derived from the verifier
    expect(searchParams.get('email')).toBe(email);
    expect(searchParams.get('nativeSAMLState')).toBe(attemptState);
    expect(attemptState).toHaveLength(22);
    expect(searchParams.get('code_challenge')).toBe(createHash('sha256').update(codeVerifier).digest('base64url'));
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
    expect(callbackURL).toBe(androidCallbackURL);
});

describe('getNativeSAMLCallbackCode', () => {
    it.each([androidCallbackURL, iosCallbackURL])('accepts a code for the matching callback and attempt (%s)', (callbackURL) => {
        // Given a callback for the active sign-in attempt
        const url = `${callbackURL}?code=${code}&state=${state}`;

        // When the app reads the delivered code
        const result = getNativeSAMLCallbackCode(url, callbackURL, state);

        // Then it can proceed with the exchange on either platform
        expect(result).toBe(code);
    });

    it.each([
        ['an unrelated origin', `https://example.com/saml/native-callback?code=${code}&state=${state}`],
        ['a different path', `${androidCallbackURL}/extra?code=${code}&state=${state}`],
        ['another attempt', `${androidCallbackURL}?code=${code}&state=other-state`],
        ['duplicate state', `${androidCallbackURL}?code=${code}&state=${state}&state=${state}`],
        ['duplicate code', `${androidCallbackURL}?code=${code}&state=${state}&code=other-code`],
        ['a legacy token', `${androidCallbackURL}?json=${encodeURIComponent(JSON.stringify({shortLivedAuthToken: 'token'}))}`],
        ['no code', `${androidCallbackURL}?state=${state}`],
    ])('rejects a callback with %s', (_reason, url) => {
        // Given a callback that could not complete this attempt
        const expectedCallbackURL = androidCallbackURL;

        // When the app tries to read its code
        const result = getNativeSAMLCallbackCode(url, expectedCallbackURL, state);

        // Then no code is available to exchange
        expect(result).toBeNull();
    });
});
