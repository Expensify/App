/** Sort order a user picked on an Insights ranking chart that offers one. Each chart keeps its own pick, saved with the user's other Insights filters. */
import type {SearchQueryJSON, SortOrder} from '@components/Search/types';

import {getLastSearchQuery, isGroupEntry, isSearchDataLoaded} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {InsightsGraphKey, InsightsSortOrders, InsightsSortOrderSearchKey, SearchFilters} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxEntry} from 'react-native-onyx';

import type {InsightsChartSpec} from './dashboardSpecs';

function getSortOrderSearchKey(graphKey: InsightsGraphKey): InsightsSortOrderSearchKey {
    return `${CONST.INSIGHTS.SORT_ORDER_SEARCH_KEY_PREFIX}${graphKey}`;
}

function isSortOrder(value: string | undefined): value is SortOrder {
    return value === CONST.SEARCH.SORT_ORDER.ASC || value === CONST.SEARCH.SORT_ORDER.DESC;
}

/** Reads the sort order saved for a chart. A missing or unknown value means the user hasn't picked one. */
function getSavedSortOrder(searchFilters: OnyxEntry<SearchFilters>, graphKey: InsightsGraphKey): SortOrder | undefined {
    const sortOrder = getLastSearchQuery(searchFilters, getSortOrderSearchKey(graphKey));
    return isSortOrder(sortOrder) ? sortOrder : undefined;
}

/** Reads the sort order saved for each chart with a sort order control, leaving out the charts whose pick is missing, unreadable or the chart's own order. */
function getSelectedSortOrders(searchFilters: OnyxEntry<SearchFilters>, charts: InsightsChartSpec[]): InsightsSortOrders {
    const sortOrders: InsightsSortOrders = {};
    for (const chart of charts) {
        const sortOrder = chart.hasSortOrderControl ? getSavedSortOrder(searchFilters, chart.graphKey) : undefined;
        if (sortOrder && sortOrder !== chart.sortOrder) {
            sortOrders[chart.graphKey] = sortOrder;
        }
    }
    return sortOrders;
}

/** Counts the items of a duration ranking's snapshot data with a time to rank them by, before the chart cuts them to its limit. */
function countRankedRows(data: SearchResults['data'] | undefined): number {
    if (!data) {
        return 0;
    }
    return Object.keys(data)
        .filter(isGroupEntry)
        .filter((key) => {
            const group = data[key];
            return group.count > 0 && 'averageDuration' in group && typeof group.averageDuration === 'number';
        }).length;
}

/** Counts the items a duration ranking's snapshot holds with a time to rank them by, before the chart cuts them to its limit. Returns nothing until the snapshot loads. */
function getRankedRowCount(snapshot: OnyxEntry<SearchResults>, queryJSON: Readonly<SearchQueryJSON> | undefined): number | undefined {
    if (!isSearchDataLoaded(snapshot, queryJSON)) {
        return undefined;
    }
    return countRankedRows(snapshot?.data);
}

/** With no more items than the chart shows, fastest first would list the same items and the selector is hidden, so they go slowest first. */
function shouldListSlowestFirst(chart: InsightsChartSpec, rankedRowCount: number | undefined): boolean {
    return !!chart.hasSortOrderControl && chart.sortOrder === CONST.SEARCH.SORT_ORDER.ASC && (rankedRowCount ?? Infinity) <= (chart.limit ?? 0);
}

/** With no more items than the chart shows, both orders list the same ones. Until the picked order's data loads, the selector stays so the pick can be undone. */
function getShouldShowSortOrderControl(chart: InsightsChartSpec, rankedRowCount: number | undefined, pickedSortOrder: SortOrder | undefined): boolean {
    return !!chart.hasSortOrderControl && !!chart.sortOrder && (rankedRowCount === undefined ? !!pickedSortOrder : rankedRowCount > (chart.limit ?? 0));
}

export {countRankedRows, getRankedRowCount, getSavedSortOrder, getSelectedSortOrders, getSortOrderSearchKey, shouldListSlowestFirst, getShouldShowSortOrderControl};
