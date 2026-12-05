import {
    formatRilletBankAccountLabel,
    getRilletSettlementStreamBankAccountOptions,
    getRilletSettlementStreamFeedbackKey,
    getRilletSettlementStreamKey,
    isRilletSettlementStreamAvailable,
    isRilletSettlementStreamCurrency,
} from '@libs/RilletUtils';

import CONST from '@src/CONST';
import type {ExpensifyCardSettings} from '@src/types/onyx';
import type {RilletBankAccount, RilletConnectionData} from '@src/types/onyx/Policy';

import createMock from '../utils/createMock';

describe('RilletUtils', () => {
    describe('isRilletSettlementStreamCurrency', () => {
        it('accepts only GBP and EUR', () => {
            // Given supported and unsupported settlement currencies

            // When checking each currency against the guard
            // Then only GBP and EUR are recognized as UK/EU settlement streams
            expect(isRilletSettlementStreamCurrency(CONST.CURRENCY.GBP)).toBe(true);
            expect(isRilletSettlementStreamCurrency(CONST.CURRENCY.EUR)).toBe(true);
            expect(isRilletSettlementStreamCurrency(CONST.CURRENCY.USD)).toBe(false);
            expect(isRilletSettlementStreamCurrency(undefined)).toBe(false);
        });
    });

    describe('getRilletSettlementStreamKey and getRilletSettlementStreamFeedbackKey', () => {
        it('builds backend stream keys and offline feedback keys', () => {
            // Given the GBP and EUR stream currencies

            // When deriving stream keys and feedback keys
            const gbpKey = getRilletSettlementStreamKey(CONST.CURRENCY.GBP);
            const eurKey = getRilletSettlementStreamKey(CONST.CURRENCY.EUR);

            // Then they match the backend contract and Onyx feedback format
            expect(gbpKey).toBe('GB:GBP');
            expect(eurKey).toBe('GB:EUR');
            expect(getRilletSettlementStreamFeedbackKey(gbpKey, CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED)).toBe('settlementStream_GB:GBP_enabled');
            expect(getRilletSettlementStreamFeedbackKey(eurKey, CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID)).toBe('settlementStream_GB:EUR_bankAccountID');
        });
    });

    describe('isRilletSettlementStreamAvailable', () => {
        it('matches the UK/EU card program currency case-insensitively without relying on US card settings', () => {
            // Given workspaces with UK/EU card programs settling in GBP (uppercase and lowercase)
            const cardSettings = {
                feed: createMock<ExpensifyCardSettings>({
                    [CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP},
                }),
            };
            const lowercaseCardSettings = {
                feed: createMock<ExpensifyCardSettings>({
                    [CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: 'gbp'},
                }),
            };

            // When checking availability for GBP and EUR
            const isGBPAvailable = isRilletSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.GBP);
            const isLowercaseGBPAvailable = isRilletSettlementStreamAvailable(true, lowercaseCardSettings, undefined, CONST.CURRENCY.GBP);
            const isEURAvailable = isRilletSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.EUR);

            // Then GBP is available regardless of case and EUR is hidden
            expect(isGBPAvailable).toBe(true);
            expect(isLowercaseGBPAvailable).toBe(true);
            expect(isEURAvailable).toBe(false);
        });

        it('offers both GBP and EUR when an older UK/EU feed has no saved currency', () => {
            // Given a UK/EU card program with a settlement bank account but no saved currency
            const cardSettings = {
                feed: createMock<ExpensifyCardSettings>({
                    [CONST.COUNTRY.GB]: {paymentBankAccountID: 123},
                }),
            };

            // When checking availability for GBP and EUR
            // Then both streams are offered so the admin can configure the one that applies
            expect(isRilletSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.GBP)).toBe(true);
            expect(isRilletSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.EUR)).toBe(true);
        });

        it('keeps an already enabled stream available even when Expensify Cards are disabled', () => {
            // Given a workspace where Expensify Cards were disabled while GBP syncing is still enabled
            const cardSettings = {};

            // When checking availability for the enabled stream
            const isAvailable = isRilletSettlementStreamAvailable(false, cardSettings, {enabled: true, bankAccountID: 'gbp-1'}, CONST.CURRENCY.GBP);

            // Then the stream stays available so the admin can turn it off
            expect(isAvailable).toBe(true);
        });

        it('hides disabled streams when Expensify Cards are disabled or no UK/EU program exists', () => {
            // Given a workspace with only a US card program
            const usOnlySettings = {
                feed: createMock<ExpensifyCardSettings>({paymentBankAccountID: 123}),
            };

            // When checking availability for GBP
            // Then GBP is hidden
            expect(isRilletSettlementStreamAvailable(true, usOnlySettings, undefined, CONST.CURRENCY.GBP)).toBe(false);
            expect(isRilletSettlementStreamAvailable(false, usOnlySettings, {enabled: false}, CONST.CURRENCY.GBP)).toBe(false);
        });
    });

    describe('getRilletSettlementStreamBankAccountOptions', () => {
        it('returns only active bank accounts matching the stream currency', () => {
            // Given Rillet bank accounts across currencies and statuses
            const data: RilletConnectionData = {
                bankAccounts: [
                    createMock<RilletBankAccount>({
                        id: 'gbp-active',
                        name: 'UK Operating',
                        bankName: 'Barclays',
                        accountCode: '1010',
                        currency: 'GBP',
                        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
                    }),
                    createMock<RilletBankAccount>({
                        id: 'gbp-lower',
                        name: 'UK Reserve',
                        bankName: 'Barclays',
                        accountCode: '1011',
                        currency: 'gbp',
                        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
                    }),
                    createMock<RilletBankAccount>({
                        id: 'gbp-inactive',
                        name: 'UK Closed',
                        bankName: 'Barclays',
                        accountCode: '1012',
                        currency: 'GBP',
                        status: CONST.RILLET_ACCOUNT_STATUS.INACTIVE,
                    }),
                    createMock<RilletBankAccount>({
                        id: 'eur-active',
                        name: 'EU Operating',
                        bankName: 'HSBC',
                        accountCode: '1020',
                        currency: 'EUR',
                        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
                    }),
                    createMock<RilletBankAccount>({
                        id: 'usd-active',
                        name: 'US Operating',
                        bankName: 'Mercury',
                        accountCode: '1000',
                        currency: 'USD',
                        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
                    }),
                    createMock<RilletBankAccount>({
                        id: 'no-currency',
                        name: 'Unknown Currency',
                        bankName: 'Mercury',
                        accountCode: '1030',
                        currency: '',
                        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
                    }),
                ],
            };

            // When filtering bank accounts for the GBP stream
            const options = getRilletSettlementStreamBankAccountOptions(CONST.CURRENCY.GBP, data);

            // Then only active GBP bank accounts are returned
            expect(options.map((account) => account.id)).toEqual(['gbp-active', 'gbp-lower']);
        });
    });

    describe('formatRilletBankAccountLabel', () => {
        it('joins accountCode and name and omits missing accountCode', () => {
            // Given Rillet bank accounts with and without an account code
            const withCode = createMock<RilletBankAccount>({
                id: 'gbp-with-code',
                name: 'UK Operating',
                accountCode: '1010',
            });
            const withoutCode = createMock<RilletBankAccount>({
                id: 'gbp-without-code',
                name: 'UK Reserve',
                accountCode: '',
            });
            const undefinedCode = createMock<RilletBankAccount>({
                id: 'gbp-undefined-code',
                name: 'UK Treasury',
                accountCode: undefined,
            });

            // When formatting each bank account label
            // Then the code is prepended only when present
            expect(formatRilletBankAccountLabel(withCode)).toBe('1010 UK Operating');
            expect(formatRilletBankAccountLabel(withoutCode)).toBe('UK Reserve');
            expect(formatRilletBankAccountLabel(undefinedCode)).toBe('UK Treasury');
        });
    });
});
