/** Keeps the native SAML verifier in app memory until the browser hands back a code. */
import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import CONST_RUNTIME_DEFAULTS from '@src/CONST/runtimeDefaults';

import {Platform} from 'react-native';
import {getRandomValues, subtle} from 'react-native-quick-crypto';

import type WebCryptoProvider from './CloudflareAccess/getWebCrypto/types';

import {generatePKCEPair, generateState} from './CloudflareAccess/generatePKCE';
import Log from './Log';

// ASWebAuthenticationSession supports HTTPS callbacks starting in iOS 17.4.
const MIN_IOS_HTTPS_CALLBACK_MAJOR = 17;
const MIN_IOS_HTTPS_CALLBACK_MINOR = 4;

const crypto: WebCryptoProvider = {
    getRandomValues: (array) => {
        getRandomValues(array);
        return array;
    },
    sha256: (bytes) => subtle.digest('SHA-256', bytes),
};

function supportsHTTPSCallback(): boolean {
    if (Platform.OS !== CONST.PLATFORM.IOS) {
        return true;
    }
    const [major = 0, minor = 0] = String(Platform.Version).split('.').map(Number);
    return major > MIN_IOS_HTTPS_CALLBACK_MAJOR || (major === MIN_IOS_HTTPS_CALLBACK_MAJOR && minor >= MIN_IOS_HTTPS_CALLBACK_MINOR);
}

async function startNativeSAMLAttempt(email: string) {
    const {codeChallenge, codeVerifier} = await generatePKCEPair(crypto);
    const state = generateState(crypto);
    const useHTTPSCallback = supportsHTTPSCallback();
    const startURL = new URL(`${CONFIG.EXPENSIFY.SAML_URL}/login`);
    // Staging builds normally use production SAML, which returns to the production App Link.
    const httpsCallbackBase = startURL.origin === CONST.EXPENSIFY_URL ? CONST_RUNTIME_DEFAULTS.NEW_EXPENSIFY_URL : CONFIG.EXPENSIFY.NEW_EXPENSIFY_URL;
    const callbackURL = new URL(CONST.NATIVE_SAML_CALLBACK_PATH, useHTTPSCallback ? httpsCallbackBase : CONST.SAML_REDIRECT_URL).toString();
    startURL.searchParams.set('email', email);
    startURL.searchParams.set('code_challenge', codeChallenge);
    startURL.searchParams.set('nativeSAMLState', state);
    startURL.searchParams.set('nativeSAMLCallback', useHTTPSCallback ? 'https' : 'iosScheme');

    return {startURL: startURL.toString(), callbackURL, state, codeVerifier, useHTTPSCallback};
}

/** Reads the code only if the callback matches the active sign-in attempt. */
function getNativeSAMLCallbackCode(callbackURL: string, expectedCallbackURL: string, expectedState: string): string | null {
    try {
        const callback = new URL(callbackURL);
        const expected = new URL(expectedCallbackURL);
        if (
            callback.protocol !== expected.protocol ||
            callback.host !== expected.host ||
            callback.pathname !== expected.pathname ||
            callback.username ||
            callback.password ||
            callback.hash
        ) {
            return null;
        }

        const states = callback.searchParams.getAll('state');
        const codes = callback.searchParams.getAll('code');
        if (!expectedState || states.length !== 1 || states.at(0) !== expectedState || codes.length !== 1 || callback.searchParams.has('error')) {
            return null;
        }

        return codes.at(0) || null;
    } catch {
        return null;
    }
}

async function redeemNativeSAMLCode(code: string, codeVerifier: string, signal: AbortSignal): Promise<string> {
    const body = new FormData();
    body.append('nativeSAMLCode', code);
    body.append('code_verifier', codeVerifier);

    const response = await fetch(`${CONFIG.EXPENSIFY.SAML_URL}/nativeExchange`, {
        method: CONST.NETWORK.METHOD.POST,
        body,
        credentials: 'omit',
        signal,
    });
    if (!response.ok) {
        Log.hmmm('Native SAML code exchange returned an HTTP error', {status: response.status});
        throw new Error('SAML code exchange failed');
    }
    const result: unknown = await response.json().catch(() => null);
    if (typeof result !== 'object' || !result || !('shortLivedAuthToken' in result) || typeof result.shortLivedAuthToken !== 'string' || !result.shortLivedAuthToken) {
        Log.hmmm('Native SAML code exchange returned no token', {status: response.status});
        throw new Error('SAML code exchange returned no token');
    }
    return result.shortLivedAuthToken;
}

export {getNativeSAMLCallbackCode, redeemNativeSAMLCode, startNativeSAMLAttempt};
