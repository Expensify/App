import INSIGHTS_DASHBOARD_SPECS, {applySortOrder} from '@pages/Insights/dashboardSpecs';
import {countRankedRows, getSelectedSortOrders, getSortOrderSearchKey, shouldListSlowestFirst, getShouldShowSortOrderControl} from '@pages/Insights/insightsSortOrders';

import CONST from '@src/CONST';
import type {InsightsGraphKey, SearchFilters} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';
import type {SearchMemberGroup} from '@src/types/onyx/SearchResults';

import createMock from '../utils/createMock';

const {headlineChart: HEADLINE_CHART, supportingCharts: SUPPORTING_CHARTS} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY];
const LONGEST_TO_SUBMIT = SUPPORTING_CHARTS.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT);
const SLOWEST_TO_APPROVE = SUPPORTING_CHARTS.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.SLOWEST_TO_APPROVE);
if (!LONGEST_TO_SUBMIT || !SLOWEST_TO_APPROVE) {
    throw new Error('The Efficiency dashboard has no Longest to submit or Slowest to approve chart');
}
const {ASC, DESC} = CONST.SEARCH.SORT_ORDER;
const LIMIT = LONGEST_TO_SUBMIT.limit ?? 0;

/** Builds the saved Insights filters holding the given sort order pick for each chart. */
function buildSearchFilters(picks: Array<[InsightsGraphKey, string]>): SearchFilters {
    return Object.fromEntries(picks.map(([graphKey, query]) => [getSortOrderSearchKey(graphKey), {timestamp: '2026-12-21 00:00:00', query}]));
}

/** Builds snapshot data with one member group per given report count and average duration. */
function buildRankedData(groups: Array<{count: number; averageDuration: number | null}>): SearchResults['data'] {
    const data: SearchResults['data'] = {};
    for (const [index, group] of groups.entries()) {
        data[`${CONST.SEARCH.GROUP_PREFIX}${index}`] = createMock<SearchMemberGroup>({accountID: index, ...group});
    }
    return data;
}

describe('getSelectedSortOrders', () => {
    it('reads the order saved for each chart that offers the selector', () => {
        // Given Longest to submit saved fastest first and Slowest to approve saved slowest first, its own order
        const searchFilters = buildSearchFilters([
            [CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT, ASC],
            [CONST.INSIGHTS.GRAPH.SLOWEST_TO_APPROVE, DESC],
        ]);

        // When the picked orders are read
        const sortOrders = getSelectedSortOrders(searchFilters, [LONGEST_TO_SUBMIT, SLOWEST_TO_APPROVE]);

        // Then only the pick that differs from the chart's own order is kept, so the request stays the same as with nothing picked
        expect(sortOrders).toEqual({[CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT]: ASC});
    });

    it('leaves out a pick that is unreadable or saved for a chart without the selector', () => {
        // Given an unreadable pick for Longest to submit and a pick saved for the headline chart, which has no selector
        const searchFilters = buildSearchFilters([
            [CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT, 'sideways'],
            [HEADLINE_CHART.graphKey, ASC],
        ]);

        // When the picked orders are read
        const sortOrders = getSelectedSortOrders(searchFilters, [HEADLINE_CHART, LONGEST_TO_SUBMIT]);

        // Then no order is sent, since neither pick can apply
        expect(sortOrders).toEqual({});
    });
});

describe('countRankedRows', () => {
    it('counts only the items with a time to rank them by', () => {
        // Given two members with an average time, one without one, and one with no reports
        const data = buildRankedData([
            {count: 1, averageDuration: 3600},
            {count: 2, averageDuration: 7200},
            {count: 1, averageDuration: null},
            {count: 0, averageDuration: 60},
        ]);

        // When the ranked items are counted
        const count = countRankedRows(data);

        // Then the member without a time and the member with no reports are left out
        expect(count).toBe(2);
    });
});

describe('getShouldShowSortOrderControl', () => {
    it(`hides the selector when the chart holds ${LIMIT} or fewer items`, () => {
        // Given a ranking with as many items as the chart shows, and one with one more
        // When the selector's visibility is worked out
        // Then it shows only when the other order would list different items
        expect(getShouldShowSortOrderControl(LONGEST_TO_SUBMIT, LIMIT, undefined)).toBe(false);
        expect(getShouldShowSortOrderControl(LONGEST_TO_SUBMIT, 1, undefined)).toBe(false);
        expect(getShouldShowSortOrderControl(LONGEST_TO_SUBMIT, LIMIT + 1, undefined)).toBe(true);
    });

    it('keeps the selector while the picked order loads, so the pick can be undone', () => {
        // Given a chart whose data hasn't loaded yet
        // When the selector's visibility is worked out with and without a pick
        // Then it stays only for a pick, since without one there is nothing to undo yet
        expect(getShouldShowSortOrderControl(LONGEST_TO_SUBMIT, undefined, ASC)).toBe(true);
        expect(getShouldShowSortOrderControl(LONGEST_TO_SUBMIT, undefined, undefined)).toBe(false);
    });

    it('never shows the selector on a chart without one', () => {
        // Given the headline chart, which has no selector, with more items than any limit
        // When the selector's visibility is worked out
        // Then it stays hidden
        expect(getShouldShowSortOrderControl(HEADLINE_CHART, 100, ASC)).toBe(false);
    });
});

describe('shouldListSlowestFirst', () => {
    it('lists a short ranking picked fastest first slowest first', () => {
        // Given Longest to submit picked fastest first
        const fastestFirst = applySortOrder(LONGEST_TO_SUBMIT, ASC);

        // When the order is worked out for a short ranking, a long one and one still loading
        // Then only the short ranking goes slowest first, since its selector is hidden and both orders list the same items
        expect(shouldListSlowestFirst(fastestFirst, LIMIT)).toBe(true);
        expect(shouldListSlowestFirst(fastestFirst, LIMIT + 1)).toBe(false);
        expect(shouldListSlowestFirst(fastestFirst, undefined)).toBe(false);

        // And a chart already slowest first is left as it is
        expect(shouldListSlowestFirst(LONGEST_TO_SUBMIT, LIMIT)).toBe(false);
    });
});
