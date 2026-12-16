import type {ChartView, SearchView} from '@components/Search/types';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useShowSearchSnapshots from '@hooks/useShowSearchSnapshots';
import useTabFocusedRefresh from '@hooks/useTabFocusedRefresh';

import {getInsights} from '@libs/actions/Insights';
import {rand64} from '@libs/NumberUtils';
import {INSIGHTS_CHART_STATE} from '@libs/resolveInsightsChartData';

import type {InsightsChartSpec} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS, {getChartViewForComparison} from '@pages/Insights/dashboardSpecs';
import getInsightsLastDay from '@pages/Insights/getInsightsLastDay';
import {getExclusionsByGraph} from '@pages/Insights/insightsExclusions';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {getQueryGroupBy, isShowingRunningTotal} from '@pages/Insights/insightsGroupByUtils';
import {buildHomeInsightsJsonQuery} from '@pages/Insights/insightsQueries';
import {getTrackedFrom} from '@pages/Insights/insightsTrackedFrom';
import {hasDashboardResponse} from '@pages/Insights/resolveDashboardState';
import useInsightsChartData from '@pages/Insights/useInsightsChartData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {InsightsExclusions, Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

const {headlineChart, supportingCharts, queryType} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];

const RANKING_GRAPH_KEYS = [headlineChart, ...supportingCharts].filter((chart) => !!chart.rankedItems).map((chart) => chart.graphKey);

function isChartView(view: SearchView): view is ChartView {
    return view === CONST.SEARCH.VIEW.BAR || view === CONST.SEARCH.VIEW.LINE || view === CONST.SEARCH.VIEW.PIE;
}

/** Joining a workspace adds its members' spend to the chart without touching any local expense. */
function policyIDsSelector(policies: OnyxCollection<Policy>): string {
    return Object.values(policies ?? {})
        .map((policy) => policy?.id)
        .filter((policyID): policyID is string => !!policyID)
        .sort()
        .join(',');
}

/**
 * Builds the Home chart's query. It lives in its own hook because React Compiler treats `query` as mutable:
 * any method call on it after a hook call keeps the compiler from memoizing it, and building it on every render rebuilds every chart row.
 * The value a hook returns is frozen in its caller, so `useInsightData` can read `query` anywhere without losing that memoization.
 */
function useHomeInsightsQuery(chart: InsightsChartSpec, filters: InsightsFilters, exclusions: InsightsExclusions | undefined) {
    // Force memoization because this hook does not call other React hooks.
    'use memo';

    const query = buildHomeInsightsJsonQuery(chart, filters, exclusions);
    return {query, hash: query?.hash, snapshotHashesKey: query?.snapshotHashes.join(',')};
}

/** Requests the Spend dashboard chart Home shows and resolves its rows, comparison and state. */
function useInsightData(chart: InsightsChartSpec, filters: InsightsFilters) {
    const {isOffline} = useNetwork();
    const [policyIDs] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: policyIDsSelector});
    const [exclusions] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: (searchFilters) => getExclusionsByGraph(searchFilters, RANKING_GRAPH_KEYS)});

    const {query, hash, snapshotHashesKey} = useHomeInsightsQuery(chart, filters, exclusions);
    useShowSearchSnapshots(query?.snapshotHashes);
    const [dashboard] = useOnyx(`${ONYXKEYS.COLLECTION.INSIGHTS}${CONST.INSIGHTS.DASHBOARD.SPEND}_${hash}`);

    const chartQuery = query?.chartQuery ?? {chart, queryJSON: undefined};
    const [snapshot] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${chartQuery.queryJSON?.hash}`);
    const [previousPeriodSnapshot] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${chartQuery.previousPeriodQueryJSON?.hash}`);
    const [averageSnapshot] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${chartQuery.averageQueryJSON?.hash}`);
    const graph = dashboard?.graphs?.[chart.graphKey];
    const chartData = useInsightsChartData(
        {
            ...chartQuery,
            snapshot,
            previousPeriodSnapshot,
            averageSnapshot,
            average: {
                [CONST.SEARCH.CHART_METRIC.AMOUNT]: graph?.averageAmount,
                [CONST.SEARCH.CHART_METRIC.COUNT]: graph?.averageCount,
                [CONST.SEARCH.CHART_METRIC.DURATION]: graph?.averageDuration,
            },
            isAverageLoaded: hasDashboardResponse(dashboard),
        },
        filters,
    );

    const request = () => {
        if (!query || hash === undefined || isOffline) {
            return;
        }
        getInsights(CONST.INSIGHTS.DASHBOARD.SPEND, hash, query.jsonQuery, query.snapshotHashes, queryType, rand64(), query.inputQuery, true);
    };

    useTabFocusedRefresh(SCREENS.HOME, [hash, snapshotHashesKey, isOffline, policyIDs ?? ''].join('|'), request);

    const hasFailedToLoad = !isOffline && Object.keys(dashboard?.errors ?? {}).length > 0;
    const view = getChartViewForComparison(chart, !!chartData.comparison);

    return {
        queryJSON: chartQuery.queryJSON,
        groupBy: chart.groupBy ?? getQueryGroupBy(filters),
        view: isChartView(view) ? view : CONST.SEARCH.VIEW.BAR,
        data: chartData.data,
        comparison: chartData.comparison,
        isEveryItemExcluded: chartData.isEveryItemExcluded,
        state: hasFailedToLoad ? INSIGHTS_CHART_STATE.ERROR : chartData.state,
        shouldShowRunningTotal: isShowingRunningTotal(filters) && view === CONST.SEARCH.VIEW.LINE,
        trackedFrom: getTrackedFrom(snapshot),
        today: getInsightsLastDay(dashboard?.asOfDate),
        retry: request,
    };
}

export default useInsightData;
