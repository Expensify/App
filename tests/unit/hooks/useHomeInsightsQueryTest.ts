/**
 * Contracts asserted:
 *   - Home re-rendering with the same chart, filters, exclusions and day keeps the same query, without building it again
 *   - a change to the filters, the chart or the day builds a new query
 */
import {renderHook} from '@testing-library/react-native';

import useHomeInsightsQuery from '@pages/home/InsightsSection/useHomeInsightsQuery';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsChartSpec} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {buildHomeInsightsJsonQuery} from '@pages/Insights/insightsQueries';
import type * as InsightsQueries from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import type {InsightsExclusions} from '@src/types/onyx';

jest.mock('@pages/Insights/insightsQueries', () => {
    const actual = jest.requireActual<typeof InsightsQueries>('@pages/Insights/insightsQueries');
    return {
        ...actual,
        buildHomeInsightsJsonQuery: jest.fn(actual.buildHomeInsightsJsonQuery),
    };
});

const {headlineChart, supportingCharts} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];
const FILTERS: InsightsFilters = {
    date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS},
    policyIDs: [],
    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
    groupCurrency: CONST.CURRENCY.USD,
};
const EXCLUSIONS: InsightsExclusions = {};
const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const RERENDER_COUNT = 5;

type HookProps = {
    chart: InsightsChartSpec;
    filters: InsightsFilters;
    lastDay: string;
};

const mockedBuildHomeInsightsJsonQuery = jest.mocked(buildHomeInsightsJsonQuery);

function renderHomeInsightsQuery(initialProps: HookProps) {
    return renderHook(({chart, filters, lastDay}: HookProps) => useHomeInsightsQuery(chart, filters, EXCLUSIONS, lastDay), {initialProps});
}

describe('useHomeInsightsQuery', () => {
    beforeEach(() => {
        mockedBuildHomeInsightsJsonQuery.mockClear();
    });

    it('keeps the same query while Home re-renders with the same inputs', () => {
        // Given the Home chart's query, built once on the first render
        const {result, rerender} = renderHomeInsightsQuery({chart: headlineChart, filters: FILTERS, lastDay: TODAY});
        const firstResult = result.current;
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(1);

        // When Home re-renders several times with the same inputs, as it does while other sections of Home update
        for (let i = 0; i < RERENDER_COUNT; i++) {
            rerender({chart: headlineChart, filters: FILTERS, lastDay: TODAY});
        }

        // Then the query isn't built again and keeps its identity, because the chart rebuilds all of its rows whenever its chart query is a new object
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(1);
        expect(result.current).toBe(firstResult);
        expect(result.current.query?.chartQuery.queryJSON).toBe(firstResult.query?.chartQuery.queryJSON);
        expect(result.current.snapshotHashesKey).toBe(firstResult.query?.snapshotHashes.join(','));
    });

    it('builds a new query when the filters change', () => {
        // Given the Home chart's query for weekly buckets
        const {result, rerender} = renderHomeInsightsQuery({chart: headlineChart, filters: FILTERS, lastDay: TODAY});
        const weeklyQuery = result.current.query;

        // When the user groups the Spend dashboard by month instead
        const monthlyFilters: InsightsFilters = {...FILTERS, groupBy: CONST.SEARCH.GROUP_BY.MONTH};
        rerender({chart: headlineChart, filters: monthlyFilters, lastDay: TODAY});

        // Then Home gets the query built from the new filters, so it requests and shows monthly buckets
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(2);
        expect(result.current.query).not.toBe(weeklyQuery);
        expect(result.current.query).toEqual(buildHomeInsightsJsonQuery(headlineChart, monthlyFilters, EXCLUSIONS, TODAY));
    });

    it('builds a new query when the user picks another chart', () => {
        // Given the Home chart's query for Spend over time
        const {result, rerender} = renderHomeInsightsQuery({chart: headlineChart, filters: FILTERS, lastDay: TODAY});
        const spendOverTimeQuery = result.current.query;
        const [topSpenders] = supportingCharts;

        // When the user switches Home to another chart
        rerender({chart: topSpenders, filters: FILTERS, lastDay: TODAY});

        // Then that chart gets its own query and its own dashboard entry
        expect(result.current.query).not.toBe(spendOverTimeQuery);
        expect(result.current.query?.hash).not.toBe(spendOverTimeQuery?.hash);
    });

    it('builds a new query after midnight, even when the filters object is the same', () => {
        // Given the Home chart's query built late in the day
        const {result, rerender} = renderHomeInsightsQuery({chart: headlineChart, filters: FILTERS, lastDay: TODAY});
        const todayQuery = result.current.query;

        // When Home re-renders on the next day with the very same filters object
        rerender({chart: headlineChart, filters: FILTERS, lastDay: TOMORROW});

        // Then the query is built again and ends on the new day, so the chart takes in that day's expenses
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(2);
        expect(result.current.query).not.toBe(todayQuery);
        expect(result.current.query?.chartQuery.queryJSON?.inputQuery).toContain(TOMORROW);
    });
});
