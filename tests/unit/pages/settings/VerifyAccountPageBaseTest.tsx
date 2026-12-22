import {act, render} from '@testing-library/react-native';

import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import {requestValidateCodeAction, validateSecondaryLogin} from '@libs/actions/User';

import VerifyAccountPageBase from '@pages/settings/VerifyAccountPageBase';

import CONST from '@src/CONST';
import type * as OnyxKeysModule from '@src/ONYXKEYS';
import type {Account} from '@src/types/onyx';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

const VALIDATE_CODE = '123456';
const PHONE_NUMBER = '+12025550123';
const FORMATTED_PHONE_NUMBER = '(202) 555-0123';

let mockAccount: Partial<Account> | undefined;
let mockLogins: Record<string, {errorFields: {validateLogin: Record<string, string>}}> | undefined;

jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({})));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string, ...params: unknown[]) => [key, ...params].join(' '),
        formatPhoneNumber: () => FORMATTED_PHONE_NUMBER,
    })),
);
jest.mock('@hooks/useOnyx', () => {
    const onyxKeys = jest.requireActual<typeof OnyxKeysModule>('@src/ONYXKEYS').default;
    return jest.fn((key: string) => {
        if (key === onyxKeys.ACCOUNT) {
            return [mockAccount];
        }
        if (key === onyxKeys.LOGINS) {
            return [mockLogins];
        }
        return [undefined];
    });
});
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@libs/actions/User', () => ({
    clearContactMethodErrors: jest.fn(),
    clearUnvalidatedNewContactMethodAction: jest.fn(),
    requestValidateCodeAction: jest.fn(),
    validateSecondaryLogin: jest.fn(),
}));

function getContentProps() {
    const props = jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0];
    if (!props) {
        throw new Error('Security code form did not render');
    }
    return props;
}

describe('VerifyAccountPageBase', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockAccount = undefined;
        mockLogins = undefined;
    });

    it('validates a phone login with the SMS domain and shows the formatted number', () => {
        // Given a phone login account, whose primaryLogin comes back from the backend without the SMS domain
        mockAccount = {primaryLogin: PHONE_NUMBER, validated: false};
        render(<VerifyAccountPageBase />);

        // When the user requests and submits the security code
        const {descriptionSecondary, handleSubmitForm, sendValidateCode} = getContentProps();
        act(() => {
            sendValidateCode();
            handleSubmitForm(VALIDATE_CODE);
        });

        // Then the request and submission use the same full phone login
        expect(requestValidateCodeAction).toHaveBeenCalledWith({email: `${PHONE_NUMBER}${CONST.SMS.DOMAIN}`, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT});
        expect(validateSecondaryLogin).toHaveBeenCalledWith(`${PHONE_NUMBER}${CONST.SMS.DOMAIN}`, VALIDATE_CODE);

        // And the user sees a readable phone number rather than the raw login
        expect(descriptionSecondary).toBe(`contacts.enterSecurityCode ${FORMATTED_PHONE_NUMBER}`);
    });

    it('passes a phone login validation error to the code form', () => {
        // Given the login list stores the validation error under the phone number with the SMS domain
        const errorTimestamp = '123';
        const validationError = {[errorTimestamp]: 'Incorrect or invalid magic code'};
        mockAccount = {primaryLogin: PHONE_NUMBER, validated: false};
        mockLogins = {[`${PHONE_NUMBER}${CONST.SMS.DOMAIN}`]: {errorFields: {validateLogin: validationError}}};

        // When the account verification page is rendered
        render(<VerifyAccountPageBase />);

        // Then the form receives the error so it can display the failed validation
        expect(getContentProps().validateError).toEqual(validationError);
    });

    it('validates an email login unchanged', () => {
        // Given an account with a work email as its primary contact
        const workEmail = 'user@example.com';
        mockAccount = {primaryLogin: workEmail, validated: false};
        render(<VerifyAccountPageBase />);

        // When the user requests and submits the security code
        const {descriptionSecondary, handleSubmitForm, sendValidateCode} = getContentProps();
        act(() => {
            sendValidateCode();
            handleSubmitForm(VALIDATE_CODE);
        });

        // Then the request, submission, and screen all use the work email
        expect(requestValidateCodeAction).toHaveBeenCalledWith({email: workEmail, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT});
        expect(validateSecondaryLogin).toHaveBeenCalledWith(workEmail, VALIDATE_CODE);
        expect(descriptionSecondary).toBe(`contacts.enterSecurityCode ${workEmail}`);
    });

    it('leaves the destination unset when no primary contact is available', () => {
        // Given the screen does not have a primary contact yet
        render(<VerifyAccountPageBase />);

        // When the screen requests a security code
        act(() => getContentProps().sendValidateCode());

        // Then the request leaves the destination unset so the existing fallback can apply
        expect(requestValidateCodeAction).toHaveBeenCalledWith({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT});
    });
});
