/**
 * Helpers for the guided date input, where the year, month and day are edited as separate segments. The segments hold
 * the digits the user has typed rather than a parsed date, so a half finished segment is representable and the
 * display text can be rebuilt from them at any point.
 */
import CONST from '@src/CONST';

import type {TupleToUnion} from 'type-fest';

import {getDaysInMonth, isValid, parse, setDate} from 'date-fns';

const DATE_SEGMENT_NAMES = ['year', 'month', 'day'] as const;

const YEAR_LENGTH = 4;
const SEGMENT_LENGTH = 2;

const FIRST_MONTH = 1;
const FIRST_DAY = 1;

/** What a segment that cannot read as zero settles on, being the first month and the first day alike */
const FIRST_SEGMENT_VALUE = '01';

/** The Date constructor takes a year below this as a shorthand for the twentieth century, so 99 would arrive as 1999 */
const FIRST_LITERAL_YEAR = 100;

/**
 * The highest a segment may read, and the highest its leading digit may be while still allowing a second one. The day
 * is held to the longest month rather than to the month that was typed, since narrowing it would answer the 31st of
 * February with a different day instead of leaving a date that does not exist to be reported.
 */
const SEGMENT_LIMITS = {
    month: {max: 12, maxLeadingDigit: 1},
    day: {max: 31, maxLeadingDigit: 3},
} as const;

/** Mask characters standing in for a digit are letters, so anything else is a separator to copy through verbatim */
const MASK_LETTER_REGEX = /\p{L}/u;

const NON_DIGIT_REGEX = /\D/g;

const NON_DIGIT_RUN_REGEX = /\D+/;

const DIGITS_ONLY_REGEX = /^\d+$/;

type DateSegmentName = TupleToUnion<typeof DATE_SEGMENT_NAMES>;

/** The digits typed into each segment, empty when the segment has not been filled in yet */
type DateSegments = Record<DateSegmentName, string>;

type DateMaskPart = {
    name: DateSegmentName;

    /** The mask letters shown while the segment is empty, such as YYYY */
    placeholder: string;

    /** The characters the mask puts after this segment, such as a dash */
    separator: string;
};

const EMPTY_SEGMENTS: DateSegments = {year: '', month: '', day: ''};

function isMaskLetter(character: string): boolean {
    return MASK_LETTER_REGEX.test(character);
}

/**
 * Reads the localized mask into one part per segment. Every locale writes the segments in year, month, day order, so
 * the runs of letters are matched to the segments by position.
 */
function getDateMaskParts(mask: string): DateMaskPart[] {
    const parts: DateMaskPart[] = [];
    let index = 0;

    while (index < mask.length && parts.length < DATE_SEGMENT_NAMES.length) {
        let placeholder = '';
        while (index < mask.length && isMaskLetter(mask.charAt(index))) {
            placeholder += mask.charAt(index);
            index++;
        }

        if (!placeholder) {
            break;
        }

        let separator = '';
        while (index < mask.length && !isMaskLetter(mask.charAt(index))) {
            separator += mask.charAt(index);
            index++;
        }

        parts.push({name: DATE_SEGMENT_NAMES[parts.length], placeholder, separator});
    }

    return parts;
}

function getSegmentLength(name: DateSegmentName): number {
    return name === 'year' ? YEAR_LENGTH : SEGMENT_LENGTH;
}

/**
 * Whether a segment reads as a zero padded number, which the two digit ones do and the year does not. Their digits
 * therefore sit at the end of the segment, so a single typed digit shows as 02 rather than 2 followed by a mask letter.
 */
function isZeroPaddedSegment(name: DateSegmentName): name is keyof typeof SEGMENT_LIMITS {
    return name in SEGMENT_LIMITS;
}

/**
 * The text one segment shows. A zero padded segment fills from the right, so a day part way through reads as 02 and
 * becomes 23 on the next digit. An empty segment renders nothing and lets its own placeholder show through.
 */
function getSegmentDisplay(segments: DateSegments, name: DateSegmentName): string {
    const digits = segments[name].slice(0, getSegmentLength(name));

    if (!digits) {
        return '';
    }

    return isZeroPaddedSegment(name) ? digits.padStart(getSegmentLength(name), '0') : digits;
}

