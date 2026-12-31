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
import {getTrackedFrom} from '@pages/Insights/insightsTrackedFrom';
import {hasDashboardResponse} from '@pages/Insights/resolveDashboardState';
import useInsightsChartData from '@pages/Insights/useInsightsChartData';
import useInsightsLastDay from '@pages/Insights/useInsightsLastDay';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useHomeInsightsQuery from './useHomeInsightsQuery';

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

/** Requests the Spend dashboard chart Home shows and resolves its rows, comparison and state. */
function useInsightData(chart: InsightsChartSpec, filters: InsightsFilters) {
    const {isOffline} = useNetwork();
    const [policyIDs] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: policyIDsSelector});
    const [exclusions] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: (searchFilters) => getExclusionsByGraph(searchFilters, RANKING_GRAPH_KEYS)});

    const lastDay = useInsightsLastDay();
    const {query, snapshotHashesKey} = useHomeInsightsQuery(chart, filters, exclusions, lastDay);
    const hash = query?.hash;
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
        getInsights(CONST.INSIGHTS.DASHBOARD.SPEND, hash, query.jsonQuery, query.snapshotHashes, queryType, rand64(), query.inputQuery, {isHome: true});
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
