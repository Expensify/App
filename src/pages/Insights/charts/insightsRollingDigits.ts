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

/** A digit of a formatted number, or a run of the other characters between its digits */
type NumberRun = {index: number; digit: number} | {index: number; text: string};

/** Splits a formatted number into its digits and the runs of other characters between them, each with the index it starts at */
function splitIntoRuns(text: string): NumberRun[] {
    const runs: NumberRun[] = [];
    let staticRun: {index: number; text: string} | undefined;
    for (const [index, character] of [...text].entries()) {
        if (isDigit(character)) {
            staticRun = undefined;
            runs.push({index, digit: Number(character)});
            continue;
        }
        if (staticRun) {
            staticRun.text += character;
            continue;
        }
        staticRun = {index, text: character};
        runs.push(staticRun);
    }
    return runs;
}

type ShownNumber = {
    text: string;
    value: number;

    /** The text the number last changed from, whose changed digits roll */
    previousText: string;

    isIncrease: boolean;

    /** How many times the number changed shape, which keys the layer it fades in on */
    shapeChangeCount: number;

    /** The last change of shape, until the number it replaced has faded out */
    shapeChange?: {
        fadingText: string;

        /** Whether the number went up, which sets the way both layers slide */
        isIncrease: boolean;
    };
};

/** Returns what a number shows after it changes to a new text and value, starting a change of shape when the new text has another shape */
function getNextShownNumber(shown: ShownNumber, text: string, value: number): ShownNumber {
    const isNewShape = getDigitShape(text) !== getDigitShape(shown.text);
    const isIncrease = value >= shown.value;
    return {
        text,
        value,
        previousText: shown.text,
        isIncrease,
        shapeChangeCount: shown.shapeChangeCount + (isNewShape ? 1 : 0),
        shapeChange: isNewShape ? {fadingText: shown.text, isIncrease} : shown.shapeChange,
    };
}

/** Ends the change of shape once its old number has faded out, unless a newer change of shape has started since */
function finishShapeChange(shown: ShownNumber, shapeChangeCount: number): ShownNumber {
    return shown.shapeChangeCount === shapeChangeCount ? {...shown, shapeChange: undefined} : shown;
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
export {DIGIT_COUNT, VALUE_PLACEHOLDER, finishShapeChange, getDigitShape, getNextShownNumber, getRollOrders, getRollTarget, getShownDigit, splitAroundValue, splitIntoRuns, splitIntoWords};
