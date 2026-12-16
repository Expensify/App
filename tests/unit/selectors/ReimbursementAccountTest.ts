import CONST from '@src/CONST';
import type {BankAccount, BankAccountList, ReimbursementAccount} from '@src/types/onyx';

import {hasOtherEligibleBusinessBankAccountsSelector, isOnfidoSetupCompleteSelector} from '@selectors/ReimbursementAccount';

import createMock from '../../utils/createMock';

const CURRENCY = 'USD';

function createBankAccount(methodID: number, overrides?: {currency?: string; state?: string; type?: string}): BankAccount {
    return {
        methodID,
        bankCurrency: overrides?.currency ?? CURRENCY,
        bankCountry: CONST.COUNTRY.US,
        accountData: {
            state: overrides?.state ?? CONST.BANK_ACCOUNT.STATE.OPEN,
            type: overrides?.type ?? CONST.BANK_ACCOUNT.TYPE.BUSINESS,
        },
    };
}

describe('hasOtherEligibleBusinessBankAccountsSelector', () => {
    it('returns false when the bank account list is undefined or empty', () => {
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, undefined)(undefined)).toBe(false);
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, undefined)({})).toBe(false);
    });

    it('returns false when the currency is undefined', () => {
        const bankAccountList: BankAccountList = {a1: createBankAccount(1)};
        expect(hasOtherEligibleBusinessBankAccountsSelector(undefined, undefined)(bankAccountList)).toBe(false);
    });

    it('returns true when there is an open business bank account in the matching currency', () => {
        const bankAccountList: BankAccountList = {a1: createBankAccount(1)};
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, undefined)(bankAccountList)).toBe(true);
    });

    it('returns true for partially set up business bank accounts (SETUP, VERIFYING, PENDING)', () => {
        for (const state of [CONST.BANK_ACCOUNT.STATE.SETUP, CONST.BANK_ACCOUNT.STATE.VERIFYING, CONST.BANK_ACCOUNT.STATE.PENDING]) {
            const bankAccountList: BankAccountList = {a1: createBankAccount(1, {state})};
            expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, undefined)(bankAccountList)).toBe(true);
        }
    });

    it('ignores accounts in a non-eligible state (e.g. DELETED)', () => {
        const bankAccountList: BankAccountList = {a1: createBankAccount(1, {state: CONST.BANK_ACCOUNT.STATE.DELETED})};
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, undefined)(bankAccountList)).toBe(false);
    });

    it('ignores accounts with a mismatched currency', () => {
        const bankAccountList: BankAccountList = {a1: createBankAccount(1, {currency: 'EUR'})};
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, undefined)(bankAccountList)).toBe(false);
    });

    it('ignores personal (non-business) bank accounts', () => {
        const bankAccountList: BankAccountList = {a1: createBankAccount(1, {type: CONST.BANK_ACCOUNT.TYPE.PERSONAL})};
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, undefined)(bankAccountList)).toBe(false);
    });

    it('excludes the current bank account by methodID', () => {
        const bankAccountList: BankAccountList = {a1: createBankAccount(1)};
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, 1)(bankAccountList)).toBe(false);
    });

    it('returns true when another eligible account exists besides the excluded one', () => {
        const bankAccountList: BankAccountList = {
            a1: createBankAccount(1),
            a2: createBankAccount(2),
        };
        expect(hasOtherEligibleBusinessBankAccountsSelector(CURRENCY, 1)(bankAccountList)).toBe(true);
    });
});

describe('isOnfidoSetupCompleteSelector', () => {
    it('returns undefined when the reimbursement account or its ACH data is missing', () => {
        // Given the reimbursement account has not loaded, or has no ACH data yet
        // When the selector runs
        // Then it returns undefined, so the identity step does not skip Onfido
        expect(isOnfidoSetupCompleteSelector(undefined)).toBeUndefined();
        expect(isOnfidoSetupCompleteSelector({})).toBeUndefined();
    });

    it('returns the stored Onfido completion flag', () => {
        // Given ACH data that records whether Onfido finished
        // When the selector runs
        // Then it returns that flag, which the identity step uses to skip straight to the next step
        expect(isOnfidoSetupCompleteSelector(createMock<ReimbursementAccount>({achData: {isOnfidoSetupComplete: true}}))).toBe(true);
        expect(isOnfidoSetupCompleteSelector(createMock<ReimbursementAccount>({achData: {isOnfidoSetupComplete: false}}))).toBe(false);
    });
});
