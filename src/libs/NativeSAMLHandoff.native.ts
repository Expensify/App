/** Keeps the native SAML verifier in app memory until the browser hands back a code. */
import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import CONST_RUNTIME_DEFAULTS from '@src/CONST/runtimeDefaults';

import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import {getRandomValues, subtle} from 'react-native-quick-crypto';

import type WebCryptoProvider from './CloudflareAccess/getWebCrypto/types';

import {generatePKCEPair, generateState} from './CloudflareAccess/generatePKCE';
import {postSAMLLogin} from './LoginUtils';

// ASWebAuthenticationSession supports HTTPS callbacks starting in iOS 17.4.
const MIN_IOS_HTTPS_CALLBACK_MAJOR = 17;
const MIN_IOS_HTTPS_CALLBACK_MINOR = 4;
// Only these bundles have a webcredentials association on the production callback host.
const IOS_SAML_BUNDLE_IDS = new Set(['com.chat.expensify.chat', 'com.expensify.expensifylite']);

const crypto: WebCryptoProvider = {
    getRandomValues: (array) => {
        getRandomValues(array);
        return array;
    },
    sha256: (bytes) => subtle.digest('SHA-256', bytes),
};

function getCallbackURL(): string {
    // Staging builds normally use production SAML, which returns to the production App Link.
    const callbackBase = new URL(CONFIG.EXPENSIFY.SAML_URL).origin === CONST.EXPENSIFY_URL ? CONST_RUNTIME_DEFAULTS.NEW_EXPENSIFY_URL : CONFIG.EXPENSIFY.NEW_EXPENSIFY_URL;
    return new URL(CONST.NATIVE_SAML_CALLBACK_PATH, callbackBase).toString();
}

function supportsHTTPSCallback(): boolean {
    if (Platform.OS !== CONST.PLATFORM.IOS) {
        return true;
    }
    const [major = 0, minor = 0] = String(Platform.Version).split('.').map(Number);
    const isSupportedIOSVersion = major > MIN_IOS_HTTPS_CALLBACK_MAJOR || (major === MIN_IOS_HTTPS_CALLBACK_MAJOR && minor >= MIN_IOS_HTTPS_CALLBACK_MINOR);
    return isSupportedIOSVersion && IOS_SAML_BUNDLE_IDS.has(DeviceInfo.getBundleId()) && new URL(getCallbackURL()).origin === new URL(CONST_RUNTIME_DEFAULTS.NEW_EXPENSIFY_URL).origin;
}

async function startNativeSAMLAttempt(email: string) {
    const {codeChallenge, codeVerifier} = await generatePKCEPair(crypto);
    const state = generateState(crypto);
    const body = new FormData();
    body.append('email', email);
    body.append('code_challenge', codeChallenge);
    body.append('nativeSAMLState', state);
    const response = await postSAMLLogin(body);
    if (!response?.url) {
        throw new Error('SAML sign-in did not return an identity provider URL');
    }

    return {idpURL: response.url, callbackURL: getCallbackURL(), state, codeVerifier};
}

/** Reads the code only if the callback matches the active sign-in attempt. */
function getNativeSAMLCallbackCode(callbackURL: string, expectedCallbackURL: string, expectedState: string): string | null {
    try {
        const callback = new URL(callbackURL);
        const expected = new URL(expectedCallbackURL);
        if (
            callback.protocol !== 'https:' ||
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

export {getNativeSAMLCallbackCode, startNativeSAMLAttempt, supportsHTTPSCallback};