/**
 * Where a typed digit goes in a segment that already holds digits, or undefined while it belongs at the end, where it
 * carries on the number being typed. A caret resting between digits puts the digit in where it sits, the same as any
 * text field, so a digit taken out of the middle of a year can be typed back where it came from.
 *
 * A segment with no room left is left to start over, which is what a digit typed into a finished one has always meant
 * here, and an input reporting no caret keeps the field behaving the way it did before one could be read at all.
 */
function getTypedDigitPosition(name: DateSegmentName, shownValue: string, caret: number | undefined): number | undefined {
    if (caret === undefined || caret >= shownValue.length || shownValue.length >= getSegmentLength(name)) {
        return undefined;
    }

    return caret;
}

/** The segment that follows this one, or undefined for the last one, which has nowhere to hand a finished value on to */
function getFollowingSegmentName(name: DateSegmentName): DateSegmentName | undefined {
    return DATE_SEGMENT_NAMES.at(DATE_SEGMENT_NAMES.indexOf(name) + 1);
}

/** The segment `offset` places away, clamped so moving past either end keeps the outermost segment selected */
function getAdjacentSegmentName(name: DateSegmentName, offset: number): DateSegmentName {
    const nextIndex = DATE_SEGMENT_NAMES.indexOf(name) + offset;
    const clampedIndex = Math.min(Math.max(nextIndex, 0), DATE_SEGMENT_NAMES.length - 1);

    return DATE_SEGMENT_NAMES[clampedIndex];
}

type SegmentDigitResult = {
    /** What the segment now reads */
    value: string;

    /** Whether the segment is finished with, so the caret belongs in the next one */
    shouldAdvance: boolean;

    /** A digit this segment could not take, which the next one receives instead */
    carry?: string;
};

/**
 * Adds one typed digit to a single segment, without knowing about the others. A digit that cannot extend what is
 * already there is handed on rather than dropped, so typing 1 then 3 into the month reads as January and starts the
 * day off with the 3.
 */
function typeDigitIntoOneSegment(name: DateSegmentName, typedSoFar: string, digit: string): SegmentDigitResult {
    const isStartingOver = typedSoFar.length >= getSegmentLength(name);
    const current = isStartingOver ? '' : typedSoFar;

    if (name === 'year') {
        const year = `${current}${digit}`.slice(0, YEAR_LENGTH);

        return {value: year, shouldAdvance: year.length === YEAR_LENGTH};
    }

    const limits = SEGMENT_LIMITS[name];

    // A zero starting a segment over is the rest of a number too high to fit, such as the 0 of a 50th day, so it
    // settles on the first month or day rather than waiting for a digit that was never going to come
    if (isStartingOver && digit === '0') {
        return {value: FIRST_SEGMENT_VALUE, shouldAdvance: false};
    }

    if (current.length === 1) {
        const combined = `${current}${digit}`;
        const combinedNumber = Number(combined);

        if (combinedNumber >= FIRST_MONTH && combinedNumber <= limits.max) {
            return {value: combined, shouldAdvance: true};
        }

        // Finishing the segment early only works while what it already holds can stand on its own. A leading zero
        // cannot, so the keystroke is dropped and the segment keeps waiting for a digit that completes it.
        if (Number(current) < FIRST_MONTH) {
            return {value: current, shouldAdvance: false};
        }

        return {value: current.padStart(SEGMENT_LENGTH, '0'), shouldAdvance: true, carry: digit};
    }

    // A leading digit this high cannot start a two digit number, so the segment is zero padded and finished early
    if (digit !== '0' && Number(digit) > limits.maxLeadingDigit) {
        return {value: digit.padStart(SEGMENT_LENGTH, '0'), shouldAdvance: true};
    }

    return {value: digit, shouldAdvance: false};
}

/**
 * Adds one typed digit, following a carried digit into the following segments for as long as they keep handing one on.
 * `nextSegmentName` is where the caret belongs afterwards, and is undefined while the segment is unfinished.
 */
