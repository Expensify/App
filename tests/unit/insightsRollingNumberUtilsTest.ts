import type {ShownNumber} from '@pages/Insights/charts/insightsRollingNumberUtils';
import {getNextShownNumber, getRollTarget, splitAroundValue, splitIntoParts, splitIntoWords, VALUE_PLACEHOLDER} from '@pages/Insights/charts/insightsRollingNumberUtils';

const SHOWN_NUMBER: ShownNumber = {formattedValue: '$99.00', value: 99, previousFormattedValue: '$99.00', isIncrease: true, shapeChangeCount: 0};

describe('insightsRollingNumberUtils', () => {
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
    });

    describe('splitIntoParts', () => {
        it('keeps each digit apart and groups the characters between them', () => {
            // Given an amount with a currency code, a space and a thousands separator
            // When it is split
            // Then every digit is its own part and the characters between digits form one part each
            expect(splitIntoParts('PLN 1,20')).toEqual([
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

            // Then it counts a new change of shape and keeps $99.00 to fade out
            expect(next).toEqual({
                formattedValue: '$100.00',
                value: 100,
                previousFormattedValue: '$99.00',
                isIncrease: true,
                shapeChangeCount: 1,
                fadingFormattedValue: '$99.00',
            });
        });

        it('rolls the digits when the number keeps its shape', () => {
            // Given $99.00 on screen
            // When it drops to $12.00, which has the same shape
            const next = getNextShownNumber(SHOWN_NUMBER, '$12.00', 12);

            // Then the digits roll down from $99.00 and nothing fades
            expect(next).toEqual({
                formattedValue: '$12.00',
                value: 12,
                previousFormattedValue: '$99.00',
                isIncrease: false,
                shapeChangeCount: 0,
                fadingFormattedValue: undefined,
            });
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

        it('returns nothing when the sentence leaves the number out', () => {
            // Given a translated sentence that spells the number out instead of showing it
            // When it is split
            // Then nothing comes back, so the sentence shows as plain text without rolling
            expect(splitAroundValue('One expense')).toBeUndefined();
        });
    });
});
