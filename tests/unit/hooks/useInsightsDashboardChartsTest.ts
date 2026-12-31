import {renderHook} from '@testing-library/react-native';

import {getScopeEligibility} from '@pages/Insights/dashboardSpecs';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import buildInsightsJsonQuery from '@pages/Insights/insightsQueries';
import type {InsightsDashboardChartsParams} from '@pages/Insights/useInsightsDashboardCharts';
import useInsightsDashboardCharts from '@pages/Insights/useInsightsDashboardCharts';

import CONST from '@src/CONST';
import type {SearchResults} from '@src/types/onyx';

import createMock from '../../utils/createMock';

const dashboardID = CONST.INSIGHTS.DASHBOARD.SPEND;
const filters = {...DEFAULT_INSIGHTS_FILTERS[dashboardID], groupCurrency: CONST.CURRENCY.USD};
const query = buildInsightsJsonQuery(dashboardID, filters, []);
const mockSnapshots = {[String(query?.headlineChart.queryJSON?.hash)]: createMock<SearchResults>({insightsResponseID: 'response', data: {}})};

jest.mock('@hooks/useMultipleSnapshots', () => ({__esModule: true, default: () => mockSnapshots}));

const BASE_PARAMS: InsightsDashboardChartsParams = {
    dashboardID,
    query,
    eligibleCharts: [],
    filters,
    violationStages: {},
    handledByStages: {},
    exclusions: undefined,
    sortOrders: undefined,
    lastDay: '2026-12-24',
    graphs: {},
    insightsResponseID: 'response',
    isCurrentDashboardLoaded: true,
    getReusableAverageGraph: () => undefined,
    scopeEligibility: getScopeEligibility(dashboardID, undefined, [], undefined),
    shouldWaitForSummary: false,
    isTopTagsWaitingForLevel: false,
};

describe('useInsightsDashboardCharts', () => {
    it('returns the same charts when a render changes none of the inputs', () => {
        // Given the charts of a loaded Spend dashboard
        const {result, rerender} = renderHook((params: InsightsDashboardChartsParams) => useInsightsDashboardCharts(params), {initialProps: BASE_PARAMS});
        const charts = result.current;
        expect(charts.at(0)?.snapshot).toBe(Object.values(mockSnapshots).at(0));

        // When the dashboard renders again with the same inputs in a new params object
        rerender({...BASE_PARAMS});

        // Then the charts keep their identity, because new ones would make every card prepare its data again
        expect(result.current).toBe(charts);
    });

    it('returns new charts when the dashboard response changes their graphs', () => {
        // Given the charts of a Spend dashboard whose response had no average
        const {result, rerender} = renderHook((params: InsightsDashboardChartsParams) => useInsightsDashboardCharts(params), {initialProps: BASE_PARAMS});

        // When a new response brings the average of the headline chart
        rerender({...BASE_PARAMS, graphs: {[CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME]: {averageAmount: 500}}});

        // Then the headline chart shows it, so the stable identity never keeps old data on screen
        expect(result.current.at(0)?.average).toMatchObject({[CONST.SEARCH.CHART_METRIC.AMOUNT]: 500});
    });
});
