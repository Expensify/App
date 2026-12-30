import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import useFilterBankAccountValue from '@components/Search/hooks/useFilterBankAccountValue';
import useFilterCardValue from '@components/Search/hooks/useFilterCardValue';
import useFilterFeedValue from '@components/Search/hooks/useFilterFeedValue';
import useFilterReportValue from '@components/Search/hooks/useFilterReportValue';
import useFilterTaxRateValue from '@components/Search/hooks/useFilterTaxRateValue';
import useFilterUserValue from '@components/Search/hooks/useFilterUserValue';
import useFilterWorkspaceValue from '@components/Search/hooks/useFilterWorkspaceValue';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useActiveSavedSearch from '@hooks/useActiveSavedSearch';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useThemeStyles from '@hooks/useThemeStyles';

import {saveSearch, saveSearchFilters} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import type {ReportFieldColumnNames} from '@libs/SearchColumnsUtils';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {getSearchQueryError, getValidGroupBy} from '@libs/SearchQueryUtils';
import {
    getCustomColumnDefault,
    getFiltersFormWithTripRoomStatuses,
    getFooterCountItems,
    getFooterTotalItems,
    getSearchColumnLabel,
    mapFiltersFormToLabelValueList,
} from '@libs/SearchUIUtils';
import type {SearchFilter} from '@libs/SearchUIUtils';
import StringUtils from '@libs/StringUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {reportFieldColumnNamesSelector} from '@src/selectors/Policy';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/SearchSaveForm';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';
import {View} from 'react-native';

type FilterValueProps = {
    value: SearchFilter['value'];
};

type ArrayFilterValueProps = {
    value: Extract<SearchFilter['value'], string[]>;
};

type FilterValueWithKeyProps = FilterValueProps & {
    filterKey: SearchFilter['key'];
};

function FilterUserValue({value}: FilterValueProps) {
    return useFilterUserValue(value);
}

function FilterWorkspaceValue({value}: FilterValueProps) {
    return useFilterWorkspaceValue(value);
}

function FilterFeedValue({value}: ArrayFilterValueProps) {
    return useFilterFeedValue(value);
}

function FilterCardValue({value}: FilterValueProps) {
    return useFilterCardValue(Array.isArray(value) ? value : value.split(', '));
}

function FilterTaxRateValue({value}: ArrayFilterValueProps) {
    return useFilterTaxRateValue(value);
}

function FilterReportValue({value}: FilterValueProps) {
    return useFilterReportValue(value);
}

function FilterBankAccountValue({value}: FilterValueProps) {
    return useFilterBankAccountValue(value);
}

function FilterValue({filterKey, value}: FilterValueWithKeyProps) {
    if (
        filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM ||
        filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER ||
        filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TO ||
        filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE ||
        filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE ||
        filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY
    ) {
        return <FilterUserValue value={value} />;
    }

    if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID) {
        return <FilterWorkspaceValue value={value} />;
    }

    if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED && Array.isArray(value)) {
        return <FilterFeedValue value={value} />;
    }

    if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID) {
        return <FilterCardValue value={value} />;
    }

    if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE && Array.isArray(value)) {
        return <FilterTaxRateValue value={value} />;
    }

    if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.IN) {
        return <FilterReportValue value={value} />;
    }

    if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT) {
        return <FilterBankAccountValue value={value} />;
    }

    return value;
}

