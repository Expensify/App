import {formatE164PhoneNumber, getPhoneNumberWithoutSpecialChars, sanitizePhoneOrEmail} from '@libs/LoginUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {shouldCalculateBillBeforeClosingAccount} from '@src/pages/settings/Security/CloseAccount/CloseAccountPage';
import {shouldBlockCloseAccountAction} from '@src/pages/settings/Security/CloseAccount/CloseAccountValidateCodePage';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';

import createRandomPolicy from '../utils/collections/policies';

const validatePhoneOrEmail = (inputValue: string, storedValue: string, translate: (key: string) => string, countryCode?: number) => {
    const errors: {phoneOrEmail?: string} = {};

    if (inputValue && storedValue) {
        let isValid = false;

        if (Str.isValidEmail(storedValue)) {
            isValid = sanitizePhoneOrEmail(storedValue) === sanitizePhoneOrEmail(inputValue);
        } else {
            const normalizedStored = formatE164PhoneNumber(getPhoneNumberWithoutSpecialChars(storedValue), countryCode ?? CONST.DEFAULT_COUNTRY_CODE) ?? '';
            const normalizedInput = formatE164PhoneNumber(getPhoneNumberWithoutSpecialChars(inputValue), countryCode ?? CONST.DEFAULT_COUNTRY_CODE) ?? '';
            isValid = normalizedStored === normalizedInput;
        }

        if (!isValid) {
            errors.phoneOrEmail = translate('closeAccountPage.enterYourDefaultContactMethod');
        }
    }

    return errors;
};

