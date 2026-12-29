import {useSearchResultsContext} from '@components/Search/SearchContext';
import type {ColumnEditing} from '@components/Search/SortableColumnMenu';
import type {SearchColumnType, SearchCustomColumnIds, ShownAndCurrentSearchQueries} from '@components/Search/types';

import Navigation from '@libs/Navigation/Navigation';
import {getCustomColumns, getRequiredSearchColumns, isColumnAvailableForViolationFilter} from '@libs/SearchColumnsUtils';
import {getPinnedColumns, getQueryWithPinnedColumns} from '@libs/SearchPinnedColumnsUtils';
import {buildSearchQueryString, queryHasViolationFilter, getValidGroupBy} from '@libs/SearchQueryUtils';
import {getColumnHiding, getCustomColumnDefault, updateSearchColumns} from '@libs/SearchUIUtils';

import ROUTES from '@src/ROUTES';

/**
 * @param searchQueries The query whose results are on screen and the search the user is on, which differ while a new search loads
 * @param searchQueries.shownQueryJSON The query whose results are on screen, which decides which of its columns can be hidden
 * @param searchQueries.currentSearchQueryJSON The search the user is on, which column changes build on
 * @param columns The columns the table shows, in order
 */
function useSearchColumnEditing({shownQueryJSON, currentSearchQueryJSON}: ShownAndCurrentSearchQueries, columns: SearchColumnType[]): ColumnEditing {
    const {currentSearchResults, shouldUseLiveData} = useSearchResultsContext();

    // A grouped search saves its group columns and the expense columns its groups expand to in the same list, the way the Columns page does.
    const groupBy = getValidGroupBy(shownQueryJSON.groupBy);
    const tableLevelColumns = new Set<SearchColumnType>(getCustomColumns(groupBy ?? shownQueryJSON.type));
    const selectableColumns = new Set<SearchColumnType>([...tableLevelColumns, ...(groupBy ? getCustomColumns(shownQueryJSON.type) : [])]);
    const shownColumns = columns.filter((column): column is SearchCustomColumnIds => tableLevelColumns.has(column));
    // The table drops some saved columns, e.g. Amount debited when no row has one.
    const savedColumns = [shownQueryJSON.columns ?? []].flat().filter((column) => selectableColumns.has(column));
    // A grouped table with none saved shows its default group columns minus the ones it drops, e.g. Amount debited when no group has one.
    // Starting from the defaults keeps those, the way the Columns page does.
    const defaultGroupColumns = groupBy ? getCustomColumnDefault(groupBy) : [];
    // Expense columns are never added here: with none saved, expanded groups derive them from their data.
    const unsavedColumns = [...shownColumns.filter((column) => !defaultGroupColumns.includes(column)), ...defaultGroupColumns];
    const {hidableColumns, getColumnsWithout} = getColumnHiding({
        shownColumns,
        savedColumns,
        requiredColumns: getRequiredSearchColumns(queryHasViolationFilter(shownQueryJSON)),
        unsavedColumns,
        isTableColumn: (column) => tableLevelColumns.has(column),
    });

    const hideColumn = (column: SearchColumnType) => {
        const hasViolationFilter = queryHasViolationFilter(currentSearchQueryJSON);
        // The columns come from the table on screen, which can still show the Violations column after the new search dropped its violation filter.
        const columnsToSave = getColumnsWithout(column).filter((savedColumn) => isColumnAvailableForViolationFilter(savedColumn, hasViolationFilter));
        const queryWithoutColumn = {...currentSearchQueryJSON, columns: columnsToSave};
        const query = buildSearchQueryString(getQueryWithPinnedColumns(queryWithoutColumn, getPinnedColumns(currentSearchQueryJSON), hasViolationFilter));
        updateSearchColumns(query, currentSearchQueryJSON, shouldUseLiveData ? undefined : currentSearchResults);
    };

    const editColumns = () => {
        Navigation.navigate(ROUTES.SEARCH_COLUMNS);
    };

    return {hidableColumns, hideColumn, editColumns};
}

export default useSearchColumnEditing;
