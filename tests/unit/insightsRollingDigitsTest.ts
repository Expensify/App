import {getDigitShape, getRollOrders, getRollTarget, getShownDigit, splitAroundValue, VALUE_PLACEHOLDER} from '@pages/Insights/charts/insightsRollingDigits';

describe('insightsRollingDigits', () => {
    describe('getDigitShape', () => {
        it('gives numbers that differ only in their digits the same shape', () => {
            // Given two amounts with the same separators and number of digits
            // When their shapes are compared
            // Then they match, so the first can roll to the second
            expect(getDigitShape('$1,204.50')).toBe(getDigitShape('$9,871.03'));
        });

        it('gives a number that gains a digit another shape', () => {
            // Given an amount that crosses into six figures
            // When its shapes before and after are compared
            // Then they differ, so the number fades and slides instead of rolling
            expect(getDigitShape('$99,812.40')).not.toBe(getDigitShape('$100,214.75'));
            expect(getDigitShape('28%')).not.toBe(getDigitShape('25.1%'));
        });
    });

    describe('getRollOrders', () => {
        it('orders the changed digits from the right and skips the unchanged ones', () => {
            // Given an amount whose hundreds and cents changed
            // When the roll orders are worked out
            // Then the rightmost changed digit rolls first, and unchanged digits and separators keep 0
            expect(getRollOrders('$1,204.50', '$1,904.57')).toEqual([0, 0, 0, 1, 0, 0, 0, 0, 0]);
        });
    });

    describe('getRollTarget', () => {
        it('rolls up through 9 and 0', () => {
            // Given an 8 on screen that goes up to 1
            // When the target position is worked out
            // Then it rolls 8, 9, 0, 1
            expect(getRollTarget(8, 1, true)).toBe(11);
        });

        it('rolls down through 0 and 9', () => {
            // Given a 1 on screen that goes down to 8
            // When the target position is worked out
            // Then it rolls 1, 0, 9, 8
            expect(getRollTarget(1, 8, false)).toBe(-2);
        });

        it('starts from the digit on screen when a roll is interrupted', () => {
            // Given a digit partway through rolling up from 3 to 7, showing about a 5
            // When another update sends it to 6
            // Then it keeps going from the 5 instead of starting from 3 or 7
            expect(getRollTarget(4.8, 6, true)).toBe(6);
        });
    });

    describe('getShownDigit', () => {
        it('wraps roll positions past 9 and below 0 back to a digit', () => {
            // Given positions a digit reaches while rolling through 9 and 0
            // When the shown digit is worked out
            // Then each maps to the digit on screen
            expect(getShownDigit(11)).toBe(1);
            expect(getShownDigit(-2)).toBe(8);
        });
    });

    describe('splitAroundValue', () => {
        it('splits a sentence around its number', () => {
            // Given a translated sentence with the placeholder where the amount goes
            // When it is split
            // Then the words before and after the amount come back
            expect(splitAroundValue(`Not shown: ${VALUE_PLACEHOLDER} in future expenses.`)).toEqual(['Not shown: ', ' in future expenses.']);
        });

        it('returns undefined for a sentence without a number', () => {
            // Given a sentence that doesn't hold the placeholder
            // When it is split
            // Then there is nothing to split it around
            expect(splitAroundValue('No change')).toBeUndefined();
        });
    });
});
