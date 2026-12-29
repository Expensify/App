import {ListFilterHeightContextProvider} from '@components/Search/FilterComponents/ListFilterHeightContext';
import AmountPopup from '@components/Search/FilterDropdowns/AmountPopup';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import ListPopup from '@components/Search/FilterDropdowns/ListPopup';
import MerchantFilterPopup from '@components/Search/FilterDropdowns/MerchantFilterPopup';
import ReportFieldPopup from '@components/Search/FilterDropdowns/ReportFieldPopup';
import TextFilterPopup from '@components/Search/FilterDropdowns/TextFilterPopup';
import SearchFilterDraftContext from '@components/Search/hooks/SearchFilterDraftContext';
import useFilterPopupSubmission from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import useUpdateFilterQuery from '@components/Search/hooks/useUpdateFilterQuery';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useFilterFormValues from '@hooks/useFilterFormValues';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {shouldShowInitialCategoryFilterLoading} from '@hooks/useSearchFilterSync';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import {close} from '@libs/actions/Modal';
import Navigation from '@libs/Navigation/Navigation';
import {getAmountFilterFormValues, getAmountFilterValues} from '@libs/SearchAmountFilterUtils';
import {isSearchQuerySavable} from '@libs/SearchDisplayUtils';
import {searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import {removeNegation} from '@libs/SearchQueryUtils';
import {
    FILTER_VIEW_MAP,
    getFiltersFormWithTripRoomStatuses,
    getFilterViewLabelKey,
    isAmountFilterKey,
    isDateFilterKey,
    isReportFieldKey,
    isTextFilterKey,
    mapFiltersFormToLabelValueList,
    SKIPPED_SEARCH_FILTERS,
} from '@libs/SearchUIUtils';
import type {SearchFilter} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode} from 'react';

import React from 'react';

import DatePickerFilterPopup from './DatePickerFilterPopup';
import useSearchFiltersReset from './useSearchFiltersReset';

type FilterItem = WithRequiredSentryLabel & {
    PopoverComponent: (props: PopoverComponentProps) => ReactNode;
    onClosePress: (() => void) | undefined;
    onLandscapePress?: () => void;
};

type UseSearchFiltersBarResult = {
    filters: Array<SearchFilter & FilterItem>;
    hasErrors: boolean;
    shouldShowFiltersBarLoading: boolean;
    canReset: boolean;
    canSave: boolean;
    resetFilters: () => Promise<void> | void;
};

type FilterPopupProps = {
    isExpanded: boolean;
    baseFilterKey: SearchFilter['key'];
    isDefault: boolean;
    searchAdvancedFiltersForm: Partial<SearchAdvancedFiltersForm>;
    closeOverlay: () => void;
    setPopoverWidth: PopoverComponentProps['setPopoverWidth'];
    updateFilterForm: FilterUpdate<Partial<SearchAdvancedFiltersForm>>;
};

function FilterPopup(props: FilterPopupProps) {
    const {submit, markDraftChanged, canComplete} = useFilterPopupSubmission(props.updateFilterForm, props.baseFilterKey, props.isExpanded);
    return (
        <SearchFilterDraftContext value={markDraftChanged}>
            <FilterPopupContent
                {...props}
                key={String(props.isExpanded)}
                updateFilterForm={submit}
                closeOverlay={() =>
                    close(() => {
                        if (!canComplete()) {
                            return;
                        }
                        props.closeOverlay();
                    })
                }
            />
        </SearchFilterDraftContext>
    );
}

function FilterPopupContent({baseFilterKey, isDefault, searchAdvancedFiltersForm, closeOverlay, setPopoverWidth, updateFilterForm}: Omit<FilterPopupProps, 'isExpanded'>) {
    const {translate} = useLocalize();
    const label = translate(getFilterViewLabelKey(baseFilterKey, searchAdvancedFiltersForm.type));

    const closeModalAndUpdateFilterForm = updateFilterForm;

    if (isAmountFilterKey(baseFilterKey)) {
        const value = getAmountFilterValues(baseFilterKey, searchAdvancedFiltersForm);
        return (
            <AmountPopup
                baseFilterKey={baseFilterKey}
                value={value}
                closeOverlay={closeOverlay}
                label={label}
                updateFilterForm={closeModalAndUpdateFilterForm}
            />
        );
    }

    if (isDateFilterKey(baseFilterKey)) {
        const value = {
            [CONST.SEARCH.DATE_MODIFIERS.ON]: searchAdvancedFiltersForm[`${baseFilterKey}${CONST.SEARCH.DATE_MODIFIERS.ON}`],
            [CONST.SEARCH.DATE_MODIFIERS.AFTER]: searchAdvancedFiltersForm[`${baseFilterKey}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`],
            [CONST.SEARCH.DATE_MODIFIERS.BEFORE]: searchAdvancedFiltersForm[`${baseFilterKey}${CONST.SEARCH.DATE_MODIFIERS.BEFORE}`],
            [CONST.SEARCH.DATE_MODIFIERS.RANGE]: searchAdvancedFiltersForm[`${baseFilterKey}${CONST.SEARCH.DATE_MODIFIERS.RANGE}`],
        };
        return (
            <DatePickerFilterPopup
                closeOverlay={closeOverlay}
                setPopoverWidth={setPopoverWidth}
                baseFilterKey={baseFilterKey}
                value={value}
                label={label}
                hasFeed={!!searchAdvancedFiltersForm.feed}
                updateFilterForm={closeModalAndUpdateFilterForm}
            />
        );
    }

    if (baseFilterKey === CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX) {
        return (
            <ReportFieldPopup
                values={searchAdvancedFiltersForm}
                closeOverlay={closeOverlay}
                updateFilterForm={closeModalAndUpdateFilterForm}
            />
        );
    }

    if (baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT) {
        return (
            <MerchantFilterPopup
                baseFilterKey={baseFilterKey}
                values={searchAdvancedFiltersForm}
                closeOverlay={closeOverlay}
                label={label}
                updateFilterForm={closeModalAndUpdateFilterForm}
            />
        );
    }

    if (isTextFilterKey(baseFilterKey)) {
        return (
            <TextFilterPopup
                key={baseFilterKey}
                baseFilterKey={baseFilterKey}
                values={searchAdvancedFiltersForm}
                label={label}
                closeOverlay={closeOverlay}
                updateFilterForm={closeModalAndUpdateFilterForm}
            />
        );
    }

    return (
        <ListPopup
            baseFilterKey={baseFilterKey}
            isDefault={isDefault}
            values={searchAdvancedFiltersForm}
            label={label}
            closeOverlay={closeOverlay}
            updateFilterForm={closeModalAndUpdateFilterForm}
        />
    );
}

