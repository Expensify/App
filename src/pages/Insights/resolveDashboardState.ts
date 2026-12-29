import type {ChartAverage} from '@components/Search/buildChartSeries';

import {hasGroupWithExpenses} from '@libs/resolveInsightsChartData';
import {isGroupEntry, isSearchDataLoaded} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {InsightsDashboard} from '@src/types/onyx';
import type {InsightsHeadlineSummary} from '@src/types/onyx/InsightsDashboard';
import type SearchResults from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {InsightsChartStage} from './dashboardSpecs';
import type {InsightsFilters} from './insightsFilters';
import type {InsightsChartQuery} from './insightsQueries';

import resolveComparisonPeriods from './insightsCompare';
import {getTrackedFrom} from './insightsTrackedFrom';

const INSIGHTS_DASHBOARD_STATE = {
    READY: 'ready',
    LOADING: 'loading',
    ERROR: 'error',
    STALE: 'stale',
    OFFLINE: 'offline',
    EMPTY: 'empty',
    NO_EXPENSES: 'noExpenses',
    UPSELL: 'upsell',
} as const;

type InsightsDashboardState = ValueOf<typeof INSIGHTS_DASHBOARD_STATE>;

type InsightsDashboardChart = InsightsChartQuery & {
    snapshot: OnyxEntry<SearchResults>;
    previousPeriodSnapshot?: OnyxEntry<SearchResults>;
    averageSnapshot?: OnyxEntry<SearchResults>;
    average?: ChartAverage;
    headlineSummary?: InsightsHeadlineSummary;
    shouldWaitForSummary?: boolean;
    isAverageLoaded?: boolean;
    eligiblePolicyIDs?: string[];

    /** The chart's stages some workspace in scope is eligible for, set when the chart declares stages */
    stages?: InsightsChartStage[];

    /** Whether new data is on its way, so the chart shows its loading state instead of an empty one, while still showing any data it already has */
    isAwaitingData?: boolean;

    /** Whether the latest response says rules or an AI agent handled every report of the chart's stage, which explains why the chart has no member to rank */
    isFullyAutomated?: boolean;

    /** Whether the chart shows its Slowest / Fastest selector */
    shouldShowSortOrderControl?: boolean;
};

/** Checks whether GetInsights has responded for the dashboard's filters, since only its response sets `inputQuery`. */
function hasDashboardResponse(dashboard: OnyxEntry<InsightsDashboard>): boolean {
    return !!dashboard?.inputQuery;
}

/** Checks whether the rows of a chart's query arrived without errors. */
function isSnapshotLoaded(snapshot: OnyxEntry<SearchResults>, queryJSON: InsightsChartQuery['queryJSON']): boolean {
    return isSearchDataLoaded(snapshot, queryJSON) && isEmptyObject(snapshot?.errors);
}

/** Checks whether any of the chart's rows holds expenses, since a chart without them shows its empty state. */
function hasSnapshotExpenses(snapshot: OnyxEntry<SearchResults>): boolean {
    const data = snapshot?.data;
    const groups = data
        ? Object.keys(data)
              .filter(isGroupEntry)
              .map((key) => data[key])
        : [];
    return hasGroupWithExpenses(groups);
}

/** Checks whether the data the compare mode adds to the chart arrived, since the chart shows its loading state until then. */
function isChartComparisonLoaded(
    {chart, snapshot, previousPeriodQueryJSON, previousPeriodSnapshot, averageQueryJSON, averageSnapshot, isAverageLoaded}: InsightsDashboardChart,
    {compare, date}: InsightsFilters,
): boolean {
    switch (compare) {
        case CONST.SEARCH.COMPARE.AVERAGE:
            // Top tags reads its average from a snapshot, the other charts from the dashboard record
            return chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS ? isSnapshotLoaded(averageSnapshot, averageQueryJSON) : !!isAverageLoaded;
        case CONST.SEARCH.COMPARE.PREVIOUS_PERIOD: {
            const periods = resolveComparisonPeriods(date);
            const trackedFrom = getTrackedFrom(snapshot);
            // A compared period that ends before the chart's data starts is not drawn, so the chart does not wait for it
            const isComparisonDrawn = !!periods && (!trackedFrom || periods.comparison.end >= trackedFrom);
            return !isComparisonDrawn || isSnapshotLoaded(previousPeriodSnapshot, previousPeriodQueryJSON);
        }
        default:
            return true;
    }
}

