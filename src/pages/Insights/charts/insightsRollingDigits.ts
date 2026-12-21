/**
 * Helpers for rolling a number's digits like an odometer. A digit's roll position is a running count of the digits it rolled through,
 * so a digit that rolls up from 8 to 1 goes from 8 to 11 and one that rolls down from 1 to 8 goes from 1 to -2.
 */

const DIGIT_COUNT = 10;

/** Marks where a translated sentence puts the number that rolls, as a private use character that real text never contains */
const VALUE_PLACEHOLDER = '\uE000';

function isDigit(character: string | undefined): boolean {
    return !!character && character >= '0' && character <= '9';
}

/** Returns the digit a roll position shows, from 0 to 9 */
function getShownDigit(position: number): number {
    'worklet';

    return ((position % DIGIT_COUNT) + DIGIT_COUNT) % DIGIT_COUNT;
}

/**
 * Replaces each digit with 0, so two numbers with the same result differ only in their digits and can roll from one to the other.
 * Any other change, like a digit gained or lost, needs a different animation.
 */
function getDigitShape(text: string): string {
    return text.replaceAll(/[0-9]/g, '0');
}

/** Returns each character's place among the digits that changed, counted from the right, so the rightmost changed digit rolls first */
function getRollOrders(previousText: string, text: string): number[] {
    const characters = [...text];
    const previousCharacters = [...previousText];
    const orders: number[] = characters.map(() => 0);
    let order = 0;
    for (let index = characters.length - 1; index >= 0; index--) {
        const character = characters.at(index);
        if (isDigit(character) && character !== previousCharacters.at(index)) {
            orders[index] = order;
            order++;
        }
    }
    return orders;
}

/** Returns the roll position a digit rolls to from the one on screen, going through 9 and 0 when it passes them */
function getRollTarget(position: number, digit: number, isIncrease: boolean): number {
    const start = Math.round(position);
    const startDigit = getShownDigit(start);
    const steps = isIncrease ? getShownDigit(digit - startDigit) : -getShownDigit(startDigit - digit);
    return start + steps;
}

/** Splits a translated sentence into the text before and after its number, or returns undefined when it has no VALUE_PLACEHOLDER */
function splitAroundValue(sentence: string): [string, string] | undefined {
    const index = sentence.indexOf(VALUE_PLACEHOLDER);
    if (index < 0) {
        return undefined;
    }
    return [sentence.slice(0, index), sentence.slice(index + VALUE_PLACEHOLDER.length)];
}

export {DIGIT_COUNT, VALUE_PLACEHOLDER, getDigitShape, getRollOrders, getRollTarget, getShownDigit, isDigit, splitAroundValue};