function useSearchFiltersBar(queryJSON: SearchQueryJSON): UseSearchFiltersBarResult {
    const searchAdvancedFiltersForm = useFilterFormValues(queryJSON);
    const [areCategoriesLoaded] = useOnyx(ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED);
    const [isLoadingCategories] = useOnyx(ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA);
    const {translate, localeCompare, dateFnsLocale} = useLocalize();
    const {isOffline} = useNetwork();
    const {convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const {shouldShowFiltersBarLoading, currentSearchResults} = useSearchResultsContext();
    const {currentSearchQueryJSON, currentSearchKey, currentDefaultSearchQueryJSON, currentDefaultSearchQueryFilterKeys} = useSearchQueryContext();
    const {updateFilterQueryParams} = useUpdateFilterQuery(queryJSON);
    const isSavedSearch = !!searchKeyToSavedSearchID(currentSearchKey);
    const shouldReturnTripRooms = useShouldReturnTripRooms(queryJSON.type);
    const filters = mapFiltersFormToLabelValueList(
        shouldReturnTripRooms ? getFiltersFormWithTripRoomStatuses(searchAdvancedFiltersForm) : searchAdvancedFiltersForm,
        currentDefaultSearchQueryFilterKeys,
        SKIPPED_SEARCH_FILTERS,
        translate,
        dateFnsLocale,
        localeCompare,
        convertToDisplayStringWithoutCurrency,
        (filterKey, isDefault): FilterItem => ({
            PopoverComponent: ({closeOverlay, setPopoverWidth, isExpanded}) => (
                <ListFilterHeightContextProvider>
                    <FilterPopup
                        isExpanded={isExpanded}
                        baseFilterKey={removeNegation(filterKey)}
                        isDefault={isDefault && !isSavedSearch}
                        searchAdvancedFiltersForm={searchAdvancedFiltersForm}
                        closeOverlay={closeOverlay}
                        setPopoverWidth={setPopoverWidth}
                        updateFilterForm={updateFilterQueryParams}
                    />
                </ListFilterHeightContextProvider>
            ),
            sentryLabel: FILTER_VIEW_MAP[removeNegation(filterKey)].filterSentryLabel,
            onLandscapePress: () => Navigation.navigate(ROUTES.SEARCH_ADVANCED_FILTERS_CONTENT.getRoute(removeNegation(filterKey), true)),
            onClosePress:
                isDefault && !isSavedSearch
                    ? undefined
                    : () => {
                          if (isAmountFilterKey(filterKey)) {
                              updateFilterQueryParams(getAmountFilterFormValues(filterKey));
                              return;
                          }

                          if (isDateFilterKey(filterKey)) {
                              const onKey = `${filterKey}${CONST.SEARCH.DATE_MODIFIERS.ON}`;
                              const beforeKey = `${filterKey}${CONST.SEARCH.DATE_MODIFIERS.BEFORE}`;
                              const afterKey = `${filterKey}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`;
                              const rangeKey = `${filterKey}${CONST.SEARCH.DATE_MODIFIERS.RANGE}`;
                              updateFilterQueryParams({[onKey]: undefined, [beforeKey]: undefined, [afterKey]: undefined, [rangeKey]: undefined});
                              return;
                          }

                          if (filterKey === CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX) {
                              const formValues = Object.keys(searchAdvancedFiltersForm).reduce((acc, curr) => {
                                  if (isReportFieldKey(curr)) {
                                      acc[curr] = undefined;
                                  }
                                  return acc;
                              }, {} as Partial<SearchAdvancedFiltersForm>);
                              updateFilterQueryParams(formValues);
                              return;
                          }

                          updateFilterQueryParams({[filterKey]: undefined});
                      },
        }),
    );

    const {canReset, resetFilters} = useSearchFiltersReset();
    const isCategoryFilterLoading = shouldShowInitialCategoryFilterLoading(queryJSON, areCategoriesLoaded, isLoadingCategories, isOffline);

    return {
        filters,
        hasErrors: Object.keys(currentSearchResults?.errors ?? {}).length > 0 && !isOffline,
        shouldShowFiltersBarLoading: shouldShowFiltersBarLoading || isCategoryFilterLoading,
        canReset,
        canSave: isSearchQuerySavable(currentSearchQueryJSON, currentDefaultSearchQueryJSON, currentSearchResults?.search, shouldReturnTripRooms),
        resetFilters,
    };
}

export default useSearchFiltersBar;
export type {FilterItem, UseSearchFiltersBarResult};
