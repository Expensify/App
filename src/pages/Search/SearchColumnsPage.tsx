import ColumnsSettingsList from '@components/ColumnsSettingsList';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import useSearchColumnsToShow from '@components/Search/hooks/useSearchColumnsToShow';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import type {SearchCustomColumnIds} from '@components/Search/types';

import useIsVendorColumnAvailable from '@hooks/useIsVendorColumnAvailable';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import {getCustomColumns, getRequiredSearchColumns, isColumnAvailableForReportFields, isColumnAvailableForViolationFilter, isReportFieldColumn} from '@libs/SearchColumnsUtils';
import {getPinnedColumns} from '@libs/SearchPinnedColumnsUtils';
import {buildQueryStringFromFilterFormValues, getCurrentSearchQueryJSON, hasValuesIncludeViolationFilter, getValidGroupBy} from '@libs/SearchQueryUtils';
import {getCustomColumnDefault, insertColumnBeforeTotalAmount, isSearchDataLoaded, navigateToSearchWithColumns} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {reportFieldColumnNamesSelector} from '@src/selectors/Policy';
import type {SearchAdvancedFiltersForm} from '@src/types/form';

import React from 'react';

function SearchColumnsPage() {
    const [searchAdvancedFiltersForm] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM);
    const {currentSearchKey, currentSearchQueryJSON} = useSearchQueryContext();
    const {currentSearchResults, shouldUseLiveData} = useSearchResultsContext();
    const {isOffline} = useNetwork();
    const isVendorColumnAvailable = useIsVendorColumnAvailable();
    const [reportFieldColumnNames] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: reportFieldColumnNamesSelector});

    const groupBy = searchAdvancedFiltersForm?.groupBy;
    const queryType = searchAdvancedFiltersForm?.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE;

    // Violations data is only returned when these filters are set, so hide the column otherwise.
    const shouldRequireViolationsColumn = hasValuesIncludeViolationFilter(searchAdvancedFiltersForm?.has);

    // The vendor column only exists for workspaces with the vendor feature, so hide it when none of the user's workspaces has it.
    // A report field's column goes the same way once no workspace has the field.
    const isColumnAvailable = (column: SearchCustomColumnIds) =>
        isColumnAvailableForViolationFilter(column, shouldRequireViolationsColumn) &&
        isColumnAvailableForReportFields(column, reportFieldColumnNames) &&
        (isVendorColumnAvailable || column !== CONST.SEARCH.TABLE_COLUMNS.VENDOR);

    // Without the TravelApproval beta a trip search is an expense search with no trip columns to pick
    const shouldReturnTripRooms = useShouldReturnTripRooms(queryType);
    const canPickTypeColumns = queryType !== CONST.SEARCH.DATA_TYPES.TRIP || shouldReturnTripRooms;
    // Reports can show any report field of the user's workspaces as well, so those are picked here like the fixed columns.
    const reportFieldColumns = queryType === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT ? Object.keys(reportFieldColumnNames ?? {}).filter(isReportFieldColumn) : [];
    const allTypeCustomColumns = canPickTypeColumns ? [...getCustomColumns(queryType).filter(isColumnAvailable), ...reportFieldColumns] : [];
    const allGroupCustomColumns = getCustomColumns(groupBy);
    const defaultGroupCustomColumns = getCustomColumnDefault(groupBy);
    const defaultTypeCustomColumns = canPickTypeColumns ? [...getCustomColumnDefault(queryType)] : [];
    const savedColumns = [...(searchAdvancedFiltersForm?.columns ?? [])].filter(isColumnAvailable);

    const requiredColumns = getRequiredSearchColumns(shouldRequireViolationsColumn);

    if (shouldRequireViolationsColumn) {
        insertColumnBeforeTotalAmount(defaultTypeCustomColumns, CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        if (savedColumns.length > 0) {
            insertColumnBeforeTotalAmount(savedColumns, CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        }
    }

    // With no saved selection the table derives its columns from the data (e.g. Description shows up as soon
    // as one expense has one), so seed the picker from that same set. Seeding from the static default list
    // instead would show those columns as unchecked while the table renders them, and saving would pin the
    // static list rather than what is on screen.
    //
    // The seed comes from the same hook the table uses, reading the query and the snapshot rather than the
    // advanced-filters form. The form is only a mirror of the query and stops being written while category
    // data loads, so it can still describe the previous search while the new snapshot is already rendered.
    //
    // Nothing to seed when the user already has a saved selection, and nothing to seed for a grouped search
    // either: the table renders only GROUP_* columns there, none of which are selectable in this picker.
    // Passing no snapshot keeps ColumnsSettingsList on its own group-defaults fallback instead of handing it
    // an empty type-column selection.
    const shouldSeedFromTable = savedColumns.length === 0 && !getValidGroupBy(currentSearchQueryJSON?.groupBy);
    const tableColumns = useSearchColumnsToShow(currentSearchQueryJSON, shouldSeedFromTable ? currentSearchResults : undefined);
    const selectableColumns = new Set<string>(allTypeCustomColumns);
    const renderedColumns = tableColumns.filter((column): column is SearchCustomColumnIds => selectableColumns.has(column));

    const currentColumns = savedColumns.length > 0 ? savedColumns : renderedColumns;

    // A sort swaps in a new snapshot that has no data until the server responds, while the table keeps showing
    // the previous rows. ColumnsSettingsList only reads its seed on mount, so wait for the snapshot instead of
    // seeding from the static defaults and letting a Save pin them.
    const isSeedPending =
        shouldSeedFromTable &&
        !isOffline &&
        !shouldUseLiveData &&
        !!currentSearchQueryJSON &&
        !currentSearchResults?.data &&
        !isSearchDataLoaded(currentSearchResults, currentSearchQueryJSON);

    const saveColumns = (columnChanges: Partial<SearchAdvancedFiltersForm>) => {
        const updatedAdvancedFilters: Partial<SearchAdvancedFiltersForm> = {
            ...searchAdvancedFiltersForm,
            ...columnChanges,
        };

        const currentQueryJSON = getCurrentSearchQueryJSON();
        const queryString = buildQueryStringFromFilterFormValues(updatedAdvancedFilters, {
            sortBy: currentQueryJSON?.sortBy,
            sortOrder: currentQueryJSON?.sortOrder,
            flatFilters: currentQueryJSON?.flatFilters,
        });

        navigateToSearchWithColumns(queryString, currentSearchKey);
    };

    const applyChanges = (selectedColumnIds: SearchCustomColumnIds[]) => {
        saveColumns({columns: selectedColumnIds});
    };

    // Resetting drops the columns from the query so the table goes back to deriving them from the data. The pins go with them,
    // since the derived columns aren't known here, and a pin left on a column that's no longer shown would come back with it.
    const resetColumns = () => {
        saveColumns({columns: [], leftPinnedColumns: [], rightPinnedColumns: []});
    };

    const pinnedColumns = getPinnedColumns(currentSearchQueryJSON ?? {});
    const hasCustomizedColumns = !!currentSearchQueryJSON?.columns?.length || pinnedColumns.left.length > 0 || pinnedColumns.right.length > 0;

    if (isSeedPending) {
        return <FullScreenLoadingIndicator />;
    }

    return (
        <ColumnsSettingsList
            allColumns={allTypeCustomColumns}
            defaultSelectedColumns={defaultTypeCustomColumns}
            currentColumns={currentColumns}
            requiredColumns={requiredColumns}
            groupBy={groupBy}
            groupColumns={allGroupCustomColumns}
            defaultGroupColumns={defaultGroupCustomColumns}
            onSave={applyChanges}
            onReset={resetColumns}
            shouldShowResetColumns={hasCustomizedColumns}
            type={queryType}
            reportFieldColumnNames={reportFieldColumnNames}
        />
    );
}

export default SearchColumnsPage;
