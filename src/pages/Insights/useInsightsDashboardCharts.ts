/**
 * Resolves the charts the Insights dashboard shows, in a hook of its own, so React Compiler memoizes them. A dashboard
 * render that changes none of the inputs returns the same charts, and the chart cards don't prepare their data again.
 */
import useMultipleSnapshots from '@hooks/useMultipleSnapshots';

import CONST from '@src/CONST';
import type {InsightsDashboardID, InsightsExclusions, InsightsSortOrders} from '@src/types/onyx';
import type InsightsDashboard from '@src/types/onyx/InsightsDashboard';

import type {InsightsChartSpec, InsightsScopeEligibility, InsightsViolationStages} from './dashboardSpecs';
import type {InsightsFilters} from './insightsFilters';
import type {InsightsHandledByStages} from './insightsHandledByStage';
import type {InsightsChartQuery, InsightsQuery} from './insightsQueries';
import type {InsightsDashboardChart} from './resolveDashboardState';
import type useReusableAverageGraph from './useReusableAverageGraph';

import INSIGHTS_DASHBOARD_SPECS, {applySortOrder, applyViolationStage} from './dashboardSpecs';
import {applyHandledByStage} from './insightsHandledByStage';
import {buildOtherSortOrderQueryJSON} from './insightsQueries';
import {getRankedRowCount, getShouldShowSortOrderControl, shouldListSlowestFirst} from './insightsSortOrders';

type InsightsDashboardChartsParams = {
    dashboardID: InsightsDashboardID;

    /** Undefined while the workspaces load and while the upsell is shown */
    query: InsightsQuery | undefined;

    /** The supporting charts the workspaces in scope can show */
    eligibleCharts: InsightsChartSpec[];

    filters: InsightsFilters;
    violationStages: InsightsViolationStages;
    handledByStages: InsightsHandledByStages;
    exclusions: InsightsExclusions | undefined;
    sortOrders: InsightsSortOrders | undefined;

    /** The day the chart queries end on, as yyyy-MM-dd */
    lastDay: string;

    /** The graphs of the current dashboard's record, passed apart from the record so its other fields don't build new charts */
    graphs: InsightsDashboard['graphs'];

    /** ID of the GetInsights response stored in the dashboard's record */
    insightsResponseID: string | undefined;

    isCurrentDashboardLoaded: boolean;
    getReusableAverageGraph: ReturnType<typeof useReusableAverageGraph>['getReusableAverageGraph'];
    scopeEligibility: InsightsScopeEligibility;

    /** Whether the dashboard's response is still on its way, so the headline keeps its summary skeleton */
    shouldWaitForSummary: boolean;

    /** Whether Top tags waits for the tag level to fall back to one the workspaces have */
    isTopTagsWaitingForLevel: boolean;
};

type VisibleChartQueriesParams = Pick<
    InsightsDashboardChartsParams,
    'dashboardID' | 'query' | 'eligibleCharts' | 'filters' | 'violationStages' | 'handledByStages' | 'exclusions' | 'sortOrders' | 'lastDay'
>;

/**
 * Returns the query of every visible chart and the snapshots they read. It is apart from the hook below because React
 * Compiler drops the memoization of values that are still being built when another hook is called.
 */
function useVisibleChartQueries({dashboardID, query, eligibleCharts, filters, violationStages, handledByStages, exclusions, sortOrders, lastDay}: VisibleChartQueriesParams) {
    // This hook calls no other hooks, so React Compiler only compiles it when asked to
    'use memo';

    // Until the workspaces load, the charts have no query to read data for, so they show their loading state
    const visibleChartQueries = query
        ? [query.headlineChart, ...query.supportingCharts]
        : [INSIGHTS_DASHBOARD_SPECS[dashboardID].headlineChart, ...eligibleCharts].map((chart): InsightsChartQuery => ({
              chart: applySortOrder(applyHandledByStage(applyViolationStage(chart, violationStages[chart.graphKey]), handledByStages[chart.graphKey]), sortOrders?.[chart.graphKey]),
              queryJSON: undefined,
          }));
    // Both orders hold as many items, so offline the cached one decides whether the selector shows
    const otherSortOrderQueries = visibleChartQueries.map(({chart, queryJSON}) =>
        queryJSON ? buildOtherSortOrderQueryJSON(dashboardID, chart, filters, exclusions?.[chart.graphKey], lastDay) : undefined,
    );
    const snapshotHashes = visibleChartQueries
        .flatMap(({queryJSON, previousPeriodQueryJSON, averageQueryJSON}) => [queryJSON, previousPeriodQueryJSON, averageQueryJSON])
        .concat(otherSortOrderQueries)
        .flatMap((chartQueryJSON) => (chartQueryJSON ? [String(chartQueryJSON.hash)] : []));
    return {visibleChartQueries, otherSortOrderQueries, snapshotHashes};
}

