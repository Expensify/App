import type {ShownNumber} from '@pages/Insights/charts/insightsRollingDigits';
import {finishShapeChange, getNextShownNumber, getRollTarget, splitAroundValue, splitIntoRuns, splitIntoWords, VALUE_PLACEHOLDER} from '@pages/Insights/charts/insightsRollingDigits';

const SHOWN_NUMBER: ShownNumber = {text: '$99.00', value: 99, previousText: '$99.00', isIncrease: true, shapeChangeCount: 0};

describe('insightsRollingDigits', () => {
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

        it('keeps rolling up when an interrupted digit has just passed its new target', () => {
            // Given a digit rolling up that has just passed 4
            // When the number keeps going up and the digit's new target is 4
            // Then it rolls on through 9 and 0 to the next 4 instead of going back
            expect(getRollTarget(4.2, 4, true)).toBeCloseTo(14);
        });
    });

    describe('splitIntoRuns', () => {
        it('keeps each digit apart and groups the characters between them', () => {
            // Given an amount with a currency code, a space and a thousands separator
            // When it is split
            // Then every digit is its own run and the characters between digits form one run each
            expect(splitIntoRuns('PLN 1,20')).toEqual([
                {index: 0, text: 'PLN '},
                {index: 4, digit: 1},
                {index: 5, text: ','},
                {index: 6, digit: 2},
                {index: 7, digit: 0},
            ]);
        });
    });

    describe('getNextShownNumber', () => {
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
    });
});