function typeDigitIntoSegments(
    segments: DateSegments,
    name: DateSegmentName,
    digit: string,
    shouldOverwrite = false,
): {segments: DateSegments; nextSegmentName: DateSegmentName | undefined} {
    const filled = {...segments};
    let currentName = name;
    let typedSoFar = shouldOverwrite ? '' : segments[name];
    let currentDigit = digit;
    let nextSegmentName: DateSegmentName | undefined;

    for (;;) {
        const result = typeDigitIntoOneSegment(currentName, typedSoFar, currentDigit);
        filled[currentName] = result.value;

        const followingName = getFollowingSegmentName(currentName);
        if (!result.shouldAdvance || !followingName) {
            break;
        }

        nextSegmentName = followingName;
        if (!result.carry) {
            break;
        }

        currentName = followingName;
        typedSoFar = '';
        currentDigit = result.carry;
    }

    return {segments: filled, nextSegmentName};
}

/**
 * The date the calendar should show for the date being typed, or undefined when there is nowhere useful to go and the
 * calendar should stay where it is. A month only counts once both its digits read as a real month, so the calendar
 * does not lurch to January while the user is still on the first digit.
 *
 * A year outside the allowed range is followed too, so the calendar keeps agreeing with the field while validation is
 * what reports the problem. An unfinished one is ignored instead, since 1985 passes through 1, 19 and 198 on the way,
 * so a month typed before a year lands in the year already on screen.
 */
function getViewDateFromSegments(segments: DateSegments, fallbackDate: Date, minDate: Date, maxDate: Date): Date | undefined {
    const monthNumber = Number(segments.month);
    const hasMonth = segments.month.length === SEGMENT_LENGTH && monthNumber >= FIRST_MONTH && monthNumber <= SEGMENT_LIMITS.month.max;
    const yearNumber = Number(segments.year);
    // A year below the hundreds has no date that could carry it, and it sits a century before the oldest date any
    // field offers, so the calendar stays where it is rather than showing the year that date would have reported.
    const hasYear = segments.year.length === YEAR_LENGTH && yearNumber >= FIRST_LITERAL_YEAR;

    // Neither segment reads as somewhere to go yet, so the calendar keeps whatever it is showing
    if (!hasYear && !hasMonth) {
        return undefined;
    }

    // The year on screen can sit outside the allowed range, since it starts at today even where only much older dates
    // may be picked. Pulling it into range keeps a year the user never typed from landing somewhere unselectable.
    const fallbackYear = Math.min(Math.max(fallbackDate.getFullYear(), minDate.getFullYear()), maxDate.getFullYear());
    const viewDate = new Date(hasYear ? yearNumber : fallbackYear, hasMonth ? monthNumber - 1 : fallbackDate.getMonth(), FIRST_DAY);
    const dayNumber = Number(segments.day);

    // The day comes along so that a month or year picked from the calendar keeps the day the field already shows. A
    // day the month it lands in is too short for would carry the view into the next month, so it is held to that month.
    return dayNumber >= FIRST_DAY ? setDate(viewDate, Math.min(dayNumber, getDaysInMonth(viewDate))) : viewDate;
}

/** Empties a segment and every segment before it, which is what deleting to the start of the field leaves behind */
function clearSegmentsUpTo(segments: DateSegments, name: DateSegmentName): DateSegments {
    const cleared = {...segments};

    for (const clearedName of DATE_SEGMENT_NAMES.slice(0, DATE_SEGMENT_NAMES.indexOf(name) + 1)) {
        cleared[clearedName] = '';
    }

    return cleared;
}

/** Reads a stored ISO date into the digits of each segment, and gives empty segments when there is no valid date to read */
function getSegmentsFromISODate(value: string | undefined): DateSegments {
    if (!value || !isValid(parse(value, CONST.DATE.FNS_FORMAT_STRING, new Date()))) {
        return EMPTY_SEGMENTS;
    }

    const digits = value.replaceAll(NON_DIGIT_REGEX, '');

    return {
        year: digits.slice(0, YEAR_LENGTH),
        month: digits.slice(YEAR_LENGTH, YEAR_LENGTH + SEGMENT_LENGTH),
        day: digits.slice(YEAR_LENGTH + SEGMENT_LENGTH),
    };
}

/** The first segment still short of its digits, which is where a click on the field rather than on a segment lands */
function getFirstUnfilledSegmentName(segments: DateSegments): DateSegmentName | undefined {
    return DATE_SEGMENT_NAMES.find((name) => segments[name].length < getSegmentLength(name));
}

