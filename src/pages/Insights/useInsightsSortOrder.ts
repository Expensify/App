/** Reads the sort order the user picked for one Insights ranking chart, saved with their other Insights filters. */
import type {SortOrder} from '@components/Search/types';

import useOnyx from '@hooks/useOnyx';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {getSavedSortOrder} from './insightsSortOrders';

/** Returns the order saved for a chart, or undefined when the user hasn't picked one or the chart is unknown. */
function useInsightsSortOrder(graphKey: string): SortOrder | undefined {
    const [sortOrder] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {
        selector: (searchFilters) => {
            const knownGraphKey = Object.values(CONST.INSIGHTS.GRAPH).find((key) => key === graphKey);
            return knownGraphKey ? getSavedSortOrder(searchFilters, knownGraphKey) : undefined;
        },
    });
    return sortOrder;
}

export default useInsightsSortOrder;