describe('CloseAccountPage Validation', () => {
    const mockTranslate = () => 'Please enter your default contact method';

    describe('RuleBot guard validation', () => {
        it('Should block closing when the account is still enforcing a workspace RuleBot policy', () => {
            const policy = createRandomPolicy(1);
            const policies: OnyxCollection<Policy> = {
                policy1: {
                    ...policy,
                    ruleBotAccountID: 42,
                    rules: {
                        ...policy.rules,
                        agentRules: {
                            rule1: {ruleID: 'rule1', title: 'RuleBot rule', prompt: 'RuleBot rule', created: '2025-01-01 00:00:00'},
                        },
                    },
                },
            };

            expect(shouldBlockCloseAccountAction(42, policies, 'Leaving')).toBe(true);
            expect(shouldBlockCloseAccountAction(99, policies, 'Leaving')).toBe(false);
        });

        it('Should reject invalid deep links or direct route access that do not include a valid reason', () => {
            expect(shouldBlockCloseAccountAction(42, {}, undefined)).toBe(true);
            expect(shouldBlockCloseAccountAction(42, {}, '')).toBe(true);
        });
    });

    describe('Final bill check', () => {
        const OWNER_ACCOUNT_ID = 42;
        const createPolicy = (index: number, type: ValueOf<typeof CONST.POLICY.TYPE>, ownerAccountID: number, archivedDate?: string): Policy => ({
            ...createRandomPolicy(index, type),
            ownerAccountID,
            archivedDate,
        });

        it.each([
            ['one paid workspace', CONST.SUBSCRIPTION.TYPE.PAY_PER_USE, [createPolicy(1, CONST.POLICY.TYPE.TEAM, OWNER_ACCOUNT_ID)], true],
            ['one archived paid workspace', CONST.SUBSCRIPTION.TYPE.PAY_PER_USE, [createPolicy(1, CONST.POLICY.TYPE.CORPORATE, OWNER_ACCOUNT_ID, '2026-12-01 00:00:00')], true],
            [
                'two paid workspaces',
                CONST.SUBSCRIPTION.TYPE.PAY_PER_USE,
                [createPolicy(1, CONST.POLICY.TYPE.TEAM, OWNER_ACCOUNT_ID), createPolicy(2, CONST.POLICY.TYPE.TEAM, OWNER_ACCOUNT_ID)],
                false,
            ],
            ['an annual subscription', CONST.SUBSCRIPTION.TYPE.ANNUAL, [createPolicy(1, CONST.POLICY.TYPE.TEAM, OWNER_ACCOUNT_ID)], false],
            ['an invoiced subscription', CONST.SUBSCRIPTION.TYPE.INVOICING, [createPolicy(1, CONST.POLICY.TYPE.TEAM, OWNER_ACCOUNT_ID)], false],
            ['only a personal workspace', CONST.SUBSCRIPTION.TYPE.PAY_PER_USE, [createPolicy(1, CONST.POLICY.TYPE.PERSONAL, OWNER_ACCOUNT_ID)], false],
            ["only someone else's paid workspace", CONST.SUBSCRIPTION.TYPE.PAY_PER_USE, [createPolicy(1, CONST.POLICY.TYPE.TEAM, 99)], false],
        ])('Should decide whether to calculate the final bill before closing an account with %s', (_, subscriptionType, policyList, expected) => {
            // Given the workspaces of the account being closed
            const policies: OnyxCollection<Policy> = Object.fromEntries(policyList.map((policy) => [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy]));

            // When checking whether closing it needs to pay the final bill first
            // Then the bill is only calculated for a monthly subscription with exactly one paid workspace left, since that is the only case where it can be paid and the workspace deleted
            expect(shouldCalculateBillBeforeClosingAccount(subscriptionType, OWNER_ACCOUNT_ID, policies)).toBe(expected);
        });
    });

    describe('Phone Number Validation', () => {
        it('Should validate matching phone numbers in different formats', () => {
            const storedPhone = '+1 (234) 567-8901';
            const testCases = ['+1 (234) 567-8901', '+12345678901', '+1 234 567 8901'];
            const countryCode = 1;

            for (const inputPhone of testCases) {
                const errors = validatePhoneOrEmail(inputPhone, storedPhone, mockTranslate, countryCode);
                expect(errors.phoneOrEmail).toBeUndefined();
            }
        });

        it('Should reject non-matching phone numbers', () => {
            const storedPhone = '+1 (234) 567-8901';
            const wrongNumbers = ['+1 (234) 567-8902', '+1 (555) 123-4567', '+44 20 8759 9036'];
            const countryCode = 1;

            for (const inputPhone of wrongNumbers) {
                const errors = validatePhoneOrEmail(inputPhone, storedPhone, mockTranslate, countryCode);
                expect(errors.phoneOrEmail).toBe('Please enter your default contact method');
            }
        });

        it('Should handle international phone numbers', () => {
            const storedPhone = '+44 20 8759 9036';
            const validInputs = ['+44 20 8759 9036', '+442087599036', '44 20 8759 9036'];
            const countryCode = 44;

            for (const inputPhone of validInputs) {
                const errors = validatePhoneOrEmail(inputPhone, storedPhone, mockTranslate, countryCode);
                expect(errors.phoneOrEmail).toBeUndefined();
            }
        });
    });

    describe('Email Validation', () => {
        it('Should validate matching emails with different casing and spacing', () => {
            const storedEmail = 'user@example.com';
            const testCases = ['user@example.com', 'USER@EXAMPLE.COM', ' user@example.com ', 'User@Example.Com'];

            for (const inputEmail of testCases) {
                const errors = validatePhoneOrEmail(inputEmail, storedEmail, mockTranslate);
                expect(errors.phoneOrEmail).toBeUndefined();
            }
        });

        it('Should reject non-matching emails', () => {
            const storedEmail = 'user@example.com';
            const wrongEmails = ['different@example.com', 'user@different.com', 'user@example.net'];

            for (const inputEmail of wrongEmails) {
                const errors = validatePhoneOrEmail(inputEmail, storedEmail, mockTranslate);
                expect(errors.phoneOrEmail).toBe('Please enter your default contact method');
            }
        });
    });

    describe('Mixed Validation', () => {
        it('Should reject phone input when stored value is email', () => {
            const storedEmail = 'user@example.com';
            const phoneInput = '+1 (234) 567-8901';

            const errors = validatePhoneOrEmail(phoneInput, storedEmail, mockTranslate);
            expect(errors.phoneOrEmail).toBe('Please enter your default contact method');
        });

        it('Should reject email input when stored value is phone', () => {
            const storedPhone = '+1 (234) 567-8901';
            const emailInput = 'user@example.com';

            const errors = validatePhoneOrEmail(emailInput, storedPhone, mockTranslate);
            expect(errors.phoneOrEmail).toBe('Please enter your default contact method');
        });
    });

    describe('Edge Cases', () => {
        it('Should handle empty inputs', () => {
            const errors = validatePhoneOrEmail('', 'user@example.com', mockTranslate);
            expect(errors.phoneOrEmail).toBeUndefined();
        });

        it('Should handle invalid phone number formats', () => {
            const storedPhone = '+1 (234) 567-8901';
            const invalidInputs = ['invalid-phone', '123', 'not-a-number'];

            for (const inputPhone of invalidInputs) {
                const errors = validatePhoneOrEmail(inputPhone, storedPhone, mockTranslate);
                expect(errors.phoneOrEmail).toBe('Please enter your default contact method');
            }
        });
    });
});
