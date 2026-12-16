/**
 * Typed wrapper and runtime validator for the generated autocomplete search parser.
 * Kept separate from SearchAutocompleteUtils so SearchRouter substitution helpers can parse queries without an import cycle.
 */
import type {SearchAutocompleteQueryRange} from '@components/Search/types';

import {parse} from './autocompleteParser';

type AutocompleteParserRange = Pick<SearchAutocompleteQueryRange, 'value' | 'start' | 'length' | 'negated'> & {key: string};
type AutocompleteParserResult = {autocomplete: AutocompleteParserRange | null; ranges: AutocompleteParserRange[]};

/** Proves the fields read by ordinary query consumers, including optional boolean negation. */
function isAutocompleteParserRange(range: unknown): range is AutocompleteParserRange {
    'worklet';

    return (
        typeof range === 'object' &&
        range !== null &&
        'key' in range &&
        typeof range.key === 'string' &&
        'value' in range &&
        typeof range.value === 'string' &&
        'start' in range &&
        typeof range.start === 'number' &&
        'length' in range &&
        typeof range.length === 'number' &&
        (!('negated' in range) || range.negated === undefined || typeof range.negated === 'boolean')
    );
}

/** The generated parser also produces non-canonical keys. Only prove the fields used by ordinary query consumers. */
function isAutocompleteParserResult(value: unknown): value is AutocompleteParserResult {
    'worklet';

    if (typeof value !== 'object' || value === null || !('autocomplete' in value) || !('ranges' in value) || !Array.isArray(value.ranges)) {
        return false;
    }

    if (value.autocomplete !== null && !isAutocompleteParserRange(value.autocomplete)) {
        return false;
    }

    const parsedRanges: unknown[] = value.ranges;
    for (const range of parsedRanges) {
        if (!isAutocompleteParserRange(range)) {
            return false;
        }
    }
    return true;
}

/**
 * Parses given query using the autocomplete parser.
 * This is a smaller and simpler version of search parser used for autocomplete displaying logic.
 */
function parseForAutocomplete(text: string) {
    try {
        const parsedAutocomplete: unknown = parse(text);
        if (!isAutocompleteParserResult(parsedAutocomplete)) {
            throw new Error('Invalid autocomplete parser result');
        }
        return parsedAutocomplete;
    } catch (e) {
        console.error(`Error when parsing autocomplete query"`, e);
    }
}

/**
 * Parses a query and returns its validated filter ranges without requiring the trailing autocomplete entry to be complete.
 * Trailing Unicode whitespace (such as an em space) can yield an incomplete autocomplete object alongside valid earlier ranges.
 */
function parseAutocompleteRanges(text: string): AutocompleteParserRange[] {
    const parsed: unknown = parse(text);
    if (typeof parsed !== 'object' || parsed === null || !('ranges' in parsed) || !Array.isArray(parsed.ranges)) {
        return [];
    }

    const parsedRanges: unknown[] = parsed.ranges;
    const validRanges: AutocompleteParserRange[] = [];
    for (const range of parsedRanges) {
        if (isAutocompleteParserRange(range)) {
            validRanges.push(range);
        }
    }
    return validRanges;
}

export default parseForAutocomplete;
export {isAutocompleteParserResult, parseAutocompleteRanges};
export type {AutocompleteParserRange};
