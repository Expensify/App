/**
 * Builds Search queries for expense reports.
 */
import type {SearchQueryString} from '@components/Search/types';

import CONST from '@src/CONST';

import {buildSearchQueryJSON, buildSearchQueryString} from './SearchQueryUtils';

/**
 * Builds a Search query that lists the given expense reports.
 */
function buildExpenseReportsSearchQuery(reportIDs: string[]): SearchQueryString {
    const normalizedQueryJSON = buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} ${CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID}:${reportIDs.join(',')}`);
    return buildSearchQueryString(normalizedQueryJSON);
}

// eslint-disable-next-line hosted/prefer-default-export -- Utility file with a single named export for now; other expense report Search helpers belong here too.
export {buildExpenseReportsSearchQuery};
