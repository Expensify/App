import Button from '@components/Button';
import CompactMenuContext from '@components/CompactMenuContext';
import MenuItem from '@components/MenuItem';
import useInsetPopoverMenuItemStyle from '@components/MenuItem/hooks/useInsetPopoverMenuItemStyle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScrollView from '@components/ScrollView';
import useUpdateFilterQuery from '@components/Search/hooks/useUpdateFilterQuery';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useThemeStyles from '@hooks/useThemeStyles';

import {close} from '@libs/actions/Modal';
import clearSelectedText from '@libs/clearSelectedText/clearSelectedText';
import Navigation from '@libs/Navigation/Navigation';
import {getChangedDisplayOptions, getGroupCurrencyValue} from '@libs/SearchDisplayUtils';
import {buildQueryStringWithResetDisplay, getDisplayDefaultQueryJSON, getValidGroupBy} from '@libs/SearchQueryUtils';
import {canEditSearchColumns, getGroupBySections, getHasOptionAvailability, getSearchColumnLabel, getViewOptions} from '@libs/SearchUIUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {Policy, SearchResults} from '@src/types/onyx';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {reportFieldColumnNamesSelector} from '@selectors/Policy';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useState} from 'react';
import {View} from 'react-native';

import CurrencyPopup from './CurrencyPopup';
import GroupByPopup from './GroupByPopup';
import SingleSelectPopup from './SingleSelectPopup';
import SortByPopup from './SortByPopup';
import SortOrderPopup from './SortOrderPopup';
import TextInputPopup from './TextInputPopup';

type DisplayPopupProps = {
    queryJSON: SearchQueryJSON;
    searchResults: OnyxEntry<SearchResults>;
    closeOverlay: () => void;
    onSort: () => void;
};

const hasViolationSearchPolicySelector = (policies: OnyxCollection<Policy>) => getHasOptionAvailability(policies).shouldShowViolations;

