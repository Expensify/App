import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ListFilterWrapper from '@components/Search/FilterComponents/ListFilterViewWrapper';
import type {SingleSelectItem} from '@components/Search/FilterComponents/SingleSelect';
import useFilterPopupSubmission, {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import useSearchSort from '@components/Search/hooks/useSearchSort';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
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

import {getDisplayDefaultSort} from '@libs/SearchDisplayUtils';
import {getDisplayDefaultQueryJSON, queryHasViolationFilter} from '@libs/SearchQueryUtils';
import {getColumnsToShow, getSortByOptions} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {columnsSelector} from '@src/selectors/AdvancedSearchFiltersForm';
import type {SearchResults} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import BasePopup from './BasePopup';

const DIVIDER_HEIGHT = 25;

type SortByPopupProps = {
    isActive?: boolean;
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
    isActive = true,
}: SortByPopupProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {accountID} = useCurrentUserPersonalDetails();
    const {shouldUseLiveData} = useSearchResultsContext();
    const {sort} = useSearchSort(queryJSON, onSort);
    const {submit, markDraftChanged} = useFilterPopupSubmission(sort, 'sort-by', isActive);
    const {currentDefaultSearchQueryJSON} = useSearchQueryContext();

    const [visibleColumns] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: columnsSelector});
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
    const sortableColumns = getSortByOptions(currentColumns, translate, searchDataType);
    const sortOrder = queryJSON.sortOrder;

    const options = sortableColumns.map((item) => ({
        text: item.text,
        keyForList: item.value,
        isSelected: item.value === selectedSortBy,
    }));

    const onSortChange = (column: SearchSortBy, newSortOrder: SortOrder) => {
        completeFilterUpdate(submit({sortBy: column, sortOrder: newSortOrder}), closeOverlay);
    };

    const updateSelectedItem = (item: ListItem) => {
        markDraftChanged();
        setSelectedSortBy(item.keyForList as SearchSortBy);
    };

    const applyChanges = () => {
        onSortChange(selectedSortBy, sortOrder);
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
    };

    return (
        <BasePopup
            label={translate('search.display.sortBy')}
            onReset={shouldShowResetButton ? resetChanges : undefined}
            onApply={applyChanges}
            onBackButtonPress={() => {
                markDraftChanged();
                onBackButtonPress();
            }}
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
                    onPress={() => {
                        markDraftChanged();
                        onSortOrderPress();
                    }}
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
