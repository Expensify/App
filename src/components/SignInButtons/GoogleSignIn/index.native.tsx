import IconButton from '@components/SignInButtons/IconButton';

import getPlatform from '@libs/getPlatform';
import Log from '@libs/Log';

import {beginGoogleSignIn} from '@userActions/Session';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Locale from '@src/types/onyx/Locale';

import {GoogleSignin, isCancelledResponse, isErrorWithCode} from '@react-native-google-signin/google-signin';
import React from 'react';
import Onyx from 'react-native-onyx';

import type GoogleSignInProps from './types';

/**
 * Helper function returning webClientId based on a platform used
 */
function getWebClientId() {
    if (!CONFIG.IS_HYBRID_APP) {
        return CONFIG.GOOGLE_SIGN_IN.WEB_CLIENT_ID;
    }

    return getPlatform() === CONST.PLATFORM.ANDROID ? CONFIG.GOOGLE_SIGN_IN.HYBRID_APP.WEB_CLIENT_ID.ANDROID : CONFIG.GOOGLE_SIGN_IN.HYBRID_APP.WEB_CLIENT_ID.IOS;
}

/**
 * Google Sign In method for iOS and android that returns identityToken.
 */
async function googleSignInRequest(preferredLocale?: Locale) {
    GoogleSignin.configure({
        webClientId: getWebClientId(),
        iosClientId: CONFIG.IS_HYBRID_APP ? CONFIG.GOOGLE_SIGN_IN.HYBRID_APP.IOS_CLIENT_ID : CONFIG.GOOGLE_SIGN_IN.IOS_CLIENT_ID,
        offlineAccess: false,
    });

    // The package on android can sign in without prompting
    // the user which is not what we want. So we sign out
    // before signing in to ensure the user is prompted.
    GoogleSignin.signOut();

    try {
        const response = await GoogleSignin.signIn();

        // A cancelled sign-in resolves with a `cancelled` response, it does not reject
        if (isCancelledResponse(response)) {
            Log.info('[Google Sign In] Google Sign In cancelled');
            return;
        }
        beginGoogleSignIn(response.data.idToken, preferredLocale);
    } catch (error) {
        // Handle unexpected error shape
        if (!isErrorWithCode(error)) {
            Log.alert(`[Google Sign In] Google sign in failed: ${JSON.stringify(error)}`);
            return;
        }
        /** The logged code is useful for debugging any new errors that are not specifically handled. To decode, see:
          - The common status codes documentation: https://developers.google.com/android/reference/com/google/android/gms/common/api/CommonStatusCodes
          - The Google Sign In codes documentation: https://developers.google.com/android/reference/com/google/android/gms/auth/api/signin/GoogleSignInStatusCodes
        */
        Log.alert(`[Google Sign In] Error Code: ${error.code}. ${error.message}`, {}, false);
    }
}

/**
 * Google Sign In button for iOS.
 */
function GoogleSignIn({onPress = () => {}}: GoogleSignInProps) {
    const signInWithGoogle = async () => {
        const preferredLocale = await Onyx.get(ONYXKEYS.NVP_PREFERRED_LOCALE);
        googleSignInRequest(preferredLocale);
    };
    return (
        <IconButton
            onPress={() => {
                onPress();
                signInWithGoogle();
            }}
            provider={CONST.SIGN_IN_METHOD.GOOGLE}
        />
    );
}

export default GoogleSignIn;