function DisplayPopup({queryJSON, searchResults, closeOverlay, onSort}: DisplayPopupProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {isLargeScreenWidth, isSmallScreenWidth} = useResponsiveLayout(); // eslint-disable-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Columns']);
    // The field rows keep their full height, so they stay outside CompactMenuContext and only share the inset hover shape of the compact Edit columns row
    const fieldRowStyle = useInsetPopoverMenuItemStyle();
    const {updateFilterQueryParams} = useUpdateFilterQuery(queryJSON);
    const {currentDefaultSearchQueryJSON} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(queryJSON.type);
    const [searchAdvancedFilters = getEmptyObject<SearchAdvancedFiltersForm>()] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM);
    const [selectedDisplayFilter, setSelectedDisplayFilter] = useState<
        | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT
        | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY
        | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY
        | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW
        | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY
        | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER
        | null
    >(null);
    const [selectedSortBy, setSelectedSortBy] = useState(queryJSON.sortBy);

    const [hasViolationSearchPolicy = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: hasViolationSearchPolicySelector});
    const [reportFieldColumnNames] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: reportFieldColumnNamesSelector});

    // Keep Violation in the list while it's selected, so the current grouping still shows its label
    const groupBySections = getGroupBySections(translate, hasViolationSearchPolicy || queryJSON.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION);
    const groupBy = groupBySections.flatMap((section) => section.options).find((option) => option.value === queryJSON.groupBy) ?? null;
    const viewOptions = getViewOptions(translate);
    const view = viewOptions.find((option) => option.value === queryJSON.view) ?? viewOptions.at(0);
    const shouldShowColumnsButton = isLargeScreenWidth && canEditSearchColumns(queryJSON.type, shouldReturnTripRooms);

    const limitValue = searchAdvancedFilters[CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT];
    const changedDisplayOptions = getChangedDisplayOptions(queryJSON, currentDefaultSearchQueryJSON);

    if (!selectedDisplayFilter) {
        const openSearchColumns = () => {
            Navigation.navigate(ROUTES.SEARCH_COLUMNS);
        };

        const isExpenseType = queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE;
        // Trip rooms have no group-by, so only a trip search without the TravelApproval beta offers it
        const isTripType = queryJSON.type === CONST.SEARCH.DATA_TYPES.TRIP && !shouldReturnTripRooms;
        const sortByValue = queryJSON.sortBy;
        const sortOrderValue = queryJSON.sortOrder;
        const groupByValue = searchAdvancedFilters[CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY];
        const validGroupByValue = getValidGroupBy(groupByValue);
        const groupCurrencyValue = searchAdvancedFilters[CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY];
        const viewValue = searchAdvancedFilters[CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW];
        const canResetDisplay = Object.values(changedDisplayOptions ?? {}).some(Boolean);

        const resetDisplayOptions = () => {
            const queryString = buildQueryStringWithResetDisplay(queryJSON, currentDefaultSearchQueryJSON);
            close(() => {
                Navigation.setParams({q: queryString, rawQuery: undefined});
            });
        };

        return (
            <ScrollView contentContainerStyle={[styles.pv4]}>
                <MenuItemField
                    name={translate('search.display.sortBy')}
                    style={fieldRowStyle}
                    onPress={() => {
                        setSelectedSortBy(queryJSON.sortBy);
                        setSelectedDisplayFilter(CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY);
                    }}
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_SORT_BY}
                    value={`${getSearchColumnLabel(sortByValue, translate, reportFieldColumnNames, queryJSON.type, shouldReturnTripRooms)} ${CONST.DOT_SEPARATOR} ${translate(`search.filters.sortOrder.${sortOrderValue}`)}`}
                />
                {(isExpenseType || isTripType) && (
                    <MenuItemField
                        name={translate('search.display.groupBy')}
                        style={fieldRowStyle}
                        onPress={() => setSelectedDisplayFilter(CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY)}
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_GROUP_BY}
                        value={validGroupByValue ? translate(`search.filters.groupBy.${validGroupByValue}`) : undefined}
                    />
                )}
                {(!!groupBy || !!groupCurrencyValue) && !shouldReturnTripRooms && (
                    <MenuItemField
                        name={translate('common.groupCurrency')}
                        style={fieldRowStyle}
                        onPress={() => setSelectedDisplayFilter(CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY)}
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_GROUP_CURRENCY}
                        value={groupCurrencyValue}
                    />
                )}
                {isExpenseType && !!validGroupByValue && (
                    <MenuItemField
                        name={translate('search.view.label')}
                        style={fieldRowStyle}
                        onPress={() => setSelectedDisplayFilter(CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW)}
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_VIEW}
                        value={viewValue ? translate(`search.view.${viewValue}`) : undefined}
                    />
                )}
                {isExpenseType && (
                    <MenuItemField
                        name={translate('search.display.limitResults')}
                        style={fieldRowStyle}
                        onPress={() => setSelectedDisplayFilter(CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT)}
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_LIMIT}
                        value={limitValue}
                    />
                )}
                {shouldShowColumnsButton && (
                    <CompactMenuContext.Provider value>
                        <MenuItem.Root
                            onPress={callIfAuthenticated(() => {
                                closeOverlay();
                                openSearchColumns();
                            }, session)}
                            accessibilityLabel={translate('search.editColumns')}
                            sentryLabel={CONST.SENTRY_LABEL.SEARCH.COLUMNS_BUTTON}
                        >
                            <MenuItem.Row>
                                <MenuItem.Leading>
                                    {isSmallScreenWidth ? <MenuItem.Icon src={expensifyIcons.Columns} /> : <MenuItem.IconNarrow src={expensifyIcons.Columns} />}
                                </MenuItem.Leading>
                                <MenuItem.Content>
                                    <MenuItem.Title>{translate('search.editColumns')}</MenuItem.Title>
                                </MenuItem.Content>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    </CompactMenuContext.Provider>
                )}
                {canResetDisplay && (
                    <View style={[styles.ph5, styles.mt2]}>
                        <Button
                            size={CONST.BUTTON_SIZE.MEDIUM}
                            onPress={resetDisplayOptions}
                            sentryLabel={CONST.SENTRY_LABEL.SEARCH.RESET_DISPLAY_BUTTON}
                        >
                            <Button.Text>{translate('common.reset')}</Button.Text>
                        </Button>
                    </View>
                )}
            </ScrollView>
        );
    }

    const defaultQueryJSON = getDisplayDefaultQueryJSON(queryJSON, currentDefaultSearchQueryJSON);

    const updateFilterForm = (values: Partial<SearchAdvancedFiltersForm>) => {
        close(() => updateFilterQueryParams(values));
    };

    const goBack = () => {
        if (selectedDisplayFilter === CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER) {
            setSelectedDisplayFilter(CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY);
            return;
        }
        setSelectedDisplayFilter(null);
    };

    switch (selectedDisplayFilter) {
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY:
            return (
                <SortByPopup
                    searchResults={searchResults}
                    queryJSON={queryJSON}
                    groupBy={groupBy}
                    selectedSortBy={selectedSortBy}
                    setSelectedSortBy={setSelectedSortBy}
                    onSort={onSort}
                    onSortOrderPress={() => setSelectedDisplayFilter(CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER)}
                    onBackButtonPress={goBack}
                    closeOverlay={closeOverlay}
                    shouldShowResetButton={!!changedDisplayOptions?.sort}
                />
            );
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER:
            return (
                <SortOrderPopup
                    queryJSON={queryJSON}
                    selectedSortBy={selectedSortBy}
                    onSort={onSort}
                    onBackButtonPress={goBack}
                    closeOverlay={closeOverlay}
                    shouldShowResetButton={!!changedDisplayOptions?.sortOrder}
                />
            );
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY:
            return (
                <GroupByPopup
                    sections={groupBySections}
                    value={groupBy}
                    defaultValue={defaultQueryJSON?.groupBy}
                    shouldShowResetButton={!!changedDisplayOptions?.groupBy}
                    closeOverlay={closeOverlay}
                    onBackButtonPress={goBack}
                    onChange={(newValue) => {
                        if (newValue !== queryJSON.groupBy) {
                            clearSelectedText();
                        }
                        if (!newValue) {
                            updateFilterForm({groupBy: undefined, groupCurrency: undefined});
                        } else {
                            updateFilterForm({groupBy: newValue});
                        }
                    }}
                />
            );
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY:
            return (
                <CurrencyPopup
                    value={searchAdvancedFilters[CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY]}
                    defaultValue={defaultQueryJSON ? getGroupCurrencyValue(defaultQueryJSON) : undefined}
                    shouldShowResetButton={!!changedDisplayOptions?.groupCurrency}
                    onChange={(item) => updateFilterForm({groupCurrency: item?.value})}
                    label={translate('common.groupCurrency')}
                    onBackButtonPress={goBack}
                    closeOverlay={closeOverlay}
                    searchPlaceholder={translate('common.groupCurrency')}
                    allowDeselect
                    applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.GROUP_CURRENCY}
                    resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.GROUP_CURRENCY}
                />
            );
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW:
            return (
                <SingleSelectPopup
                    items={viewOptions}
                    value={view}
                    defaultValue={defaultQueryJSON?.view}
                    shouldShowResetButton={!!changedDisplayOptions?.view}
                    label={translate('search.view.label')}
                    onBackButtonPress={goBack}
                    closeOverlay={closeOverlay}
                    onChange={(item) => updateFilterForm({view: item?.value ?? CONST.SEARCH.VIEW.TABLE})}
                    applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.VIEW}
                    resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.VIEW}
                />
            );
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT:
            return (
                <TextInputPopup
                    placeholder={translate('search.filters.limit')}
                    initialValue={limitValue}
                    defaultValue={defaultQueryJSON?.limit?.toString()}
                    shouldShowResetButton={!!changedDisplayOptions?.limit}
                    label={translate('search.display.limitResults')}
                    onBackButtonPress={goBack}
                    closeOverlay={closeOverlay}
                    onChange={(value) => updateFilterForm({limit: value})}
                    applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.LIMIT}
                    resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.LIMIT}
                />
            );
        default:
            return null;
    }
}

export default DisplayPopup;
