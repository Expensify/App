import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import CollapsibleHeaderOnKeyboardGroupMember from '@components/CollapsibleHeaderOnKeyboard/GroupMember';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useDebouncedState from '@hooks/useDebouncedState';
import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useThemeStyles from '@hooks/useThemeStyles';

import searchOptions from '@libs/searchOptions';
import type {Option} from '@libs/searchOptions';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';
import StringUtils from '@libs/StringUtils';

import Text from '@src/components/Text';
import type {TranslationPaths} from '@src/languages/types';

import React from 'react';
import {View} from 'react-native';

type CountrySelectionListProps = {
    selectedCountry: string;

    /** List of available countries in country code format */
    countries: string[];

    /** Function to call on step confirmation */
    onCountrySelected: (country: string) => void;

    /** Function to call when the user confirms their selection */
    onConfirm: () => void;

    /** Whether the user is editing an existing account */
    isEditing?: boolean;

    /** Whether to show a loading spinner on the confirm button */
    isLoading?: boolean;

    /** Defaults to true; also prevents confirming a selection offline. */
    shouldBlockWhenOffline?: boolean;

    footerContent?: React.ReactNode;
};

function CountrySelectionList({isEditing, selectedCountry, countries, onCountrySelected, onConfirm, isLoading, shouldBlockWhenOffline = true, footerContent}: CountrySelectionListProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');
    const initialSelectedValue = useInitialSelection(selectedCountry ?? undefined, {resetOnFocus: true});
    const initialSelectedValues = initialSelectedValue ? [initialSelectedValue] : [];

    const shouldFooterBeInsideList = useShouldFooterBeInsideList();

    const onSelectionChange = (country: Option) => {
        onCountrySelected(country.value);
    };

    const countriesList = countries.map((countryISO) => {
        const countryName = translate(`allCountries.${countryISO}` as TranslationPaths);
        return {
            value: countryISO,
            keyForList: countryISO,
            text: countryName,
            isSelected: selectedCountry === countryISO,
            searchValue: StringUtils.sanitizeString(`${countryISO}${countryName}`),
        };
    });

    const orderedCountries = moveInitialSelectionToTop(countriesList, initialSelectedValues);
    const searchResults = searchOptions(debouncedSearchValue, debouncedSearchValue ? countriesList : orderedCountries);

    const textInputOptions = {
        label: translate('common.search'),
        value: searchValue,
        onChangeText: setSearchValue,
        headerMessage: debouncedSearchValue.trim() && !searchResults.length ? translate('common.noResultsFound') : '',
    };

    const confirmButtonOptions = {
        showButton: true,
        text: isEditing ? translate('common.confirm') : translate('common.next'),
        // Nothing selected would submit an account with no country, so the step cannot be confirmed yet.
        isDisabled: !selectedCountry || (shouldBlockWhenOffline && isOffline),
        isLoading,
        onConfirm,
    };

    const content = (
        <>
            <CollapsibleHeaderOnKeyboardGroupMember>
                <View style={styles.ph5}>
                    <Text style={[styles.textHeadlineLineHeightXXL, styles.mb6]}>{translate('addPersonalBankAccount.countrySelectionStepHeader')}</Text>
                </View>
            </CollapsibleHeaderOnKeyboardGroupMember>
            <SelectionList
                // Remount the list when the focus-refreshed initial selection changes so FlashList resets its preserved viewport.
                key={initialSelectedValue ?? ''}
                data={searchResults}
                ListItem={SingleSelectListItem}
                onSelectRow={onSelectionChange}
                textInputOptions={textInputOptions}
                searchValueForFocusSync={debouncedSearchValue}
                confirmButtonOptions={confirmButtonOptions}
                initiallyFocusedItemKey={initialSelectedValue}
                footerContent={footerContent}
                disableMaintainingScrollPosition
                shouldUpdateFocusedIndex
                shouldSingleExecuteRowSelect
                shouldScrollToFocusedIndexOnMount={false}
                shouldFooterBeInsideList={shouldFooterBeInsideList}
                shouldStopPropagation
            />
        </>
    );

    return shouldBlockWhenOffline ? <FullPageOfflineBlockingView>{content}</FullPageOfflineBlockingView> : content;
}

CountrySelectionList.displayName = 'CountrySelectionList';

export default CountrySelectionList;
