/**
 * Typed wrapper and runtime validator for the generated autocomplete search parser.
 * Kept separate from SearchAutocompleteUtils so SearchRouter substitution helpers can parse queries without an import cycle.
 */
import type {SearchAutocompleteQueryRange, SearchFilterKey} from '@components/Search/types';

import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';

import {parse} from './autocompleteParser';

type AutocompleteParserRange = Pick<SearchAutocompleteQueryRange, 'value' | 'start' | 'length' | 'negated'> & {key: string};
type AutocompleteParserResult = {autocomplete: AutocompleteParserRange | null; ranges: AutocompleteParserRange[]};

const SEARCH_FILTER_KEYS: readonly SearchFilterKey[] = [
    ...Object.values(CONST.SEARCH.SYNTAX_FILTER_KEYS),
    CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.COLUMNS,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.LEFT_PINNED_COLUMNS,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.RIGHT_PINNED_COLUMNS,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.COMPARE,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_LEVEL,
    CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT,
];
const SEARCH_FILTER_KEY_SET = new Set<string>(SEARCH_FILTER_KEYS);

/** Proves a parsed key belongs to SearchFilterKey before substitution helpers read the key. */
function isSearchFilterKey(key: string): key is SearchFilterKey {
    return SEARCH_FILTER_KEY_SET.has(key) || key.startsWith(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX);
}

/** Proves the fields read by ordinary query consumers, including optional boolean negation. Checks stay inline because worklets cannot call ObjectUtils.isRecord. */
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

/** Proves a range has both valid autocomplete shape and a SearchFilterKey key. */
function isSearchAutocompleteQueryRange(range: unknown): range is SearchAutocompleteQueryRange {
    return isAutocompleteParserRange(range) && isSearchFilterKey(range.key);
}

/**
 * Parses a query and returns its validated SearchFilterKey ranges without requiring the trailing autocomplete entry to be complete.
 * Trailing Unicode whitespace (such as an em space) can yield an incomplete autocomplete object alongside valid earlier ranges.
 */
function parseAutocompleteRanges(text: string): SearchAutocompleteQueryRange[] {
    const parsed: unknown = parse(text);
    if (!isRecord(parsed) || !Array.isArray(parsed.ranges)) {
        return [];
    }

    const parsedRanges: unknown[] = parsed.ranges;
    const validRanges: SearchAutocompleteQueryRange[] = [];
    for (const range of parsedRanges) {
        if (isSearchAutocompleteQueryRange(range)) {
            validRanges.push(range);
        }
    }
    return validRanges;
}

export default parseForAutocomplete;
export {isAutocompleteParserResult, parseAutocompleteRanges};
export type {AutocompleteParserRange};
