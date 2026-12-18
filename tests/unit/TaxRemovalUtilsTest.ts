import {hasTaxRateValueChanged, shouldShowTaxRemovalAlert} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {Policy, Transaction, TransactionViolation} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';

const TAX_CODE = 'id_TAX_RATE_1';

const policy: Policy = {
    ...createRandomPolicy(1),
    taxRates: {name: 'Taxes', defaultExternalID: TAX_CODE, defaultValue: '5%', foreignTaxDefault: TAX_CODE, taxes: {[TAX_CODE]: {name: 'Tax Rate 1', value: '5%'}}},
};

const taxOutOfPolicyViolation: TransactionViolation = {name: CONST.VIOLATIONS.TAX_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION};

function buildTransaction(tax: Partial<Transaction>): Transaction {
    return {transactionID: '1', reportID: '1', amount: 100, currency: 'USD', created: '2026-12-01', merchant: 'Shop', comment: {}, ...tax};
}

describe('hasTaxRateValueChanged', () => {
    it.each([
        ['the expense has no tax code', {taxValue: '5%'}, false],
        ['the expense stores no tax value', {taxCode: TAX_CODE}, false],
        ['the stored value matches the rate', {taxCode: TAX_CODE, taxValue: '5%'}, false],
        ['the workspace changed the rate value', {taxCode: TAX_CODE, taxValue: '8%'}, true],
        ['the workspace deleted the rate', {taxCode: 'id_DELETED', taxValue: '5%'}, true],
    ])('returns the right result when %s', (_description, tax, expected) => {
        // Given an expense whose stored tax may differ from the workspace's current rate
        const transaction = buildTransaction(tax);

        // When checking whether the rate's value changed
        const result = hasTaxRateValueChanged(policy, transaction);

        // Then the row shows the stored value only when the rate no longer matches it
        expect(result).toBe(expected);
    });
});

describe('shouldShowTaxRemovalAlert', () => {
    it.each([
        ['tax tracking is off and the expense carries a tax', {isTaxEnabled: false}, [], true],
        ['tax tracking is on', {isTaxEnabled: true}, [], false],
        ['tax tracking is off on a time expense', {isTaxEnabled: false, isTime: true}, [], false],
        ['tax tracking is off on a per diem expense', {isTaxEnabled: false, isPerDiem: true}, [], false],
        ['a distance expense carries an out-of-policy tax', {isTaxEnabled: true, isDistance: true}, [taxOutOfPolicyViolation], true],
        ['a distance expense carries a valid tax', {isTaxEnabled: true, isDistance: true}, [], false],
    ])('returns the right result when %s', (_description, flags, violations, expected) => {
        // Given an expense that carries a tax
        const transaction = buildTransaction({taxCode: TAX_CODE, taxAmount: 5});

        // When checking whether its tax row can only remove the tax
        const result = shouldShowTaxRemovalAlert({transaction, violations, isDistance: false, isPerDiem: false, isTime: false, ...flags});

        // Then only a tax the workspace no longer allows is offered for removal
        expect(result).toBe(expected);
    });

    it('returns false when the expense carries no tax', () => {
        // Given an expense without any tax on a workspace that doesn't track tax
        const transaction = buildTransaction({});

        // When checking whether its tax row can only remove the tax
        const result = shouldShowTaxRemovalAlert({transaction, violations: [], isTaxEnabled: false, isDistance: false, isPerDiem: false, isTime: false});

        // Then there is nothing to remove
        expect(result).toBe(false);
    });
});