/** Returns the headline chart followed by the supporting ones. */
function useInsightsDashboardCharts({
    dashboardID,
    query,
    eligibleCharts,
    filters,
    violationStages,
    handledByStages,
    exclusions,
    sortOrders,
    lastDay,
    graphs,
    insightsResponseID,
    isCurrentDashboardLoaded,
    getReusableAverageGraph,
    scopeEligibility,
    shouldWaitForSummary,
    isTopTagsWaitingForLevel,
}: InsightsDashboardChartsParams): InsightsDashboardChart[] {
    const {visibleChartQueries, otherSortOrderQueries, snapshotHashes} = useVisibleChartQueries({
        dashboardID,
        query,
        eligibleCharts,
        filters,
        violationStages,
        handledByStages,
        exclusions,
        sortOrders,
        lastDay,
    });
    const snapshots = useMultipleSnapshots(snapshotHashes);
    return visibleChartQueries.map((chartQuery, index): InsightsDashboardChart => {
        const currentGraph = graphs?.[chartQuery.chart.graphKey];
        const graph = isCurrentDashboardLoaded ? currentGraph : getReusableAverageGraph(chartQuery.chart);
        const snapshot = chartQuery.queryJSON ? snapshots[chartQuery.queryJSON.hash] : undefined;
        const previousPeriodSnapshot = chartQuery.previousPeriodQueryJSON ? snapshots[chartQuery.previousPeriodQueryJSON.hash] : undefined;
        // A different dashboard query or Search can refresh shared rows without updating this dashboard record.
        const headlineSummary = insightsResponseID && snapshot?.insightsResponseID === insightsResponseID ? currentGraph?.headlineSummary : undefined;
        const {chart, queryJSON, previousPeriodQueryJSON} = chartQuery;
        const otherSortOrderQueryJSON = otherSortOrderQueries.at(index);
        const rankedRowCount =
            getRankedRowCount(snapshot, queryJSON) ?? getRankedRowCount(otherSortOrderQueryJSON ? snapshots[otherSortOrderQueryJSON.hash] : undefined, otherSortOrderQueryJSON);
        return {
            ...chartQuery,
            ...(shouldListSlowestFirst(chart, rankedRowCount) && {
                queryJSON: queryJSON && {...queryJSON, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
                previousPeriodQueryJSON: previousPeriodQueryJSON && {...previousPeriodQueryJSON, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            }),
            snapshot,
            previousPeriodSnapshot,
            averageSnapshot: chartQuery.averageQueryJSON ? snapshots[chartQuery.averageQueryJSON.hash] : undefined,
            average: {
                [CONST.SEARCH.CHART_METRIC.AMOUNT]: graph?.averageAmount,
                [CONST.SEARCH.CHART_METRIC.COUNT]: graph?.averageCount,
                [CONST.SEARCH.CHART_METRIC.DURATION]: graph?.averageDuration,
            },
            isAverageLoaded: isCurrentDashboardLoaded || !!graph,
            headlineSummary: headlineSummary?.previous && previousPeriodSnapshot?.insightsResponseID !== insightsResponseID ? {current: headlineSummary.current} : headlineSummary,
            shouldWaitForSummary,
            eligiblePolicyIDs: graph?.eligiblePolicyIDs ?? scopeEligibility.compliancePolicyIDs,
            stages: chartQuery.chart.stages?.filter(({workflowStage}) => scopeEligibility.enabledStages[chartQuery.chart.graphKey]?.includes(workflowStage)),
            isAwaitingData: isTopTagsWaitingForLevel && chartQuery.chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS,
            // Read from the current response only, since the entry reused for averages can cover other dates
            isFullyAutomated: isCurrentDashboardLoaded && currentGraph?.isFullyAutomated,
            shouldShowSortOrderControl: getShouldShowSortOrderControl(chart, rankedRowCount, sortOrders?.[chart.graphKey]),
        };
    });
}

export type {InsightsDashboardChartsParams};
export default useInsightsDashboardCharts;