function getAppliedDisplays(
    searchAdvancedFiltersForm: Partial<SearchAdvancedFiltersForm>,
    queryJSON: SearchQueryJSON | undefined,
    translate: LocalizedTranslate,
    shouldReturnTripRooms: boolean,
    reportFieldColumnNames: ReportFieldColumnNames | undefined,
) {
    const appliedDisplays = [];
    const groupBy = getValidGroupBy(searchAdvancedFiltersForm.groupBy);
    if (groupBy) {
        appliedDisplays.push({label: translate('search.display.groupBy'), value: translate(`search.filters.groupBy.${groupBy}`)});
    }

    if (searchAdvancedFiltersForm.groupCurrency) {
        appliedDisplays.push({label: translate('common.groupCurrency'), value: searchAdvancedFiltersForm.groupCurrency});
    }

    if (searchAdvancedFiltersForm.limit) {
        appliedDisplays.push({label: translate('search.filters.limit'), value: searchAdvancedFiltersForm.limit});
    }

    if (searchAdvancedFiltersForm.view) {
        appliedDisplays.push({label: translate('search.view.label'), value: translate(`search.view.${searchAdvancedFiltersForm.view}`)});
    }

    // The Spend footer's choices summarize the results rather than narrow them, so they sit with the display settings.
    // The query leaves defaults out, so only a choice the user made shows here.
    if (searchAdvancedFiltersForm.footerCount) {
        const footerCount = searchAdvancedFiltersForm.footerCount;
        appliedDisplays.push({label: translate('common.count'), value: getFooterCountItems(translate).find((item) => item.value === footerCount)?.text ?? footerCount});
    }

    if (searchAdvancedFiltersForm.footerTotal) {
        const footerTotal = searchAdvancedFiltersForm.footerTotal;
        appliedDisplays.push({label: translate('common.total'), value: getFooterTotalItems(translate).find((item) => item.value === footerTotal)?.text ?? footerTotal});
    }

    if (searchAdvancedFiltersForm.footerCurrency) {
        appliedDisplays.push({label: translate('common.currency'), value: searchAdvancedFiltersForm.footerCurrency});
    }

    if (queryJSON?.sortBy) {
        appliedDisplays.push({
            label: translate('search.display.sortBy'),
            value: getSearchColumnLabel(queryJSON.sortBy, translate, reportFieldColumnNames, queryJSON.type, shouldReturnTripRooms),
        });
    }

    if (queryJSON?.sortOrder) {
        appliedDisplays.push({label: translate('search.display.sortOrder'), value: translate(`search.filters.sortOrder.${queryJSON.sortOrder}`)});
    }

    if (searchAdvancedFiltersForm.columns?.length) {
        const queryType = searchAdvancedFiltersForm?.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE;
        const defaultCustomColumns = [...getCustomColumnDefault(groupBy), ...getCustomColumnDefault(queryType)];
        const columns = searchAdvancedFiltersForm.columns;

        const isDefaultState = columns.length === defaultCustomColumns.length && columns.every((col, index) => col === defaultCustomColumns.at(index));
        if (!isDefaultState) {
            appliedDisplays.push({label: translate('search.columns'), value: columns.map((column) => getSearchColumnLabel(column, translate, reportFieldColumnNames, queryType)).join(', ')});
        }
    }

    return appliedDisplays;
}

