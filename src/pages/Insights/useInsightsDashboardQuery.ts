/**
 * Builds the Insights dashboard's query, and the charts and Handled by stages it is built from, in a hook of its own, so
 * React Compiler memoizes them.
 */
import type {InsightsExclusions, InsightsDashboardID, InsightsGraphKey, InsightsSortOrders} from '@src/types/onyx';

import type {InsightsChartSpec, InsightsViolationStages} from './dashboardSpecs';
import type {InsightsFilters} from './insightsFilters';
import type {InsightsHandledByStage, InsightsHandledByStages} from './insightsHandledByStage';
import type {InsightsQuery} from './insightsQueries';

import INSIGHTS_DASHBOARD_SPECS from './dashboardSpecs';
import {resolveHandledByStages} from './insightsHandledByStage';
import buildInsightsJsonQuery from './insightsQueries';

type InsightsDashboardQueryParams = {
    dashboardID: InsightsDashboardID;

    /** False while the workspaces load and while the upsell is shown, since the dashboard requests no charts then */
    shouldBuildQuery: boolean;

    filters: InsightsFilters;

    /** The charts the workspaces in scope can show */
    visibleGraphKeys: InsightsGraphKey[];

    violationStages: InsightsViolationStages;

    exclusions: InsightsExclusions | undefined;

    /** The Handled by stage the user picked on each chart, before it is checked against `handledByStageOptions` */
    pickedHandledByStages: InsightsHandledByStages;

    /** The Handled by stages the workspaces in scope offer */
    handledByStageOptions: InsightsHandledByStage[];

    /** The day the chart queries end on, as yyyy-MM-dd */
    lastDay: string;

    /** The sort order the user picked on each chart, left out where it is the chart's own order */
    sortOrders?: InsightsSortOrders;
};

type InsightsDashboardQueryResult = {
    /** The supporting charts the dashboard shows and requests */
    eligibleCharts: InsightsChartSpec[];

    /** The Handled by stage each supporting chart is requested with */
    handledByStages: InsightsHandledByStages;

    /** Undefined when `shouldBuildQuery` is false */
    query: InsightsQuery | undefined;

    /** The snapshot hashes as one string, which keeps its value while the hashes do */
    snapshotHashesKey: string | undefined;
};

/** Returns the same query and charts for the same inputs, and builds new ones when any of them changes. */
function useInsightsDashboardQuery({
    dashboardID,
    shouldBuildQuery,
    filters,
    visibleGraphKeys,
    violationStages,
    exclusions,
    pickedHandledByStages,
    handledByStageOptions,
    lastDay,
    sortOrders,
}: InsightsDashboardQueryParams): InsightsDashboardQueryResult {
    // This hook calls no other hooks, so React Compiler only compiles it when asked to
    'use memo';

    const {supportingCharts} = INSIGHTS_DASHBOARD_SPECS[dashboardID];
    const eligibleCharts = supportingCharts.filter(({graphKey}) => visibleGraphKeys.includes(graphKey));
    const handledByStages = resolveHandledByStages(supportingCharts, pickedHandledByStages, handledByStageOptions);
    const query = shouldBuildQuery ? buildInsightsJsonQuery(dashboardID, filters, eligibleCharts, violationStages, exclusions, handledByStages, lastDay, sortOrders) : undefined;
    return {eligibleCharts, handledByStages, query, snapshotHashesKey: query?.snapshotHashes.join(',')};
}

export default useInsightsDashboardQuery;
