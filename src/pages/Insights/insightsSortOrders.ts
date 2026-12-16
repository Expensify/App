/** Sort order a user picked on an Insights ranking chart that offers one. Each chart keeps its own pick, saved with the user's other Insights filters. */
import type {SearchQueryJSON, SortOrder} from '@components/Search/types';

import {getLastSearchQuery, isGroupEntry, isSearchDataLoaded} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {InsightsGraphKey, InsightsSortOrders, InsightsSortOrderSearchKey, SearchFilters} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxEntry} from 'react-native-onyx';

function getSortOrderSearchKey(graphKey: InsightsGraphKey): InsightsSortOrderSearchKey {
    return `${CONST.INSIGHTS.SORT_ORDER_SEARCH_KEY_PREFIX}${graphKey}`;
}

function isSortOrder(value: string | undefined): value is SortOrder {
    return value === CONST.SEARCH.SORT_ORDER.ASC || value === CONST.SEARCH.SORT_ORDER.DESC;
}

/** Reads the sort order saved for each given chart, leaving out the charts with no pick or an unreadable one. */
function getSelectedSortOrders(searchFilters: OnyxEntry<SearchFilters>, graphKeys: InsightsGraphKey[]): InsightsSortOrders {
    const sortOrders: InsightsSortOrders = {};
    for (const graphKey of graphKeys) {
        const sortOrder = getLastSearchQuery(searchFilters, getSortOrderSearchKey(graphKey));
        if (isSortOrder(sortOrder)) {
            sortOrders[graphKey] = sortOrder;
        }
    }
    return sortOrders;
}

/** Counts the items with data a ranking chart's snapshot holds, before the chart cuts them to its limit. Returns nothing until the snapshot loads. */
function getRankedRowCount(snapshot: OnyxEntry<SearchResults>, queryJSON: Readonly<SearchQueryJSON> | undefined): number | undefined {
    if (!isSearchDataLoaded(snapshot, queryJSON)) {
        return undefined;
    }
    const data = snapshot?.data;
    if (!data) {
        return 0;
    }
    return Object.keys(data)
        .filter(isGroupEntry)
        .filter((key) => data[key].count > 0).length;
}

export {getRankedRowCount, getSelectedSortOrders, getSortOrderSearchKey, isSortOrder};
