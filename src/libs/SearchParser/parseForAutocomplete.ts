import type {SearchAutocompleteQueryRange} from '@components/Search/types';

import {parse} from './autocompleteParser';

type AutocompleteParserRange = Pick<SearchAutocompleteQueryRange, 'value' | 'start' | 'length' | 'negated'> & {key: string};
type AutocompleteParserResult = {autocomplete: AutocompleteParserRange | null; ranges: AutocompleteParserRange[]};

/** The generated parser also produces non-canonical keys. Only prove the fields used by ordinary query consumers. */
function isAutocompleteParserResult(value: unknown): value is AutocompleteParserResult {
    'worklet';

    if (typeof value !== 'object' || value === null || !('autocomplete' in value) || !('ranges' in value) || !Array.isArray(value.ranges)) {
        return false;
    }

    const parsedRanges: unknown[] = value.ranges;
    const ranges = value.autocomplete === null ? parsedRanges : [...parsedRanges, value.autocomplete];
    for (const range of ranges) {
        if (
            typeof range !== 'object' ||
            range === null ||
            !('key' in range) ||
            typeof range.key !== 'string' ||
            !('value' in range) ||
            typeof range.value !== 'string' ||
            !('start' in range) ||
            typeof range.start !== 'number' ||
            !('length' in range) ||
            typeof range.length !== 'number'
        ) {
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

export default parseForAutocomplete;
export {isAutocompleteParserResult};
export type {AutocompleteParserRange};
