/** Builds the requests a Details panel makes: the Search query behind Top expenses, and the GetInsightsDetails requests for its other sections. */
import {buildChartDrillDownQuery} from '@components/Search/chartDrillDown';
import type {SearchQueryJSON, SearchQueryString} from '@components/Search/types';

import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {isValidDate} from '@libs/ValidationUtils';

import type {InsightsChartSpec, InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import getInsightsLastDay from '@pages/Insights/getInsightsLastDay';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';
import {applyInsightsFilters, buildRecentHistoryQueryString, buildTopExpensesQueryJSON, withInsightsSnapshotHash} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import type {InsightsBiggestChangesGroupBy} from '@src/types/onyx';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';
import type {InsightsDetailsItem} from './insightsDetailsItem';

import buildInsightsDetailsQuery from './buildInsightsDetailsQuery';

type BuildInsightsDetailsQueriesParams = {
    chartSpec: InsightsChartSpec;
    filters: InsightsFilters;

    /** Workspaces Compliance counts, which the item's Spend query lists instead of the filtered ones */
    compliancePolicyIDs?: string[];

    item: InsightsDetailsItem;
    itemKey: string;

    /** First day of a period the panel covers instead of the dashboard's Date range */
    periodStart: string | undefined;

    periodEnd: string | undefined;

    /** Whether the panel summarizes a day, week, month, quarter or year */
    periodGroupBy: InsightsTimeGroupBy | undefined;

    /** Last day the dashboard counted expenses through */
    asOf: string | undefined;

    biggestChangesGroupBy: InsightsBiggestChangesGroupBy;

    /** Whether a Compliance graph counts violations at submission or approval */
    violationStage?: InsightsViolationStage;
};

type InsightsDetailsQueries = {
    /** Spend query for the item's expenses through the dashboard's last day */
    drillDownQuery: SearchQueryString | undefined;

    topExpensesQueryJSON: Readonly<SearchQueryJSON> | undefined;

    /** Spend query for the periods Recent history lists */
    recentHistoryQueryJSON: Readonly<SearchQueryJSON> | undefined;

    detailsQuery: InsightsDetailsQuery | undefined;

    /** Request for Biggest changes alone, sent when its grouping changes */
    biggestChangesQuery: InsightsDetailsQuery | undefined;
};

function buildInsightsDetailsQueries({
    chartSpec,
    filters,
    compliancePolicyIDs,
    item,
    itemKey,
    periodStart,
    periodEnd,
    periodGroupBy,
    asOf,
    biggestChangesGroupBy,
    violationStage,
}: BuildInsightsDetailsQueriesParams): InsightsDetailsQueries {
    const lastDay = getInsightsLastDay(asOf);

    // An item given a period covers it instead of the dashboard's Date range
    const isNarrowedToPeriod = !!periodStart && !!periodEnd && isValidDate(periodStart) && isValidDate(periodEnd);
    const requestFilters: InsightsFilters = isNarrowedToPeriod ? {...filters, date: {from: periodStart, to: periodEnd}} : filters;

    // Search queries for the item's expenses, through the dashboard's last day
    const searchFilters: InsightsFilters = {...requestFilters, policyIDs: compliancePolicyIDs ?? requestFilters.policyIDs};
    const queryJSONThroughToday = buildSearchQueryJSON(applyInsightsFilters(chartSpec, searchFilters, undefined, lastDay));
    const drillDownQuery = queryJSONThroughToday ? buildChartDrillDownQuery(queryJSONThroughToday, item.filterQuery) : undefined;
    const topExpensesQueryJSON = drillDownQuery ? withInsightsSnapshotHash(buildTopExpensesQueryJSON(drillDownQuery), chartSpec.graphKey) : undefined;
    const topExpensesSnapshotHash = topExpensesQueryJSON?.hash;

    // GetInsightsDetails requests: one for every section, and one for Biggest changes alone when its grouping changes
    const buildDetailsQuery = (sections: InsightsChartSpec['detailsSections']) =>
        topExpensesSnapshotHash === undefined
            ? undefined
            : buildInsightsDetailsQuery({
                  graphKey: chartSpec.graphKey,
                  sections,
                  biggestChangesGroupBy,
                  filters: requestFilters,
                  periodGroupBy,
                  itemGroupBy: chartSpec.groupBy,
                  itemKey,
                  periodEnd,
                  topExpensesSnapshotHash,
                  lastDay,
                  violationStage,
                  compliancePolicyIDs,
              });

    const detailsQuery = buildDetailsQuery(chartSpec.detailsSections);

    return {
        drillDownQuery,
        topExpensesQueryJSON,
        recentHistoryQueryJSON: detailsQuery
            ? buildSearchQueryJSON(buildRecentHistoryQueryString(searchFilters, detailsQuery.periodGroupBy, detailsQuery.period.end, item.filterQuery, chartSpec))
            : undefined,
        detailsQuery,
        biggestChangesQuery: chartSpec.detailsSections?.includes(CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES)
            ? buildDetailsQuery([CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES])
            : undefined,
    };
}

export default buildInsightsDetailsQueries;
export type {BuildInsightsDetailsQueriesParams, InsightsDetailsQueries};