/** Splits one run of digits across the segments in turn, which is how a date written without separators is read */
function splitDigitsBySegmentLength(digits: string, names: DateSegmentName[]): string[] {
    let remaining = digits;

    return names.map((name) => {
        const taken = remaining.slice(0, getSegmentLength(name));
        remaining = remaining.slice(getSegmentLength(name));

        return taken;
    });
}

/**
 * Fills the segments from arbitrary text, so pasting a date works without going through it a keystroke at a time.
 *
 * The digits land in `startName` first and carry into the segments after it, so pasting a month leaves a year that is
 * already there alone. A segment keeps what it held until the digits actually reach it, and is then replaced rather
 * than extended. Text holding no digits at all returns `baseSegments` itself, so a caller can tell nothing was pasted.
 *
 * What was pasted is taken at its word rather than read a digit at a time the way typing is. Typing hands a digit
 * that cannot extend a segment on to the next one, which would quietly turn a pasted 13 into January the 3rd instead
 * of reporting a month that does not exist. Separators say where each segment ends, and text without them is divided
 * by how much each segment holds.
 */
function getSegmentsFromText(text: string, startName: DateSegmentName, baseSegments: DateSegments): DateSegments {
    // Splitting rather than matching keeps a segment that was left empty, since the separators on either side of it
    // are what say which segment the digits after it belong to
    const digitGroups = text.split(NON_DIGIT_RUN_REGEX);

    if (!digitGroups.some(Boolean)) {
        return baseSegments;
    }

    // A whole date is read as the date it is rather than as digits for the segment it landed in, since dropping one
    // into the day would otherwise keep its first two digits and throw the rest of it away
    const firstName = isWholeDateText(digitGroups) ? DATE_SEGMENT_NAMES[0] : startName;
    const names = DATE_SEGMENT_NAMES.slice(DATE_SEGMENT_NAMES.indexOf(firstName));
    const digitsBySegment = digitGroups.length > 1 ? digitGroups : splitDigitsBySegmentLength(digitGroups[0], names);
    const filled = {...baseSegments};

    for (const [index, name] of names.entries()) {
        const digits = digitsBySegment.at(index);

        if (!digits) {
            continue;
        }

        filled[name] = digits.slice(0, getSegmentLength(name));
    }

    return filled;
}

/** Whether the text carries a date of its own, which is a group of digits for every segment or enough to fill them all */
function isWholeDateText(digitGroups: string[]): boolean {
    if (digitGroups.length > 1) {
        return digitGroups.length >= DATE_SEGMENT_NAMES.length;
    }

    return (digitGroups.at(0)?.length ?? 0) >= DATE_SEGMENT_NAMES.reduce((total, name) => total + getSegmentLength(name), 0);
}

/**
 * What a change added to the text a segment was showing, and where in that text it landed. The digits the segment held
 * are still there when something was inserted beside them, so the new text is split around them. Undefined means none
 * of them are left, which is what replacing a selection does.
 */
function getInsertion(previousValue: string, nextValue: string): {text: string; at: number} | undefined {
    if (nextValue.length <= previousValue.length) {
        return undefined;
    }

    for (let keptLength = 0; keptLength <= previousValue.length; keptLength++) {
        if (!nextValue.startsWith(previousValue.slice(0, keptLength)) || !nextValue.endsWith(previousValue.slice(keptLength))) {
            continue;
        }

        return {text: nextValue.slice(keptLength, nextValue.length - (previousValue.length - keptLength)), at: keptLength};
    }

    return undefined;
}

/**
 * What a paste into one segment should be read as, given the text that segment was showing and the text its input now
 * reports.
 *
 * A paste too short to fill the segment is read into the digits already there, at the point it landed, the way typing
 * it there would be. Anything else stands on its own, since a paste that fills the segment, carries separators of its
 * own, or lands over a selection is a value rather than an edit of the one that was there.
 */
