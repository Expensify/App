import {renderHook} from '@testing-library/react-native';

import useGroupedItems from '@components/Search/hooks/useGroupedItems';
import type {SearchQueryJSON} from '@components/Search/types';

import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import useInsightsChartData from '@pages/Insights/useInsightsChartData';

import CONST from '@src/CONST';
import type {SearchResults} from '@src/types/onyx';

jest.mock('@components/Search/hooks/useGroupedItems', () => jest.fn());
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

const chart = INSIGHTS_DASHBOARD_SPECS.spend.supportingCharts.find((item) => item.graphKey === CONST.INSIGHTS.GRAPH.TOP_SPENDERS);
const queryJSON = buildSearchQueryJSON('type:expense groupBy:from limit:5');
const filters: InsightsFilters = {date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_MONTH}, policyIDs: [], groupCurrency: 'USD', groupBy: 'month'};

/** A spender the user excluded, which GetInsights returns apart from the chart's rows */
const EXCLUDED_GROUPS: SearchResults['excludedGroups'] = {
    [`${CONST.SEARCH.GROUP_PREFIX}1`]: {accountID: 1, count: 2, currency: 'USD', total: 5000},
};

function makeSnapshot(query: Readonly<SearchQueryJSON> | undefined, excludedGroups?: SearchResults['excludedGroups']): SearchResults {
    return {
        search: {
            offset: 0,
            hash: query?.hash ?? 0,
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL,
            sortOrder: 'desc',
            hasMoreResults: false,
            hasResults: true,
            isLoading: false,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
        },
        data: {},
        excludedGroups,
    };
}

function renderChartData(excludedGroups?: SearchResults['excludedGroups']) {
    if (!chart) {
        throw new Error('Missing Top spenders spec');
    }
    return renderHook(() => useInsightsChartData({chart, queryJSON, snapshot: makeSnapshot(queryJSON, excludedGroups)}, filters));
}

describe('useInsightsChartData exclusions', () => {
    beforeEach(() => {
        jest.mocked(useGroupedItems).mockReturnValue([]);
    });

    it('says every item is excluded when the chart has no rows but GetInsights moved excluded items out of them', () => {
        // Given a chart whose only spender with data is excluded
        // When the chart resolves its rows
        const {result} = renderChartData(EXCLUDED_GROUPS);

        // Then nothing is plotted, but the chart knows it has data, so it doesn't show its usual empty state
        expect(result.current.state).toBe('empty');
        expect(result.current.isEveryItemExcluded).toBe(true);
    });

    it('keeps the usual empty state when no excluded item has data', () => {
        // Given a chart with no rows and no excluded items with data
        // When the chart resolves its rows
        const {result} = renderChartData();

        // Then it is just empty
        expect(result.current.state).toBe('empty');
        expect(result.current.isEveryItemExcluded).toBeUndefined();
    });
});
