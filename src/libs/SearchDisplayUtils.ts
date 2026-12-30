/**
 * Compares a search's display options (sorting, grouping, view, limit, group currency and columns) against its default
 * search, to tell which of them the user changed and whether the search can be saved.
 */
import type {SearchFilterKey, SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';
import type {SearchResultsInfo} from '@src/types/onyx/SearchResults';

import {getPinnedColumns} from './SearchPinnedColumnsUtils';
import {
    buildSearchQueryJSON,
    getDisplayDefaultQueryJSON,
    getFilterFromQuery,
    getSearchQueryError,
    hasFiltersChangedFromDefault,
    shouldResetSort,
    shouldResetSortForViewChange,
} from './SearchQueryUtils';

// Keys whose change alone doesn't offer Save. The Spend footer's selections are still saved with a search, but changing
// them is undone from the footer's own Reset, so they offer neither Save nor Reset in the header.
const NON_SAVABLE_FILTER_KEYS = new Set<SearchFilterKey>([
    CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY,
]);

/**
 * The sort the query falls back to. While the query keeps the default query's grouping and view, that's the default
 * query's sort. Changing them resets the sort to the one the new grouping and view start with (see
 * buildFilterQueryWithSortDefaults), so that sort is the default then, e.g. groupBy:category sorts its groups A-Z.
 */
function getDisplayDefaultSort(currentQueryJSON: SearchQueryJSON, defaultQueryJSON: SearchQueryJSON): Pick<SearchQueryJSON, 'sortBy' | 'sortOrder'> {
    const keepsDefaultSort =
        !shouldResetSort({newGroupBy: currentQueryJSON.groupBy, oldGroupBy: defaultQueryJSON.groupBy}) &&
        !shouldResetSortForViewChange({newView: currentQueryJSON.view, oldView: defaultQueryJSON.view, groupBy: currentQueryJSON.groupBy});
    if (keepsDefaultSort) {
        return {sortBy: defaultQueryJSON.sortBy, sortOrder: defaultQueryJSON.sortOrder};
    }

    const queryParts = [`${CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE}:${currentQueryJSON.type}`];
    if (currentQueryJSON.groupBy) {
        queryParts.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY}:${currentQueryJSON.groupBy}`);
    }
    if (currentQueryJSON.view) {
        queryParts.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW}:${currentQueryJSON.view}`);
    }
    const groupingDefaultQueryJSON = buildSearchQueryJSON(queryParts.join(' '));
    return {
        sortBy: groupingDefaultQueryJSON?.sortBy ?? defaultQueryJSON.sortBy,
        sortOrder: groupingDefaultQueryJSON?.sortOrder ?? defaultQueryJSON.sortOrder,
    };
}

function getGroupCurrencyValue(queryJSON: SearchQueryJSON) {
    return getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY).value?.at(0);
}

/** The table layout a query saves: its columns and the pins on them. */
function getColumnsValue(queryJSON: SearchQueryJSON) {
    const {left, right} = getPinnedColumns(queryJSON);
    return [[queryJSON.columns ?? []].flat().join(','), left.join(','), right.join(',')].join('|');
}

type ChangedDisplayOptions = {
    /** The sort column or order, which the Sort by option resets together */
    sort: boolean;
    sortOrder: boolean;
    groupBy: boolean;
    view: boolean;
    limit: boolean;
    groupCurrency: boolean;
    columns: boolean;
};

function getChangedDisplayOptions(currentQueryJSON: SearchQueryJSON | undefined, searchDefaultQueryJSON: SearchQueryJSON | undefined): ChangedDisplayOptions | undefined {
    if (!currentQueryJSON) {
        return undefined;
    }

    const defaultQueryJSON = getDisplayDefaultQueryJSON(currentQueryJSON, searchDefaultQueryJSON);
    if (!defaultQueryJSON) {
        return undefined;
    }

    const defaultSort = getDisplayDefaultSort(currentQueryJSON, defaultQueryJSON);
    const sortOrder = currentQueryJSON.sortOrder !== defaultSort.sortOrder;
    return {
        sort: currentQueryJSON.sortBy !== defaultSort.sortBy || sortOrder,
        sortOrder,
        groupBy: currentQueryJSON.groupBy !== defaultQueryJSON.groupBy,
        view: currentQueryJSON.view !== defaultQueryJSON.view,
        limit: currentQueryJSON.limit !== defaultQueryJSON.limit,
        groupCurrency: getGroupCurrencyValue(currentQueryJSON) !== getGroupCurrencyValue(defaultQueryJSON),
        columns: getColumnsValue(currentQueryJSON) !== getColumnsValue(defaultQueryJSON),
    };
}

function getChangedDisplayOptionsCount(currentQueryJSON: SearchQueryJSON | undefined, searchDefaultQueryJSON: SearchQueryJSON | undefined): number {
    const changedOptions = getChangedDisplayOptions(currentQueryJSON, searchDefaultQueryJSON);
    if (!changedOptions) {
        return 0;
    }

    // The sort order is counted with the sort column, since the Sort by option resets both
    const {sortOrder, ...countedOptions} = changedOptions;
    return Object.values(countedOptions).filter(Boolean).length;
}

function isSearchQuerySavable(
    currentQueryJSON: SearchQueryJSON | undefined,
    defaultQueryJSON: SearchQueryJSON | undefined,
    search?: Pick<SearchResultsInfo, 'hash' | 'responseJsonCode'>,
    shouldReturnTripRooms = false,
    isBillPayBetaEnabled = true,
) {
    if (!currentQueryJSON) {
        return false;
    }

    if (getSearchQueryError(currentQueryJSON, search, shouldReturnTripRooms, isBillPayBetaEnabled)) {
        return false;
    }

    // A query without a default query isn't bound to any suggested or saved search
    // (e.g. a trip or chat type query), so it's savable as is, even without filters or a keyword.
    if (!defaultQueryJSON) {
        return true;
    }

    return hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON, NON_SAVABLE_FILTER_KEYS) || getChangedDisplayOptionsCount(currentQueryJSON, defaultQueryJSON) > 0;
}

export {getChangedDisplayOptions, getChangedDisplayOptionsCount, getDisplayDefaultSort, getGroupCurrencyValue, isSearchQuerySavable};
