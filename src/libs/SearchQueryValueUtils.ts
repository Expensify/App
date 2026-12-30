/** Writes values into search query syntax, escaped and quoted so the search parser reads them back unchanged, and builds the search box text from a parsed query. */
import type {SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';

/**
 * Escapes the characters the parser would otherwise act on, then wraps the value in quotes "" if it contains a space,
 * &nbsp; (no-breaking space) or a comma. Callers pass one value at a time and join them with commas themselves, so a
 * comma inside the value is part of it and has to survive being read back.
 */
function sanitizeSearchValue(str: string) {
    const escaped = str.replaceAll(/[\\"“”]/g, '\\$&');
    if (escaped.includes(' ') || escaped.includes(`\xA0`) || escaped.includes(',')) {
        return `"${escaped}"`;
    }
    return escaped;
}

/** Escapes a filter's value like `sanitizeSearchValue`, and also wraps any value with a quote in it, which the parser would otherwise read as a delimiter */
function sanitizeFilterValue(str: string) {
    const sanitized = sanitizeSearchValue(str);
    return !sanitized.startsWith('"') && /["“”]/.test(str) ? `"${sanitized}"` : sanitized;
}

/** Escapes a dependent tag's parent path like `sanitizeFilterValue`, writing an empty path as `""` so the parser still reads it */
function sanitizeTagParentValue(tagParent: string) {
    return sanitizeFilterValue(tagParent) || '""';
}

/** Builds the `excludedViolations:` query segment, or an empty string when nothing is excluded */
function getExcludedViolationsSegment(excludedViolations: readonly string[] | undefined) {
    return excludedViolations?.length ? `${CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS}:${excludedViolations.map((name) => sanitizeFilterValue(name)).join(',')}` : '';
}

/**
 * The parser turns a bare short report reference in an expense search into a `reportID` filter, so a keyword with that
 * value has to be written with a `keyword:` prefix or in quotes to still be a keyword search when it is parsed again.
 */
function isKeywordReadAsReportID(keyword: string, searchType: SearchQueryJSON['type'] | undefined) {
    return (
        typeof searchType === 'string' &&
        searchType.toLowerCase() === CONST.SEARCH.DATA_TYPES.EXPENSE &&
        CONST.SEARCH.SHORT_REPORT_REFERENCE_REGEX.test(keyword) &&
        keyword !== CONST.SEARCH.UNREPORTED_SHORT_REPORT_REFERENCE
    );
}

/**
 * Returns the short report references the search box turned into a report filter. The box shows them and replaces them
 * when it is submitted, so editing or clearing the box changes the report filter too. The box writes back only a
 * report filter it could have made: one clause of positive short references with no keywords, since a reference typed
 * next to unquoted words stays a keyword. Any other report filter is left to the filter pills.
 */
function getSearchBoxReportReferences(queryJSON: Pick<SearchQueryJSON, 'type' | 'flatFilters'>): string[] {
    if (queryJSON.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD)) {
        return [];
    }
    // Each reportID clause of a query is its own group, and every clause has to match. The box writes its references
    // back as one clause that matches any of them, so another clause, such as a `-reportID:` exclusion, stays a pill.
    const reportIDGroups = queryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID);
    if (reportIDGroups.length !== 1) {
        return [];
    }
    const reportIDFilters = reportIDGroups.at(0)?.filters ?? [];
    const isOwnedBySearchBox = reportIDFilters.every(({operator, value}) => operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && isKeywordReadAsReportID(value.toString(), queryJSON.type));
    return isOwnedBySearchBox ? reportIDFilters.map(({value}) => value.toString()) : [];
}

/**
 * Writes the keywords of a search back as the text of the search box. In an expense search, a short report reference
 * is quoted, since the box reads a bare one as a report filter when the search is submitted again.
 */
function getKeywordQueryForSearchInput(keywords: string[], searchType: SearchQueryJSON['type'] | undefined) {
    const keywordQuery = keywords.map((keyword) => (isKeywordReadAsReportID(keyword, searchType) ? `"${keyword}"` : sanitizeSearchValue(keyword))).join(' ');

    // An unmatched opening quote is a literal keyword character, not a phrase delimiter.
    // Show it as entered only when there is no later quote that could close it on resubmission.
    if (keywords.at(0)?.startsWith('"') && keywordQuery.startsWith('\\"') && !keywordQuery.slice(2).includes('"')) {
        return keywordQuery.slice(1);
    }

    return keywordQuery;
}

export {getExcludedViolationsSegment, getKeywordQueryForSearchInput, getSearchBoxReportReferences, isKeywordReadAsReportID, sanitizeFilterValue, sanitizeSearchValue, sanitizeTagParentValue};
