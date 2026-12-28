import buildExpenseReportsSearchQuery from '@libs/buildExpenseReportsSearchQuery';
import {buildSearchQueryJSON, getFilterFromQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';

describe('buildExpenseReportsSearchQuery', () => {
    it('builds a query for the given expense reports', () => {
        // Given the IDs of two expense reports
        const reportIDs = ['123', '456'];

        // When a Search query is built for them
        const queryJSON = buildSearchQueryJSON(buildExpenseReportsSearchQuery(reportIDs));

        // Then it searches expense reports and filters to exactly those reports
        expect(queryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);
        expect(getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID).value).toEqual(reportIDs);
    });
});
