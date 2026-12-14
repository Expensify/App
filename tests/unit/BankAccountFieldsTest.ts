import {isCorpayCurrency} from '@libs/BankAccountFields';

describe('BankAccountFields', () => {
    describe('isCorpayCurrency', () => {
        it('returns true for a currency in the local fields mapping', () => {
            // Given EUR, which Corpay supports
            // When checking the currency
            const result = isCorpayCurrency('EUR');

            // Then it is a Corpay currency
            expect(result).toBe(true);
        });

        it('returns false for a currency outside the local fields mapping', () => {
            // Given CHF, which Corpay does not support
            // When checking the currency
            const result = isCorpayCurrency('CHF');

            // Then it is not a Corpay currency
            expect(result).toBe(false);
        });
    });
});
