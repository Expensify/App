import {act, fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as Session from '@libs/actions/Session';

import ChooseSSOOrValidateCode from '@pages/signin/ChooseSSOOrValidateCode';

import ONYXKEYS from '@src/ONYXKEYS';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: jest.fn((key: string) => key)})));

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));

jest.mock('@pages/signin/Terms', () => () => null);

jest.mock('@pages/signin/ChangeExpensifyLoginLink', () => () => null);

const LOGIN = 'saml-user@expensify.com';

describe('ChooseSSOOrValidateCode', () => {
    let resendValidateCodeSpy: jest.SpyInstance;

    beforeEach(() => {
        resendValidateCodeSpy = jest.spyOn(Session, 'resendValidateCode').mockImplementation(jest.fn());
    });

    afterEach(async () => {
        resendValidateCodeSpy.mockRestore();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('sends a sign-in code to the stored login and switches to the code form when the user picks the security code', async () => {
        // Given a SAML-enabled login that the user typed on the sign-in page
        await act(async () => {
            await Onyx.set(ONYXKEYS.CREDENTIALS, {login: LOGIN});
        });
        const setIsUsingValidateCode = jest.fn();
        render(
            <OnyxListItemProvider>
                <ChooseSSOOrValidateCode setIsUsingValidateCode={setIsUsingValidateCode} />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user picks the security code instead of single sign-on
        fireEvent.press(screen.getByText('samlSignIn.useSecurityCode'));
        await waitForBatchedUpdatesWithAct();

        // Then a sign-in code is sent to the stored login, and the page switches to the code form
        expect(resendValidateCodeSpy).toHaveBeenCalledWith({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.SIGN_IN}, LOGIN);
        expect(setIsUsingValidateCode).toHaveBeenCalledWith(true);
    });
});
