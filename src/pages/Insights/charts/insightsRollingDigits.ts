/**
 * Helpers for rolling a number's digits like an odometer. A digit's roll position counts on past 9 and below 0, and the digit
 * it shows is the position modulo 10, so rolling up from 8 to 1 moves the position from 8 to 11, through 9 and 0.
 */

import {isNumeric} from '@libs/ValidationUtils';

const DIGIT_COUNT = 10;

/** Marks where a translated sentence puts the number that rolls, as a private use character that real text never contains */
const VALUE_PLACEHOLDER = '\uE000';

/** Returns the digit a roll position shows, from 0 to 9 */
function getShownDigit(position: number): number {
    'worklet';

    return ((position % DIGIT_COUNT) + DIGIT_COUNT) % DIGIT_COUNT;
}

/** Returns whether the digits can roll from one number to the other in place, so $9.00 rolls to $1.00 but fades into $10.00 */
function canRollBetween(previousText: string, text: string): boolean {
    const getShape = (number: string) => number.replaceAll(/[0-9]/g, '0');
    return getShape(previousText) === getShape(text);
}

/** Returns each character's place among the digits that changed, counted from the right, so the rightmost changed digit rolls first */
function getRollOrders(previousText: string, text: string): number[] {
    const previousCharacters = [...previousText];
    const isDigitChanged = [...text].map((character, index) => isNumeric(character) && character !== previousCharacters.at(index));
    return isDigitChanged.map((isChanged, index) => (isChanged ? isDigitChanged.slice(index + 1).filter(Boolean).length : 0));
}

/** Returns the roll position a digit rolls to from where it is on screen, rolling up when the number grew and down when it shrank */
function getRollTarget(position: number, digit: number, isIncrease: boolean): number {
    return position + (isIncrease ? getShownDigit(digit - position) : -getShownDigit(position - digit));
}

/** A digit of a formatted number, or a run of the other characters between its digits */
type NumberRun = {index: number; digit: number} | {index: number; text: string};

function splitIntoRuns(text: string): NumberRun[] {
    return [...text.matchAll(/[0-9]|[^0-9]+/g)].map(({index, 0: run}) => (isNumeric(run) ? {index, digit: Number(run)} : {index, text: run}));
}

type ShownNumber = {
    formattedValue: string;
    value: number;

    /** The formatted value the number last changed from, whose changed digits roll */
    previousFormattedValue: string;

    isIncrease: boolean;

    /** How many times the number changed shape, which keys the layer it fades in on */
    shapeChangeCount: number;

    /** The number from before the last change of shape, until it has faded out */
    fadingFormattedValue?: string;
};

/** Returns what a number shows after it changes to a new formatted value, starting a change of shape when the new one has another shape */
function getNextShownNumber(shown: ShownNumber, formattedValue: string, value: number): ShownNumber {
    const isNewShape = !canRollBetween(shown.formattedValue, formattedValue);
    const isIncrease = value >= shown.value;
    return {
        formattedValue,
        value,
        previousFormattedValue: shown.formattedValue,
        isIncrease,
        shapeChangeCount: shown.shapeChangeCount + (isNewShape ? 1 : 0),
        fadingFormattedValue: isNewShape ? shown.formattedValue : shown.fadingFormattedValue,
    };
}

/** Splits text into words that keep the spaces after them, each with the index it starts at, so a row of them wraps between words like plain text */
function splitIntoWords(text: string): Array<{index: number; text: string}> {
    return [...text.matchAll(/\s*\S+\s*|\s+/g)].map((match) => ({index: match.index, text: match[0]}));
}

/** Splits a translated sentence into the text before and after its number, or returns undefined when it has no VALUE_PLACEHOLDER */
function splitAroundValue(sentence: string): [string, string] | undefined {
    const index = sentence.indexOf(VALUE_PLACEHOLDER);
    if (index < 0) {
        return undefined;
    }
    return [sentence.slice(0, index), sentence.slice(index + VALUE_PLACEHOLDER.length)];
}

export type {ShownNumber};
export {DIGIT_COUNT, VALUE_PLACEHOLDER, getNextShownNumber, getRollOrders, getRollTarget, getShownDigit, splitAroundValue, splitIntoRuns, splitIntoWords};