function getPastedText(name: DateSegmentName, previousValue: string, nextValue: string, isReplacingWholeDate: boolean): string {
    // Selecting the whole date leaves the first segment's own digits unselected, so the paste arrives beside them and
    // what was pasted is whatever sits on the other side. Reading it as an edit of those digits instead can split it
    // in the wrong place, since a pasted date often starts with the very digits it is replacing.
    if (isReplacingWholeDate) {
        if (nextValue.startsWith(previousValue)) {
            return nextValue.slice(previousValue.length);
        }

        return nextValue.endsWith(previousValue) ? nextValue.slice(0, nextValue.length - previousValue.length) : nextValue;
    }

    const insertion = getInsertion(previousValue, nextValue);

    if (!insertion) {
        return nextValue;
    }

    const segmentLength = getSegmentLength(name);

    if (insertion.text.length >= segmentLength || !DIGITS_ONLY_REGEX.test(insertion.text)) {
        return insertion.text;
    }

    // A segment with no room left starts the segment over when it is typed into, so a paste landing after its last
    // digit does the same rather than being dropped for want of somewhere to go
    if (insertion.at >= segmentLength) {
        return insertion.text;
    }

    return `${previousValue.slice(0, insertion.at)}${insertion.text}${previousValue.slice(insertion.at)}`.slice(0, segmentLength);
}

/**
 * Returns the date in the format the rest of the app stores, or undefined while a segment is empty or reads as an
 * impossible date.
 *
 * A zero padded segment counts from one digit, since that is already what it shows. A day of 3 therefore reads as the
 * third rather than waiting to find out whether it was going to be the 30th, and typing that second digit revises it.
 */
function getISODateFromSegments(segments: DateSegments): string | undefined {
    if (segments.year.length !== YEAR_LENGTH || !segments.month || !segments.day) {
        return undefined;
    }

    const isoDate = `${segments.year}-${getSegmentDisplay(segments, 'month')}-${getSegmentDisplay(segments, 'day')}`;

    return isValid(parse(isoDate, CONST.DATE.FNS_FORMAT_STRING, new Date())) ? isoDate : undefined;
}

/**
 * What a cut or copy puts on the clipboard, which is the date the field is showing rather than only one it could hand
 * over. An entry that does not read as a date keeps its separators, so it arrives somewhere else looking the way it
 * looked here.
 *
 * A segment left empty before a filled one keeps the separators on either side of it, which is what says which segment
 * the digits after it belong to when the date is read back.
 */
function getClipboardTextFromSegments(segments: DateSegments): string {
    const displays = DATE_SEGMENT_NAMES.map((name) => getSegmentDisplay(segments, name));

    return displays.slice(0, displays.findLastIndex(Boolean) + 1).join('-');
}

/**
 * Fills out a segment reading as zero, which is the start of a number between one and nine that the user moved on
 * without finishing. It settles on the first month or the first day, since no date has a zero and leaving one there
 * would report a date that cannot exist over an entry the user had very nearly made.
 *
 * Returns `segments` itself when every segment already reads as a number, so a caller can tell nothing was filled out.
 */
function completeZeroSegments(segments: DateSegments): DateSegments {
    const names = DATE_SEGMENT_NAMES.filter((name) => isZeroPaddedSegment(name) && !!segments[name] && Number(segments[name]) === 0);

    if (!names.length) {
        return segments;
    }

    return {...segments, ...Object.fromEntries(names.map((name) => [name, FIRST_SEGMENT_VALUE]))};
}

function hasAnySegment(segments: DateSegments): boolean {
    return DATE_SEGMENT_NAMES.some((name) => !!segments[name]);
}

/**
 * Whether any segment holds fewer digits than it has room for, so what it reads as now is not what the user is going
 * to leave it at. A single digit day is zero padded into a date of its own, which is one they are still partway through.
 */
function hasUnfinishedSegment(segments: DateSegments): boolean {
    return DATE_SEGMENT_NAMES.some((name) => !!segments[name] && segments[name].length < getSegmentLength(name));
}

export {
    DATE_SEGMENT_NAMES,
    clearSegmentsUpTo,
    completeZeroSegments,
    EMPTY_SEGMENTS,
    getAdjacentSegmentName,
    getClipboardTextFromSegments,
    getDateMaskParts,
    getFirstUnfilledSegmentName,
    getISODateFromSegments,
    getPastedText,
    getSegmentDisplay,
    getSegmentLength,
    getTypedDigitPosition,
    getSegmentsFromISODate,
    getSegmentsFromText,
    getViewDateFromSegments,
    hasAnySegment,
    hasUnfinishedSegment,
    typeDigitIntoSegments,
};
export type {DateSegmentName, DateSegments};
