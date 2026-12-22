import type {ShownNumber} from '@pages/Insights/charts/insightsRollingDigits';
import {
    finishShapeChange,
    getDigitShape,
    getNextShownNumber,
    getRollOrders,
    getRollTarget,
    getShownDigit,
    splitAroundValue,
    splitIntoRuns,
    splitIntoWords,
    VALUE_PLACEHOLDER,
} from '@pages/Insights/charts/insightsRollingDigits';

const SHOWN_NUMBER: ShownNumber = {text: '$99.00', value: 99, previousText: '$99.00', isIncrease: true, shapeChangeCount: 0};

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
            expect(getRollTarget(4.8, 6, true)).toBeCloseTo(6);
        });

        it('keeps rolling up when an interrupted digit has just passed its new target', () => {
            // Given a digit rolling up that has just passed 4
            // When the number keeps going up and the digit's new target is 4
            // Then it rolls on through 9 and 0 to the next 4 instead of going back
            expect(getRollTarget(4.2, 4, true)).toBeCloseTo(14);
        });

        it('keeps rolling down when an interrupted digit has just passed its new target', () => {
            // Given a digit rolling down that has just passed 5
            // When the number keeps going down and the digit's new target is 5
            // Then it rolls on through 0 and 9 to the next 5 instead of going back
            expect(getRollTarget(4.8, 5, false)).toBeCloseTo(-5);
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

    describe('splitIntoRuns', () => {
        it('keeps each digit apart and groups the characters between them', () => {
            // Given an amount with a currency symbol, a thousands separator and a decimal point
            // When it is split
            // Then every digit is its own run and each separator is a run at the index it starts at
            expect(splitIntoRuns('$1,204.5')).toEqual([
                {index: 0, text: '$'},
                {index: 1, digit: 1},
                {index: 2, text: ','},
                {index: 3, digit: 2},
                {index: 4, digit: 0},
                {index: 5, digit: 4},
                {index: 6, text: '.'},
                {index: 7, digit: 5},
            ]);
        });

        it('groups consecutive characters that are not digits into one run', () => {
            // Given a currency written with letters and a space before the amount
            // When it is split
            // Then the letters and space form one run before the digits
            expect(splitIntoRuns('PLN 12')).toEqual([
                {index: 0, text: 'PLN '},
                {index: 4, digit: 1},
                {index: 5, digit: 2},
            ]);
        });
    });

    describe('getNextShownNumber', () => {
        it('rolls a number of the same shape without changing its shape', () => {
            // Given $99.00 on screen
            // When it changes to $42.00
            const next = getNextShownNumber(SHOWN_NUMBER, '$42.00', 42);

            // Then its digits roll down from $99.00 and no change of shape starts
            expect(next).toEqual({text: '$42.00', value: 42, previousText: '$99.00', isIncrease: false, shapeChangeCount: 0});
        });

        it('starts a change of shape when the number gains a digit', () => {
            // Given $99.00 on screen
            // When it grows to $100.00
            const next = getNextShownNumber(SHOWN_NUMBER, '$100.00', 100);

            // Then the new number gets its own layer and $99.00 is kept to fade out
            expect(next).toEqual({
                text: '$100.00',
                value: 100,
                previousText: '$99.00',
                isIncrease: true,
                shapeChangeCount: 1,
                shapeChange: {fadingText: '$99.00', isIncrease: true},
            });
        });

        it('keeps the change of shape going when the new number rolls before it ends', () => {
            // Given $99.00 still fading out after the number dropped to $9.00
            const fading = getNextShownNumber(SHOWN_NUMBER, '$9.00', 9);

            // When it goes up to $9.50, which has the same shape as $9.00
            const next = getNextShownNumber(fading, '$9.50', 9.5);

            // Then the digits roll up while $99.00 keeps fading the way it started
            expect(next).toMatchObject({previousText: '$9.00', isIncrease: true, shapeChangeCount: 1, shapeChange: {fadingText: '$99.00', isIncrease: false}});
        });
    });

    describe('finishShapeChange', () => {
        it('ends the change of shape once its old number has faded out', () => {
            // Given a number that just grew from $99.00 to $100.00
            const changed = getNextShownNumber(SHOWN_NUMBER, '$100.00', 100);

            // When the fade of that change ends
            // Then the number goes back to its usual layout
            expect(finishShapeChange(changed, 1).shapeChange).toBeUndefined();
        });

        it('keeps a newer change of shape when an older fade ends', () => {
            // Given a number that grew to $100.00 and then shrank to $9.00 before the first fade ended
            const changedTwice = getNextShownNumber(getNextShownNumber(SHOWN_NUMBER, '$100.00', 100), '$9.00', 9);

            // When the first fade ends
            // Then the second change keeps going, so $100.00 still fades out
            expect(finishShapeChange(changedTwice, 1).shapeChange).toEqual({fadingText: '$100.00', isIncrease: false});
        });
    });

    describe('splitIntoWords', () => {
        it('keeps the spaces with the words, so the words read the same side by side', () => {
            // Given the text after a number in a translated sentence
            // When it is split into words
            // Then joining the words gives the text back, with each word wrapping on its own
            expect(splitIntoWords(' in future expenses.')).toEqual([
                {index: 0, text: ' in '},
                {index: 4, text: 'future '},
                {index: 11, text: 'expenses.'},
            ]);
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
