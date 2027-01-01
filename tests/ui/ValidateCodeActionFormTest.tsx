import {act, fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ValidateCodeActionForm from '@components/ValidateCodeActionForm';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => ({addListener: jest.fn(() => jest.fn())}),
    useFocusEffect: jest.fn(),
}));

jest.mock('@components/WideRHPContextProvider', () => ({
    useWideRHPState: () => ({wideRHPRouteKeys: []}),
}));

// The resend countdown renders HTML, which needs providers this test does not set up
jest.mock('@components/RenderHTML', () => {
    function MockRenderHTML() {
        return null;
    }
    return MockRenderHTML;
});

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn(),
    })),
);

function renderForm(initialValidateCodeError?: 'twoFactorAuth.securityCodeRejected') {
    return render(
        <OnyxListItemProvider>
            <ValidateCodeActionForm
                descriptionPrimary="Enter the code"
                initialValidateCodeError={initialValidateCodeError}
                handleSubmitForm={jest.fn()}
                clearError={jest.fn()}
                sendValidateCode={jest.fn()}
            />
        </OnyxListItemProvider>,
    );
}

describe('ValidateCodeActionForm', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('shows an initial error under the input until the user types', async () => {
        // Given the form opens because an earlier step rejected the code
        renderForm('twoFactorAuth.securityCodeRejected');
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then the error shows right away under the input, the same way the form's own validation errors show, without the user submitting first
        expect(screen.getByText('twoFactorAuth.securityCodeRejected')).toBeTruthy();

        // When the new code the form requested on mount is sent, which clears the input
        await act(async () => {
            await Onyx.merge(ONYXKEYS.VALIDATE_ACTION_CODE, {lastValidateCodeRequestedAt: Date.now()});
            await waitForBatchedUpdates();
        });

        // Then the error stays, because it tells the user why a new code was sent
        expect(screen.getByText('validateCodeModal.successfulNewCodeRequest')).toBeTruthy();
        expect(screen.getByText('twoFactorAuth.securityCodeRejected')).toBeTruthy();

        // When the user starts typing the new code
        fireEvent.changeText(screen.getByLabelText('common.securityCode, 6 common.digits'), '1');
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then the error goes away, like the form's own validation errors do
        expect(screen.queryByText('twoFactorAuth.securityCodeRejected')).toBeNull();
    });
});
