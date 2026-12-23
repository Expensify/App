/**
 * Tests the native Apple sign-in buttons (iOS and Android), which ask the Apple SDK for a token and hand it to the Expensify sign-in.
 */
import {cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import AppleSignInAndroid from '@components/SignInButtons/AppleSignIn/index.android';
import AppleSignInIOS from '@components/SignInButtons/AppleSignIn/index.ios';

import Log from '@libs/Log';

import {beginAppleSignIn} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/Session', () => ({
    beginAppleSignIn: jest.fn(),
}));

const logAlertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
const mockBeginAppleSignIn = jest.mocked(beginAppleSignIn);
const mockPerformRequest = jest.fn<Promise<unknown>, unknown[]>();
const mockGetCredentialStateForUser = jest.fn<Promise<unknown>, unknown[]>();
const mockAndroidSignIn = jest.fn<Promise<unknown>, unknown[]>();

const AUTHORIZED_STATE = 1;
const IOS_CANCELED_CODE = '1001';
const ANDROID_CANCELLED_MESSAGE = 'SIGNIN_CANCELLED';

jest.mock('@invertase/react-native-apple-authentication', () => ({
    __esModule: true,
    default: {
        performRequest: (...args: unknown[]) => mockPerformRequest(...args),
        getCredentialStateForUser: (...args: unknown[]) => mockGetCredentialStateForUser(...args),
        Operation: {LOGIN: 1},
        Scope: {FULL_NAME: 0, EMAIL: 1},
        State: {AUTHORIZED: 1},
        Error: {CANCELED: '1001'},
    },
    appleAuthAndroid: {
        configure: jest.fn(),
        signIn: (...args: unknown[]) => mockAndroidSignIn(...args),
        ResponseType: {ALL: 'ALL'},
        Scope: {ALL: 'ALL'},
        Error: {SIGNIN_CANCELLED: 'SIGNIN_CANCELLED'},
    },
}));

const IDENTITY_TOKEN = 'appleIdentityToken';
const NON_DEFAULT_LOCALE = CONST.LOCALES.ES;

async function pressAppleSignInButton(AppleSignIn: typeof AppleSignInIOS) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <AppleSignIn />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();

    fireEvent.press(screen.getByLabelText(translateLocal('common.signInWithApple')));
    await waitForBatchedUpdatesWithAct();
}

describe.each([
    {platform: 'iOS', AppleSignIn: AppleSignInIOS},
    {platform: 'Android', AppleSignIn: AppleSignInAndroid},
])('AppleSignIn ($platform)', ({platform, AppleSignIn}) => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockPerformRequest.mockResolvedValue({user: 'appleUser', identityToken: IDENTITY_TOKEN});
        mockGetCredentialStateForUser.mockResolvedValue(AUTHORIZED_STATE);
        // eslint-disable-next-line @typescript-eslint/naming-convention -- the Apple Android SDK names the field id_token
        mockAndroidSignIn.mockResolvedValue({id_token: IDENTITY_TOKEN});
        await Onyx.merge(ONYXKEYS.NVP_PREFERRED_LOCALE, NON_DEFAULT_LOCALE);
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        // The button is unmounted first, so that clearing Onyx does not update a mounted component outside of act()
        cleanup();
        await Onyx.clear();
    });

    it('signs in to Expensify with the Apple token and the stored locale', async () => {
        // Given the user has a non-default preferred locale stored and the Apple SDK resolves with a token
        // When the user presses the Apple button
        await pressAppleSignInButton(AppleSignIn);

        // Then the stored locale reaches beginAppleSignIn along with the token, because the server creates a new account in that language
        expect(mockBeginAppleSignIn).toHaveBeenCalledTimes(1);
        expect(mockBeginAppleSignIn).toHaveBeenCalledWith(IDENTITY_TOKEN, NON_DEFAULT_LOCALE);
    });

    it('does not sign in when the user cancels the Apple sign-in', async () => {
        // Given the Apple SDK rejects with its cancellation error, which is how it reports the user closing the Apple prompt
        if (platform === 'iOS') {
            mockPerformRequest.mockRejectedValueOnce({code: IOS_CANCELED_CODE});
        } else {
            mockAndroidSignIn.mockRejectedValueOnce({message: ANDROID_CANCELLED_MESSAGE});
        }

        // When the user presses the Apple button
        await pressAppleSignInButton(AppleSignIn);

        // Then no sign-in is started, because a cancelled request has no token, and nothing is alerted, because cancelling is not an error
        expect(mockBeginAppleSignIn).not.toHaveBeenCalled();
        expect(logAlertSpy).not.toHaveBeenCalled();
    });
});
