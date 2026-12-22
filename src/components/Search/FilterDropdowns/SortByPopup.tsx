import useInsetPopoverMenuItemStyle from '@components/MenuItem/hooks/useInsetPopoverMenuItemStyle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ListFilterWrapper from '@components/Search/FilterComponents/ListFilterViewWrapper';
import type {SingleSelectItem} from '@components/Search/FilterComponents/SingleSelect';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import type {SearchGroupBy, SearchQueryJSON, SearchSortBy, SortOrder} from '@components/Search/types';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsVendorColumnAvailable from '@hooks/useIsVendorColumnAvailable';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useThemeStyles from '@hooks/useThemeStyles';

import {close} from '@libs/actions/Modal';
import Navigation from '@libs/Navigation/Navigation';
import {getDisplayDefaultSort} from '@libs/SearchDisplayUtils';
import {buildSearchQueryString, getDisplayDefaultQueryJSON, queryHasViolationFilter} from '@libs/SearchQueryUtils';
import {getColumnsToShow, getSortByOptions} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {columnsSelector} from '@src/selectors/AdvancedSearchFiltersForm';
import {reportFieldColumnNamesSelector} from '@src/selectors/Policy';
import type {SearchResults} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import BasePopup from './BasePopup';

const DIVIDER_HEIGHT = 25;

type SortByPopupProps = {
    searchResults: OnyxEntry<SearchResults>;
    queryJSON: SearchQueryJSON;
    selectedSortBy: SearchSortBy;
    setSelectedSortBy: (sortBy: SearchSortBy) => void;
    groupBy: SingleSelectItem<SearchGroupBy> | null;
    onSort: () => void;
    onSortOrderPress: () => void;
    onBackButtonPress: () => void;
    closeOverlay: () => void;
    shouldShowResetButton: boolean;
};

function SortByPopup({
    searchResults,
    queryJSON,
    selectedSortBy,
    setSelectedSortBy,
    groupBy,
    shouldShowResetButton,
    onSort,
    onSortOrderPress,
    onBackButtonPress,
    closeOverlay,
}: SortByPopupProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {accountID} = useCurrentUserPersonalDetails();
    const {shouldUseLiveData} = useSearchResultsContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentDefaultSearchQueryJSON} = useSearchQueryContext();
    const sortOrderRowStyle = useInsetPopoverMenuItemStyle();

    const [visibleColumns] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: columnsSelector});
    const [reportFieldColumnNames] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: reportFieldColumnNamesSelector});
    const isVendorColumnAvailable = useIsVendorColumnAvailable();

    const searchDataType = shouldUseLiveData ? CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT : searchResults?.search?.type;
    const shouldReturnTripRooms = useShouldReturnTripRooms(searchDataType);
    const currentColumns = !searchResults?.data
        ? []
        : getColumnsToShow({
              currentAccountID: accountID,
              data: searchResults.data,
              visibleColumns,
              type: searchDataType,
              groupBy: groupBy?.value,
              sortBy: queryJSON.sortBy,
              shouldShowViolationsColumn: queryHasViolationFilter(queryJSON),
              isVendorColumnAvailable,
              shouldReturnTripRooms,
          });
    const sortableColumns = getSortByOptions(currentColumns, translate, searchDataType, reportFieldColumnNames);
    const sortOrder = queryJSON.sortOrder;

    const options = sortableColumns.map((item) => ({
        text: item.text,
        keyForList: item.value,
        isSelected: item.value === selectedSortBy,
    }));

    const onSortChange = (column: SearchSortBy, newSortOrder: SortOrder) => {
        clearSelectedTransactions();
        const newQuery = buildSearchQueryString({...queryJSON, sortBy: column, sortOrder: newSortOrder});
        onSort();
        // We want to explicitly clear stale rawQuery since it's only used for manually typed-in queries.
        close(() => {
            Navigation.setParams({q: newQuery, rawQuery: undefined});
        });
    };

    const updateSelectedItem = (item: ListItem) => {
        setSelectedSortBy(item.keyForList as SearchSortBy);
    };

    const applyChanges = () => {
        onSortChange(selectedSortBy, sortOrder);
        closeOverlay();
    };

    const resetChanges = () => {
        const defaultQueryJSON = getDisplayDefaultQueryJSON(queryJSON, currentDefaultSearchQueryJSON);
        const defaultSort = defaultQueryJSON ? getDisplayDefaultSort(queryJSON, defaultQueryJSON) : undefined;
        const defaultSortBy = defaultSort?.sortBy ?? sortableColumns.at(0)?.value;
        if (!defaultSortBy) {
            return;
        }
        const defaultSortOrder = defaultSort?.sortOrder ?? sortOrder;
        onSortChange(defaultSortBy, defaultSortOrder);
        closeOverlay();
    };

    return (
        <BasePopup
            label={translate('search.display.sortBy')}
            onReset={shouldShowResetButton ? resetChanges : undefined}
            onApply={applyChanges}
            onBackButtonPress={onBackButtonPress}
            resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.SORT_BY}
            applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.SORT_BY}
        >
            <ListFilterWrapper
                itemCount={sortableColumns.length}
                hasHeader
                extraHeight={variables.optionRowHeight + DIVIDER_HEIGHT}
            >
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.SORT_ORDER_FIELD}
                    name={translate('search.display.sortOrder')}
                    onPress={onSortOrderPress}
                    style={sortOrderRowStyle}
                    value={sortOrder ? translate(`search.filters.sortOrder.${sortOrder}`) : undefined}
                />
                <View style={styles.dividerLine} />
                <SelectionList
                    data={options}
                    shouldSingleExecuteRowSelect
                    ListItem={SingleSelectListItem}
                    onSelectRow={updateSelectedItem}
                    style={{contentContainerStyle: [styles.pb0]}}
                />
            </ListFilterWrapper>
        </BasePopup>
    );
}

export default SortByPopup;
