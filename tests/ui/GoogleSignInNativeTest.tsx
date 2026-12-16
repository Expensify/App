/**
 * Tests the native Google sign-in button, which asks the Google SDK for an ID token and hands it to the Expensify sign-in.
 */
import {cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import GoogleSignIn from '@components/SignInButtons/GoogleSignIn';

import Log from '@libs/Log';

import {beginGoogleSignIn} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {SignInResponse} from '@react-native-google-signin/google-signin';

import {GoogleSignin} from '@react-native-google-signin/google-signin';
import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/Session', () => ({
    beginGoogleSignIn: jest.fn(),
}));

const mockBeginGoogleSignIn = jest.mocked(beginGoogleSignIn);
const mockSignIn = jest.mocked(GoogleSignin.signIn);
const logInfoSpy = jest.spyOn(Log, 'info');
const logAlertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});

const ID_TOKEN = 'googleIdToken';
const SUCCESS_RESPONSE: SignInResponse = {
    type: 'success',
    data: {
        idToken: ID_TOKEN,
        serverAuthCode: null,
        scopes: [],
        user: {
            id: 'googleUserId',
            email: 'user@example.com',
            name: 'Test User',
            givenName: 'Test',
            familyName: 'User',
            photo: null,
        },
    },
};
const CANCELLED_RESPONSE: SignInResponse = {type: 'cancelled', data: null};

// The status code Google Play services reports when the app is not registered for OAuth
const DEVELOPER_ERROR_CODE = '10';
const DEVELOPER_ERROR_MESSAGE = 'DEVELOPER_ERROR';

async function pressGoogleSignInButton() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <GoogleSignIn />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();

    fireEvent.press(screen.getByLabelText(translateLocal('common.signInWithGoogle')));
    await waitForBatchedUpdatesWithAct();
}

describe('GoogleSignIn (native)', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.merge(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        // The button is unmounted first, so that clearing Onyx does not update a mounted component outside of act()
        cleanup();
        await Onyx.clear();
    });

    it('signs in to Expensify with the ID token of a successful Google sign-in', async () => {
        // Given the Google SDK resolves with a success response, which carries the ID token under `data`
        mockSignIn.mockResolvedValueOnce(SUCCESS_RESPONSE);

        // When the user presses the Google button
        await pressGoogleSignInButton();

        // Then the token is handed to the Expensify sign-in with the preferred locale, because the server authenticates the user with the token
        // and creates a new account in that language
        expect(mockBeginGoogleSignIn).toHaveBeenCalledTimes(1);
        expect(mockBeginGoogleSignIn).toHaveBeenCalledWith(ID_TOKEN, CONST.LOCALES.EN);
        expect(logAlertSpy).not.toHaveBeenCalled();
    });

    it('does not sign in or alert when the user cancels the Google sign-in', async () => {
        // Given the Google SDK resolves with a cancelled response, which is how it reports the user closing the Google prompt
        mockSignIn.mockResolvedValueOnce(CANCELLED_RESPONSE);

        // When the user presses the Google button
        await pressGoogleSignInButton();

        // Then no sign-in is started, because a cancelled response has no token, and nothing is alerted, because cancelling is not an error
        expect(mockBeginGoogleSignIn).not.toHaveBeenCalled();
        expect(logAlertSpy).not.toHaveBeenCalled();
        expect(logInfoSpy).toHaveBeenCalledWith('[Google Sign In] Google Sign In cancelled');
    });

    it('alerts with the error code when the Google sign-in rejects with one', async () => {
        // Given the Google SDK rejects with an error that has a status code, which is how it reports a failed sign-in
        mockSignIn.mockRejectedValueOnce(Object.assign(new Error(DEVELOPER_ERROR_MESSAGE), {code: DEVELOPER_ERROR_CODE}));

        // When the user presses the Google button
        await pressGoogleSignInButton();

        // Then the code and message are alerted, because the code is what identifies the failure when debugging, and no sign-in is started
        expect(logAlertSpy).toHaveBeenCalledWith(`[Google Sign In] Error Code: ${DEVELOPER_ERROR_CODE}. ${DEVELOPER_ERROR_MESSAGE}`, {}, false);
        expect(mockBeginGoogleSignIn).not.toHaveBeenCalled();
    });

    it('alerts with the whole error when the Google sign-in rejects without a code', async () => {
        // Given the Google SDK rejects with an error that has no status code, which is a shape we do not expect from it
        const error = new Error('Unexpected failure');
        mockSignIn.mockRejectedValueOnce(error);

        // When the user presses the Google button
        await pressGoogleSignInButton();

        // Then the serialized error is alerted, because without a code it is the only information left to debug with, and no sign-in is started
        expect(logAlertSpy).toHaveBeenCalledWith(`[Google Sign In] Google sign in failed: ${JSON.stringify(error)}`);
        expect(mockBeginGoogleSignIn).not.toHaveBeenCalled();
    });
});
