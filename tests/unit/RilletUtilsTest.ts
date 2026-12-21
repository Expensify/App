import {
    formatRilletBankAccountLabel,
    getRilletSettlementStreamBankAccountOptions,
    getRilletSettlementStreamFeedbackKey,
    getRilletSettlementStreamKey,
    isRilletSettlementStreamCurrency,
} from '@libs/RilletUtils';

import CONST from '@src/CONST';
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
