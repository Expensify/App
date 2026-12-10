/**
 * Resolves the order each Insights chart with a sort order control ranks its items in. A chart follows the user's pick only while it has more items than it shows,
 * since with fewer both orders list the same items and the control is hidden.
 */
import type {SortOrder} from '@components/Search/types';

import useMultipleSnapshots from '@hooks/useMultipleSnapshots';
import useOnyx from '@hooks/useOnyx';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsDashboardID, InsightsExclusions, InsightsGraphKey, InsightsSortOrders} from '@src/types/onyx';

import type {InsightsChartSpec} from './dashboardSpecs';
import type {InsightsFilters} from './insightsFilters';

import {applySortOrder} from './dashboardSpecs';
import {buildChartSnapshotQueryJSON} from './insightsQueries';
import {getRankedRowCount, getSelectedSortOrders} from './insightsSortOrders';

/** How many items each chart with a sort order control has to rank, missing until one of the chart's snapshots loads */
type InsightsRankedRowCounts = Partial<Record<InsightsGraphKey, number>>;

type UseInsightsSortOrdersParams = {
    dashboardID: InsightsDashboardID;
    filters: InsightsFilters;

    /** Charts as the dashboard declares them */
    charts: InsightsChartSpec[];

    /** Undefined until Onyx reads the saved exclusions */
    exclusions: InsightsExclusions | undefined;

    /** ID of the dashboard's latest GetInsights response, which marks the snapshots it wrote as the most recent ones */
    insightsResponseID: string | undefined;
};

type InsightsSortOrdersResult = {
    /** Order of each chart ranked the other way round than it declares */
    sortOrders: InsightsSortOrders;
    rankedRowCounts: InsightsRankedRowCounts;
};

function useInsightsSortOrders({dashboardID, filters, charts, exclusions, insightsResponseID}: UseInsightsSortOrdersParams): InsightsSortOrdersResult {
    const sortableCharts = charts.filter((chart) => chart.hasSortOrderControl);
    const graphKeys = sortableCharts.map((chart) => chart.graphKey);
    const [selectedSortOrders] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: (searchFilters) => getSelectedSortOrders(searchFilters, graphKeys)});
    const chartQueries = sortableCharts.map((chart) => {
        const buildQueryJSON = (sortOrder: SortOrder) => buildChartSnapshotQueryJSON(dashboardID, applySortOrder(chart, sortOrder), filters, undefined, exclusions?.[chart.graphKey]);
        return {
            chart,
            queries: {
                [CONST.SEARCH.SORT_ORDER.ASC]: buildQueryJSON(CONST.SEARCH.SORT_ORDER.ASC),
                [CONST.SEARCH.SORT_ORDER.DESC]: buildQueryJSON(CONST.SEARCH.SORT_ORDER.DESC),
            },
        };
    });
    // Both orders rank the same items, so the snapshot of either one tells how many there are
    const snapshots = useMultipleSnapshots(chartQueries.flatMap(({queries}) => Object.values(queries).flatMap((queryJSON) => (queryJSON ? [String(queryJSON.hash)] : []))));

    const sortOrders: InsightsSortOrders = {};
    const rankedRowCounts: InsightsRankedRowCounts = {};
    for (const {chart, queries} of chartQueries) {
        const selectedSortOrder = selectedSortOrders?.[chart.graphKey] ?? chart.sortOrder ?? CONST.SEARCH.SORT_ORDER.DESC;
        const otherSortOrder = selectedSortOrder === CONST.SEARCH.SORT_ORDER.ASC ? CONST.SEARCH.SORT_ORDER.DESC : CONST.SEARCH.SORT_ORDER.ASC;
        const loadedCounts = [selectedSortOrder, otherSortOrder].flatMap((sortOrder) => {
            const queryJSON = queries[sortOrder];
            const snapshot = queryJSON ? snapshots[queryJSON.hash] : undefined;
            const count = getRankedRowCount(snapshot, queryJSON);
            return count === undefined ? [] : [{count, isLatest: !!insightsResponseID && snapshot?.insightsResponseID === insightsResponseID}];
        });
        // A snapshot cached from an earlier visit can hold a different number of items, so the one the latest response wrote is counted first
        const rankedRowCount = (loadedCounts.find(({isLatest}) => isLatest) ?? loadedCounts.at(0))?.count;
        if (rankedRowCount !== undefined) {
            rankedRowCounts[chart.graphKey] = rankedRowCount;
        }
        // Until a snapshot loads the pick is requested, and the chart goes back to its own order once the response shows it has nothing to choose between
        const canFollowSelection = rankedRowCount === undefined || rankedRowCount > (chart.limit ?? 0);
        if (canFollowSelection && selectedSortOrder !== chart.sortOrder) {
            sortOrders[chart.graphKey] = selectedSortOrder;
        }
    }

    return {sortOrders, rankedRowCounts};
}

export default useInsightsSortOrders;
export type {InsightsRankedRowCounts};
