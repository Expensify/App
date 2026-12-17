import {act, render} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';

import DynamicVerifyPage from '@pages/settings/Security/TwoFactorAuth/DynamicVerifyPage';
import ToggleTwoFactorAuthForm from '@pages/settings/Security/TwoFactorAuth/ToggleTwoFactorAuthForm';

import {clearTwoFactorAuthData, getEnteredSecurityCode, isEnteredSecurityCodeRejected, setEnteredSecurityCode} from '@userActions/TwoFactorAuthActions';

import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
        isNavigationReady: jest.fn(() => Promise.resolve()),
    },
}));

let mockIsFocused = true;

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useNavigation: () => ({isFocused: () => mockIsFocused}),
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/security'));

jest.mock('@userActions/Session', () => ({
    clearAccountMessages: jest.fn(),
}));

jest.mock('@pages/settings/Security/TwoFactorAuth/ToggleTwoFactorAuthForm', () => jest.fn(() => null));

jest.mock('@pages/settings/Security/TwoFactorAuth/TwoFactorAuthWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));

jest.mock('@components/QRCode', () => jest.fn(() => null));

jest.mock('@components/FullscreenLoadingIndicator', () => jest.fn(() => null));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
    })),
);

jest.mock('@hooks/useThemeStyles', () => {
    const styleProxy: () => unknown = new Proxy(() => styleProxy, {
        get: () => styleProxy,
    });
    return jest.fn(() => styleProxy);
});

const SECURITY_CODE_ROUTE = 'settings/security/two-factor-auth/security-code';
const mockNavigate = jest.mocked(Navigation.navigate);

async function renderPage() {
    render(<DynamicVerifyPage />);
    await act(async () => {
        await waitForBatchedUpdates();
    });
}

describe('DynamicVerifyPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsFocused = true;
        await Onyx.clear();
        clearTwoFactorAuthData(false);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, codesAreCopied: true, twoFactorAuthSecretKey: 'ABCDEFGHIJKLMNOP'});
        await waitForBatchedUpdates();
    });

    it('opens the security code step in its place when it opens without a security code', async () => {
        // Given the user saved the recovery codes, and the security code they entered is gone because the app reloaded

        // When the verify step opens
        await renderPage();

        // Then the security code step replaces it, so the URL names the step on screen and Back from it leaves the flow
        expect(mockNavigate).toHaveBeenCalledWith(SECURITY_CODE_ROUTE, {forceReplace: true});
        expect(ToggleTwoFactorAuthForm).not.toHaveBeenCalled();
    });

    it('opens the security code step in its place when the server rejects the security code', async () => {
        // Given the user entered a security code and reached the verify step
        setEnteredSecurityCode(1, '123456');
        await renderPage();
        expect(mockNavigate).not.toHaveBeenCalled();
        const formProps = jest.mocked(ToggleTwoFactorAuthForm).mock.calls.at(-1)?.at(0);
        expect(formProps?.validateCode).toBe('123456');

        // When the server rejects that code
        act(() => formProps?.onInvalidValidateCode?.());

        // Then the security code step replaces this one to email a new code, and knows the last one was rejected so it can say so
        expect(getEnteredSecurityCode(1)).toBeUndefined();
        expect(isEnteredSecurityCodeRejected(1)).toBe(true);
        expect(mockNavigate).toHaveBeenCalledWith(SECURITY_CODE_ROUTE, {forceReplace: true});
    });

    it('ignores a security code rejection that arrives after the user left setup', async () => {
        // Given the user submitted the verify step, so the request holds the rejection callback until the server responds
        setEnteredSecurityCode(1, '123456');
        await renderPage();
        const formProps = jest.mocked(ToggleTwoFactorAuthForm).mock.calls.at(-1)?.at(0);

        // When the user closes setup before the response arrives, which removes the route while the page is still mounted for
        // the closing animation, and the server then rejects the security code
        mockIsFocused = false;
        act(() => formProps?.onInvalidValidateCode?.());

        // Then nothing opens the security code step over whatever the user opened next, so no new code is emailed
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(isEnteredSecurityCodeRejected(1)).toBe(false);
    });
});
