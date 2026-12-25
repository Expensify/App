import {render} from '@testing-library/react-native';

import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import WalletValidateCodePrompt from '@pages/EnablePayments/shared/WalletValidateCodePrompt';

import {requestValidateCodeAction} from '@userActions/User';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/usePrimaryContactMethod', () => () => 'user@expensify.com');
jest.mock('@libs/ErrorUtils', () => ({
    getLatestErrorMessageField: jest.fn(() => ({})),
}));
jest.mock('@userActions/User', () => ({
    requestValidateCodeAction: jest.fn(),
}));
jest.mock('@userActions/Wallet', () => ({
    clearWalletAdditionalDetailsErrors: jest.fn(),
}));

describe('WalletValidateCodePrompt', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('requests and tracks the validate code with the update_personal_details reason', () => {
        // Given the wallet validate code prompt is rendered
        render(
            <WalletValidateCodePrompt
                onConfirm={jest.fn()}
                onClose={jest.fn()}
            />,
        );

        // When the prompt sends a security code
        const validateCodeContentProps = jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0];
        validateCodeContentProps?.sendValidateCode();

        // Then it requests a code for updating personal details and passes the same reason to ValidateCodeActionContent
        expect(requestValidateCodeAction).toHaveBeenCalledWith({
            email: 'user@expensify.com',
            reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS,
        });
        expect(validateCodeContentProps?.validateCodeReasonCode).toBe(COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS);
    });
});
