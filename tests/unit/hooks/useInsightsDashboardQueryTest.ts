/**
 * Contracts asserted:
 *   - the dashboard re-rendering with the same inputs keeps the same query, charts and Handled by stages, without building the query again
 *   - a change to the filters, the violation stages or the day builds a new query
 *   - no query is built while the dashboard can't request its charts
 */
import {renderHook} from '@testing-library/react-native';

import type {InsightsViolationStages} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import type {InsightsHandledByStage, InsightsHandledByStages} from '@pages/Insights/insightsHandledByStage';
import buildInsightsJsonQuery from '@pages/Insights/insightsQueries';
import type * as InsightsQueries from '@pages/Insights/insightsQueries';
import useInsightsDashboardQuery from '@pages/Insights/useInsightsDashboardQuery';

import CONST from '@src/CONST';
import type {InsightsGraphKey} from '@src/types/onyx';

jest.mock('@pages/Insights/insightsQueries', () => {
    const actual = jest.requireActual<typeof InsightsQueries>('@pages/Insights/insightsQueries');
    return {
        __esModule: true,
        ...actual,
        default: jest.fn(actual.default),
    };
});

const SPEND_SPEC = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];
const FILTERS: InsightsFilters = {
    date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS},
    policyIDs: [],
    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
    groupCurrency: CONST.CURRENCY.USD,
};
const VISIBLE_GRAPH_KEYS: InsightsGraphKey[] = SPEND_SPEC.supportingCharts.map(({graphKey}) => graphKey);
const VIOLATION_STAGES: InsightsViolationStages = {};
const PICKED_HANDLED_BY_STAGES: InsightsHandledByStages = {};
const HANDLED_BY_STAGE_OPTIONS: InsightsHandledByStage[] = [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT];
const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const RERENDER_COUNT = 5;

type HookProps = Parameters<typeof useInsightsDashboardQuery>[0];

const DEFAULT_PROPS: HookProps = {
    dashboardID: CONST.INSIGHTS.DASHBOARD.SPEND,
    shouldBuildQuery: true,
    filters: FILTERS,
    visibleGraphKeys: VISIBLE_GRAPH_KEYS,
    violationStages: VIOLATION_STAGES,
    exclusions: undefined,
    pickedHandledByStages: PICKED_HANDLED_BY_STAGES,
    handledByStageOptions: HANDLED_BY_STAGE_OPTIONS,
    lastDay: TODAY,
};

const mockedBuildInsightsJsonQuery = jest.mocked(buildInsightsJsonQuery);

function renderDashboardQuery(initialProps: HookProps = DEFAULT_PROPS) {
    return renderHook((props: HookProps) => useInsightsDashboardQuery(props), {initialProps});
}

describe('useInsightsDashboardQuery', () => {
    beforeEach(() => {
        mockedBuildInsightsJsonQuery.mockClear();
    });

    it('keeps the same query, charts and stages while the dashboard re-renders with the same inputs', () => {
        // Given the dashboard's query, built once on the first render
        const {result, rerender} = renderDashboardQuery();
        const firstResult = result.current;
        expect(mockedBuildInsightsJsonQuery).toHaveBeenCalledTimes(1);

        // When the dashboard re-renders several times with the same inputs passed in a new params object, as it does on every render
        for (let i = 0; i < RERENDER_COUNT; i++) {
            rerender({...DEFAULT_PROPS});
        }

        // Then nothing is built again, and every chart keeps the query its rows are memoized on
        expect(mockedBuildInsightsJsonQuery).toHaveBeenCalledTimes(1);
        expect(result.current).toBe(firstResult);
        expect(result.current.query?.headlineChart.queryJSON).toBe(firstResult.query?.headlineChart.queryJSON);
        expect(result.current.eligibleCharts).toBe(firstResult.eligibleCharts);
        expect(result.current.handledByStages).toBe(firstResult.handledByStages);
    });

    it('builds a new query when the filters change', () => {
        // Given the dashboard's query for weekly buckets
        const {result, rerender} = renderDashboardQuery();
        const weeklyQuery = result.current.query;

        // When the user groups the dashboard by month instead
        const monthlyFilters: InsightsFilters = {...FILTERS, groupBy: CONST.SEARCH.GROUP_BY.MONTH};
        rerender({...DEFAULT_PROPS, filters: monthlyFilters});

        // Then the query is built from the new filters, so the dashboard requests and shows monthly buckets
        expect(mockedBuildInsightsJsonQuery).toHaveBeenCalledTimes(2);
        expect(result.current.query).not.toBe(weeklyQuery);
        expect(result.current.query).toEqual(
            buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, monthlyFilters, result.current.eligibleCharts, VIOLATION_STAGES, undefined, result.current.handledByStages, TODAY),
        );
    });

    it('builds a new query when a chart is pointed at another violation stage', () => {
        // Given the dashboard's query with no stage picked
        const {result, rerender} = renderDashboardQuery();
        const firstQuery = result.current.query;

        // When the violation stages change
        rerender({...DEFAULT_PROPS, violationStages: {...VIOLATION_STAGES}});

        // Then the query is built again, since the stages are part of the request and its hash
        expect(mockedBuildInsightsJsonQuery).toHaveBeenCalledTimes(2);
        expect(result.current.query).not.toBe(firstQuery);
    });

    it('builds a new query after midnight, even when the filters object is the same', () => {
        // Given the dashboard's query built late in the day
        const {result, rerender} = renderDashboardQuery();
        const todayQuery = result.current.query;

        // When the dashboard re-renders on the next day with the very same filters object
        rerender({...DEFAULT_PROPS, lastDay: TOMORROW});

        // Then the query is built again and its charts end on the new day
        expect(mockedBuildInsightsJsonQuery).toHaveBeenCalledTimes(2);
        expect(result.current.query).not.toBe(todayQuery);
        expect(result.current.query?.headlineChart.queryJSON?.inputQuery).toContain(TOMORROW);
    });

    it('builds no query while the dashboard requests no charts', () => {
        // Given a dashboard whose workspaces are still loading, or that shows the upsell
        const props: HookProps = {...DEFAULT_PROPS, shouldBuildQuery: false};

        // When the hook renders for it, which is the only point the query could be built
        const {result} = renderDashboardQuery(props);

        // Then there is no query to request or read the charts with, but the charts to show are still known
        expect(mockedBuildInsightsJsonQuery).not.toHaveBeenCalled();
        expect(result.current.query).toBeUndefined();
        expect(result.current.snapshotHashesKey).toBeUndefined();
        expect(result.current.eligibleCharts.map(({graphKey}) => graphKey)).toEqual(VISIBLE_GRAPH_KEYS);
    });
});
