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

/** Escapes and quotes a value like `sanitizeSearchValue`, but keeps the escapes already in it instead of escaping them again */
function sanitizeSearchValuePreservingEscapes(str: string) {
    let escaped = '';

    for (let index = 0; index < str.length; index++) {
        const char = str.at(index) ?? '';
        if (char !== '\\') {
            escaped += /["“”]/.test(char) ? `\\${char}` : char;
            continue;
        }

        let nextIndex = index;
        while (str.at(nextIndex) === '\\') {
            nextIndex++;
        }

        const backslashCount = nextIndex - index;
        const nextChar = str.at(nextIndex);
        if (nextChar === ',') {
            escaped += `${'\\'.repeat(backslashCount)}${nextChar}`;
            index = nextIndex;
            continue;
        }

        if (nextChar && /["“”]/.test(nextChar)) {
            escaped += `${'\\'.repeat(backslashCount + (backslashCount % 2 === 0 ? 1 : 0))}${nextChar}`;
            index = nextIndex;
            continue;
        }

        escaped += '\\'.repeat(backslashCount + (backslashCount % 2));
        index = nextIndex - 1;
    }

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
 * Whether text submitted from the search box replaces the report filter of the search. The text is passed parsed as it
 * is submitted, since the parser decides which of its words become a report filter. Text with a report filter replaces
 * one clause of positive short references, the kind it makes, since both clauses would have to match and two different
 * reports match no expense. A Report ID chosen in Filters looks the same, so keywords or an empty box leave the filter
 * alone. Another clause, such as a `-reportID:` exclusion, makes the filter more than the box could have typed, so it is
 * kept too.
 */
function isReportFilterReplacedByText(textQueryJSON: Pick<SearchQueryJSON, 'flatFilters'> | undefined, queryJSON: Pick<SearchQueryJSON, 'type' | 'flatFilters'>) {
    if (!textQueryJSON?.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID)) {
        return false;
    }
    const reportIDGroups = queryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID);
    return (
        reportIDGroups.length === 1 &&
        (reportIDGroups.at(0)?.filters ?? []).every(({operator, value}) => operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && isKeywordReadAsReportID(value.toString(), queryJSON.type))
    );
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

export {
    getExcludedViolationsSegment,
    getKeywordQueryForSearchInput,
    isKeywordReadAsReportID,
    isReportFilterReplacedByText,
    sanitizeFilterValue,
    sanitizeSearchValue,
    sanitizeSearchValuePreservingEscapes,
    sanitizeTagParentValue,
};
