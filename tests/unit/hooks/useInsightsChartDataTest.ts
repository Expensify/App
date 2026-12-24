import {renderHook, waitFor} from '@testing-library/react-native';

import {INSIGHTS_CHART_STATE} from '@libs/resolveInsightsChartData';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import type {InsightsChartQuery} from '@pages/Insights/insightsQueries';
import buildInsightsJsonQuery from '@pages/Insights/insightsQueries';
import type {InsightsDashboardChart} from '@pages/Insights/resolveDashboardState';
import useInsightsChartData from '@pages/Insights/useInsightsChartData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SearchResults from '@src/types/onyx/SearchResults';
import type {SearchMemberGroup, SearchMonthGroup} from '@src/types/onyx/SearchResults';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const QUERY_JSON = buildSearchQueryJSON('groupBy:month groupCurrency:USD date:year-to-date');
const FILTERS: InsightsFilters = {...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], groupCurrency: CONST.CURRENCY.USD, compare: undefined};

/** Builds a snapshot GetInsights settled for the chart's query, holding the given month groups. */
function makeSnapshot(data: SearchResults['data']): SearchResults {
    return {
        search: {
            offset: 0,
            hash: QUERY_JSON?.hash ?? 0,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            hasMoreResults: false,
            hasResults: true,
            isLoading: false,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
        },
        data,
    };
}

function renderChartData(snapshot: SearchResults, isAwaitingData: boolean) {
    const dashboardChart: InsightsDashboardChart = {
        chart: INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].headlineChart,
        queryJSON: QUERY_JSON,
        snapshot,
        isAverageLoaded: true,
        isAwaitingData,
    };
    return renderHook(() => useInsightsChartData(dashboardChart, FILTERS)).result;
}

const EFFICIENCY_FILTERS: InsightsFilters = {...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY], groupCurrency: CONST.CURRENCY.USD, compare: undefined};

/** Returns the queries the Efficiency dashboard reads Longest to submit with. */
function getLongestToSubmitQuery(): InsightsChartQuery {
    const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, EFFICIENCY_FILTERS, INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY].supportingCharts);
    const chartQuery = request?.supportingCharts.find(({chart}) => chart.graphKey === CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT);
    if (!chartQuery) {
        throw new Error('The Efficiency dashboard has no Longest to submit chart');
    }
    return chartQuery;
}

const LONGEST_TO_SUBMIT = getLongestToSubmitQuery();

/** Builds a snapshot GetInsights settled for Longest to submit, holding the given submitters. */
function makeSubmittersSnapshot(data: SearchResults['data']): SearchResults {
    return {
        search: {
            offset: 0,
            hash: LONGEST_TO_SUBMIT.queryJSON?.hash ?? 0,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SORT_BY_COLUMNS.AVERAGE_TIME,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            hasMoreResults: false,
            hasResults: true,
            isLoading: false,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
        },
        data,
    };
}

function renderLongestToSubmitData(snapshot: SearchResults, isFullyAutomated: boolean) {
    const dashboardChart: InsightsDashboardChart = {...LONGEST_TO_SUBMIT, snapshot, isAverageLoaded: true, isFullyAutomated};
    return renderHook(() => useInsightsChartData(dashboardChart, EFFICIENCY_FILTERS)).result;
}

// Chart rows are only built for a signed-in user
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'chart@test.com'}));

describe('useInsightsChartData', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await waitForBatchedUpdates();
    });

    it('shows the loading state instead of an empty chart while new data is on its way', async () => {
        // Given a settled snapshot with no expenses
        const emptySnapshot = makeSnapshot({});

        // When the chart is waiting for new data, and when it is not
        const awaiting = renderChartData(emptySnapshot, true);
        const settled = renderChartData(emptySnapshot, false);

        // Then only the waiting chart shows its loading state, since the empty result is about to be replaced
        await waitFor(() => expect(settled.current.state).toBe(INSIGHTS_CHART_STATE.EMPTY));
        expect(awaiting.current.state).toBe(INSIGHTS_CHART_STATE.LOADING);
    });

    it('keeps the data a chart already has while new data is on its way', async () => {
        // Given a settled snapshot with expenses in one month
        const monthGroup = createMock<SearchMonthGroup>({year: 2026, month: 1, count: 1, total: 100, currency: CONST.CURRENCY.USD});
        const snapshot = makeSnapshot({[`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: monthGroup});

        // When the chart is waiting for new data
        const result = renderChartData(snapshot, true);

        // Then it keeps showing the data it has instead of a skeleton
        await waitFor(() => expect(result.current.state).toBe(INSIGHTS_CHART_STATE.READY));
        expect(result.current.data).toHaveLength(1);
    });

    it('shows Longest to submit as fully automated only when it has no submitters and GetInsights reports the stage as fully automated', async () => {
        // Given Longest to submit with no submitters and with one submitter
        const emptySnapshot = makeSubmittersSnapshot({});
        const submitter = createMock<SearchMemberGroup>({accountID: 1, count: 1, total: 100, currency: CONST.CURRENCY.USD, averageDuration: 3600});
        const snapshot = makeSubmittersSnapshot({[`${CONST.SEARCH.GROUP_PREFIX}1` as const]: submitter});

        // When the charts resolve their data with the stage reported as fully automated, and the empty chart also without it
        const empty = renderLongestToSubmitData(emptySnapshot, true);
        const withSubmitter = renderLongestToSubmitData(snapshot, true);
        const noReports = renderLongestToSubmitData(emptySnapshot, false);

        // Then only the empty chart shows the Fully automated state, since a chart with a submitter has someone to rank and an empty chart without the flag had no reports
        await waitFor(() => expect(empty.current.state).toBe(INSIGHTS_CHART_STATE.EMPTY));
        expect(empty.current.isFullyAutomated).toBe(true);
        await waitFor(() => expect(withSubmitter.current.state).toBe(INSIGHTS_CHART_STATE.READY));
        expect(withSubmitter.current.isFullyAutomated).toBeFalsy();
        await waitFor(() => expect(noReports.current.state).toBe(INSIGHTS_CHART_STATE.EMPTY));
        expect(noReports.current.isFullyAutomated).toBeFalsy();
    });
});
