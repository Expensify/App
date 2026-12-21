/** Shared group queries keep optimistic snapshots on the same cache keys as the rows that open them. */
import type {QueryFilterKey, QueryFilters, SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';

import {buildSearchQueryJSON, buildSearchQueryString} from './SearchQueryUtils';

/** Keep exclusions when narrowing a group, since overlapping groups can contain excluded expenses. */
function replaceIncludedFilterValues(flatFilters: QueryFilters, filterKey: QueryFilterKey, filterValues: Array<string | number>): QueryFilters {
    const newFlatFilters = flatFilters.filter((filter) => filter.key !== filterKey || filter.filters.every((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO));
    newFlatFilters.push({key: filterKey, filters: filterValues.map((value) => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value}))});
    return newFlatFilters;
}

function buildSpecificGroupQuery(queryJSON: SearchQueryJSON, filterKey: QueryFilterKey, filterValue: string | number): SearchQueryJSON | undefined {
    const newFlatFilters = replaceIncludedFilterValues(queryJSON.flatFilters, filterKey, [filterValue]);
    // The parent limit bounds groups, not the transactions inside a group.
    const newQueryJSON: SearchQueryJSON = {
        ...queryJSON,
        groupBy: undefined,
        limit: undefined,
        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        flatFilters: newFlatFilters,
    };
    return buildSearchQueryJSON(buildSearchQueryString(newQueryJSON));
}

export {buildSpecificGroupQuery, replaceIncludedFilterValues};