/** Checks whether the chart left its loading state, which waits for the data the compare mode adds when the chart has expenses. */
function isChartLoaded(chart: InsightsDashboardChart, filters: InsightsFilters): boolean {
    return isSnapshotLoaded(chart.snapshot, chart.queryJSON) && !chart.isAwaitingData && (isChartComparisonLoaded(chart, filters) || !hasSnapshotExpenses(chart.snapshot));
}

/** Checks whether the AI row shows: when a loaded chart has data, or while the charts load if it was shown before. */
function shouldShowAIRow(charts: InsightsDashboardChart[], filters: InsightsFilters, wasShown: boolean): boolean {
    const loadedCharts = charts.filter((chart) => isChartLoaded(chart, filters));
    if (loadedCharts.some(({snapshot}) => hasSnapshotExpenses(snapshot))) {
        return true;
    }
    return wasShown && loadedCharts.length < charts.length;
}

/** Checks whether every chart has its rows or the response confirmed an empty state, which READY alone does not tell because its charts can still be loading. */
function isDashboardContentVisible(state: InsightsDashboardState, charts: InsightsDashboardChart[], filters: InsightsFilters): boolean {
    if (state === INSIGHTS_DASHBOARD_STATE.EMPTY || state === INSIGHTS_DASHBOARD_STATE.NO_EXPENSES) {
        return true;
    }
    return state === INSIGHTS_DASHBOARD_STATE.READY && charts.every((chart) => isChartLoaded(chart, filters));
}

/** Resolves the page's state from the dashboard record and the snapshot of every chart on screen. */
function getDashboardState(
    dashboard: OnyxEntry<InsightsDashboard>,
    isOffline: boolean,
    charts: InsightsDashboardChart[],
    shouldUpsell: boolean,
    hasLoadedBefore = false,
): InsightsDashboardState {
    // Upsell wins over every other state because it is derived from policies already in Onyx, so the user never waits on GetInsights or sees the offline blocker.
    if (shouldUpsell) {
        return INSIGHTS_DASHBOARD_STATE.UPSELL;
    }

    const chartStates = charts.map((chart) => {
        const isLoaded = isSnapshotLoaded(chart.snapshot, chart.queryJSON);
        return {isLoaded, hasRows: isLoaded && hasSnapshotExpenses(chart.snapshot)};
    });
    const hasLoadedChart = chartStates.some(({isLoaded}) => isLoaded);
    const hasChartWithRows = chartStates.some(({hasRows}) => hasRows);
    // The other violation or Handled by stage may still have data, so empty charts and their stage controls stay on screen to switch back
    const hasStageControl = charts.some(({chart}) => chart.hasViolationStageControl || chart.groupBy === CONST.SEARCH.GROUP_BY.HANDLED_BY);

    if (isOffline && !hasLoadedChart && dashboard?.hasResults !== false) {
        return INSIGHTS_DASHBOARD_STATE.OFFLINE;
    }
    if (!isOffline && Object.keys(dashboard?.errors ?? {}).length > 0) {
        return dashboard?.responseJsonCode === CONST.JSON_CODE.NO_RESPONSE ? INSIGHTS_DASHBOARD_STATE.STALE : INSIGHTS_DASHBOARD_STATE.ERROR;
    }
    // On the first load, waits for GetInsights, whose response may replace the charts with the no-expenses state
    if (!hasDashboardResponse(dashboard) && !hasChartWithRows && !hasLoadedBefore && !(isOffline && hasLoadedChart)) {
        return INSIGHTS_DASHBOARD_STATE.LOADING;
    }
    if (hasChartWithRows) {
        return INSIGHTS_DASHBOARD_STATE.READY;
    }
    if (dashboard?.hasResults === false) {
        return INSIGHTS_DASHBOARD_STATE.NO_EXPENSES;
    }
    if (chartStates.every(({isLoaded}) => isLoaded)) {
        return hasStageControl ? INSIGHTS_DASHBOARD_STATE.READY : INSIGHTS_DASHBOARD_STATE.EMPTY;
    }
    return INSIGHTS_DASHBOARD_STATE.READY;
}

export {INSIGHTS_DASHBOARD_STATE, getDashboardState, hasDashboardResponse, hasSnapshotExpenses, isDashboardContentVisible, shouldShowAIRow};
export type {InsightsDashboardState, InsightsDashboardChart};
