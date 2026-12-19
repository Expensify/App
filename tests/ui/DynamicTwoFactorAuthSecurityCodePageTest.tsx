import {act, render} from '@testing-library/react-native';

import ValidateCodeActionForm from '@components/ValidateCodeActionForm';

import Navigation from '@libs/Navigation/Navigation';

import DynamicTwoFactorAuthSecurityCodePage from '@pages/settings/Security/TwoFactorAuth/DynamicTwoFactorAuthSecurityCodePage';
import TwoFactorAuthWrapper from '@pages/settings/Security/TwoFactorAuth/TwoFactorAuthWrapper';

import {clearTwoFactorAuthData, getEnteredSecurityCode, isEnteredSecurityCodeRejected, rejectEnteredSecurityCode, setEnteredSecurityCode} from '@userActions/TwoFactorAuthActions';
import {requestValidateCodeAction} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
    },
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/security'));

jest.mock('@userActions/Session', () => ({
    clearAccountMessages: jest.fn(),
}));

jest.mock('@userActions/User', () => ({
    requestValidateCodeAction: jest.fn(),
}));

jest.mock('@components/ValidateCodeActionForm', () => jest.fn(() => null));

jest.mock('@pages/settings/Security/TwoFactorAuth/TwoFactorAuthWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));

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

const mockNavigate = jest.mocked(Navigation.navigate);

function getFormProps() {
    const props = jest.mocked(ValidateCodeActionForm).mock.calls.at(-1)?.at(0);
    if (!props) {
        throw new Error('The security code form did not render');
    }
    return props;
}

async function renderPage() {
    render(<DynamicTwoFactorAuthSecurityCodePage />);
    await act(async () => {
        await waitForBatchedUpdates();
    });
}

describe('DynamicTwoFactorAuthSecurityCodePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        clearTwoFactorAuthData(false);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await waitForBatchedUpdates();
    });

    it('opens the recovery codes step with the entered code at the start of setup', async () => {
        // Given a validated account starting 2FA setup, which hasn't saved its recovery codes yet
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false});
        await renderPage();

        // Then the form emails a security code for turning on 2FA, with no error, because no code was rejected
        getFormProps().sendValidateCode();
        expect(requestValidateCodeAction).toHaveBeenCalledWith({reasonCode: CONST.ENABLE_TWO_FACTOR_AUTH_VALIDATE_CODE_REASON});
        expect(getFormProps().initialValidateCodeError).toBeUndefined();

        // When the user enters the emailed code
        act(() => getFormProps().handleSubmitForm('123456'));

        // Then the code is kept for the verify step under the signed-in account, and the recovery codes step replaces this one,
        // so Back from it doesn't come here and email another code
        expect(getEnteredSecurityCode(1)).toBe('123456');
        expect(mockNavigate).toHaveBeenCalledWith('settings/security/two-factor-auth', {forceReplace: true});
    });

    it('leaves the flow on Back', async () => {
        // Given the security code step is open
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false});
        await renderPage();

        // When the user presses Back
        act(() => jest.mocked(TwoFactorAuthWrapper).mock.calls.at(-1)?.at(0)?.onBackButtonPress?.());

        // Then it returns to where setup started, because this is the first step
        expect(jest.mocked(Navigation.goBack)).toHaveBeenCalledWith('settings/security', expect.anything());
    });

    it('returns to the verify step with a new code after the server rejected the last one', async () => {
        // Given the user saved the recovery codes, and the server rejected the security code they sent from the verify step
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, codesAreCopied: true});
        setEnteredSecurityCode(1, '111111');
        rejectEnteredSecurityCode();
        await renderPage();

        // Then the form says why it asks for a code again
        expect(getFormProps().initialValidateCodeError).toBe('twoFactorAuth.securityCodeRejected');

        // When the user enters the new emailed code
        act(() => getFormProps().handleSubmitForm('222222'));

        // Then the new code is kept and the verify step replaces this one, because the recovery codes are already saved
        expect(getEnteredSecurityCode(1)).toBe('222222');
        expect(isEnteredSecurityCodeRejected(1)).toBe(false);
        expect(mockNavigate).toHaveBeenCalledWith('settings/security/two-factor-auth/verify', {forceReplace: true});
    });
});