function SearchSavePage() {
    const styles = useThemeStyles();
    const {translate, localeCompare, dateFnsLocale} = useLocalize();
    const {convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const [searchAdvancedFiltersForm = getEmptyObject<Partial<SearchAdvancedFiltersForm>>()] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM);
    const [reportFieldColumnNames] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: reportFieldColumnNamesSelector});

    const {currentDefaultSearchQueryFilterKeys, currentSearchQueryJSON, currentSearchKey} = useSearchQueryContext();
    const activeSavedSearch = useActiveSavedSearch();
    const {currentSearchResults} = useSearchResultsContext();
    const {isBetaEnabled} = usePermissions();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const isBillPayBetaEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);
    const queryError = currentSearchQueryJSON ? getSearchQueryError(currentSearchQueryJSON, currentSearchResults?.search, shouldReturnTripRooms, isBillPayBetaEnabled) : undefined;
    const canSave = !!currentSearchQueryJSON && !queryError;

    const onSaveSearch = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.SEARCH_SAVE_FORM>) => {
        if (!currentSearchQueryJSON) {
            Navigation.goBack();
            return;
        }

        if (!canSave) {
            return;
        }

        const id = rand64();
        saveSearch({id, queryJSON: currentSearchQueryJSON, newName: values[INPUT_IDS.NAME].trim()});
        // When the new search branches off an edited saved search, the edits now belong to the new one, so the
        // original goes back to its own query. Otherwise reopening it would restore the edits as its last query.
        if (currentSearchKey && activeSavedSearch?.query) {
            saveSearchFilters(currentSearchKey, activeSavedSearch.query);
        }
        // The query doesn't change, only the search key it now belongs to, so the param is set on the search
        // screen once this RHP is gone and it's the focused route again.
        Navigation.dismissModal({afterTransition: () => Navigation.setParams({searchKey: savedSearchIDToSearchKey(id)})});
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.SEARCH_SAVE_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.SEARCH_SAVE_FORM> =>
        getFieldRequiredErrors(values, [INPUT_IDS.NAME], translate);

    const appliedFilters = mapFiltersFormToLabelValueList(
        shouldReturnTripRooms ? getFiltersFormWithTripRoomStatuses(searchAdvancedFiltersForm) : searchAdvancedFiltersForm,
        currentDefaultSearchQueryFilterKeys,
        undefined,
        translate,
        dateFnsLocale,
        localeCompare,
        convertToDisplayStringWithoutCurrency,
    );
    const appliedDisplays = getAppliedDisplays(searchAdvancedFiltersForm, currentSearchQueryJSON, translate, shouldReturnTripRooms, reportFieldColumnNames);

    const {inputCallbackRef} = useAutoFocusInput(true);

    return (
        <ScreenWrapper
            testID="SearchSavePage"
            includeSafeAreaPaddingBottom
        >
            <HeaderWithBackButtonAndTitle title={translate('search.saveView')} />
            <FormProvider
                formID={ONYXKEYS.FORMS.SEARCH_SAVE_FORM}
                submitButtonText={translate('search.saveView')}
                onSubmit={(values) => onSaveSearch({...values, [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME])})}
                validate={(values) => validate({...values, [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME])})}
                style={[styles.mh5, styles.flex1]}
                enabledWhenOffline
                shouldHideFixErrorsAlert
                isSubmitDisabled={!canSave}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.SAVE_VIEW_BUTTON}
            >
                <InputWrapper
                    InputComponent={TextInput}
                    inputID={INPUT_IDS.NAME}
                    ref={inputCallbackRef}
                    placeholder={translate('common.name')}
                    accessibilityLabel={translate('common.name')}
                    role={CONST.ROLE.PRESENTATION}
                    // The applied filters and display settings are listed under the name, so the name keeps the default growth limit instead of filling the panel.
                    autoGrowSingleLine
                    // Without a label the growing input has no top padding, so its first line would touch the border.
                    textInputContainerStyles={[styles.textInputMultilineContainer]}
                />
                {!!queryError && (
                    <Text
                        role={CONST.ROLE.ALERT}
                        accessibilityLiveRegion="polite"
                        style={[styles.formError, styles.mt2]}
                    >
                        {translate(queryError)}
                    </Text>
                )}
                <Text style={[styles.textLabelSupporting, styles.mb2, styles.mt5]}>{translate('search.appliedFilters')}:</Text>
                {appliedFilters.length > 0 ? (
                    appliedFilters.map((filter) => (
                        <View
                            style={[styles.flexRow]}
                            key={filter.id}
                        >
                            <Text style={[styles.label, styles.ph2]}>{CONST.DOT_SEPARATOR}</Text>
                            <Text style={[styles.label]}>
                                <Text style={[styles.labelStrong]}>{filter.label}: </Text>
                                <FilterValue
                                    filterKey={filter.key}
                                    value={filter.value}
                                />
                            </Text>
                        </View>
                    ))
                ) : (
                    <Text>{translate('common.none')}</Text>
                )}

                <Text style={[styles.textLabelSupporting, styles.mb2, styles.mt5]}>{translate('search.display.label')}:</Text>
                {appliedDisplays.length > 0 ? (
                    appliedDisplays.map((filter) => (
                        <View
                            style={[styles.flexRow]}
                            key={filter.label}
                        >
                            <Text style={[styles.label, styles.ph2]}>{CONST.DOT_SEPARATOR}</Text>
                            <Text style={[styles.label]}>
                                <Text style={[styles.labelStrong]}>{filter.label}: </Text>
                                {filter.value}
                            </Text>
                        </View>
                    ))
                ) : (
                    <Text>{translate('common.none')}</Text>
                )}
            </FormProvider>
        </ScreenWrapper>
    );
}

export default SearchSavePage;
