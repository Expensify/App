import HeaderWithBackButton from '@components/HeaderWithBackButton';
import Modal from '@components/Modal';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useDebouncedState from '@hooks/useDebouncedState';
import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCountryOptions} from '@libs/CountryUtils';
import searchOptions from '@libs/searchOptions';
import type {Option} from '@libs/searchOptions';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';

import CONST from '@src/CONST';

import React from 'react';

type CountrySelectorModalProps = {
    isVisible: boolean;

    /** Function to call when the user closes the business type selector modal */
    onClose: () => void;

    label: string;
    currentCountry: string;
    onCountrySelected: (value: Option) => void;

    /** Function to call when the user presses on the modal backdrop */
    onBackdropPress?: () => void;
};

function CountrySelectorModal({isVisible, currentCountry, onCountrySelected, onClose, label, onBackdropPress}: CountrySelectorModalProps) {
    const {translate} = useLocalize();
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');
    const initialSelectedValue = useInitialSelection(currentCountry || undefined, {isVisible});
    const initialSelectedValues = initialSelectedValue ? [initialSelectedValue] : [];

    const countries = getCountryOptions(Object.keys(CONST.ALL_COUNTRIES), currentCountry, translate);
    const orderedCountries = moveInitialSelectionToTop(countries, initialSelectedValues);
    const searchResults = searchOptions(debouncedSearchValue, debouncedSearchValue ? countries : orderedCountries);
    const headerMessage = debouncedSearchValue.trim() && !searchResults.length ? translate('common.noResultsFound') : '';

    const styles = useThemeStyles();

    const textInputOptions = {
        value: searchValue,
        label: translate('common.search'),
        onChangeText: setSearchValue,
        headerMessage,
    };

    return (
        <Modal
            type={CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED}
            isVisible={isVisible}
            onClose={onClose}
            onModalHide={onClose}
            onBackdropPress={onBackdropPress}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <ScreenWrapper
                style={[styles.pb0]}
                includePaddingTop={false}
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldMeasureKeyboardAvoidingViewOnScreen
                testID="CountrySelectorModal"
            >
                <HeaderWithBackButton
                    title={label}
                    shouldShowBackButton
                    onBackButtonPress={onClose}
                />
                <SelectionList
                    data={searchResults}
                    textInputOptions={textInputOptions}
                    searchValueForFocusSync={debouncedSearchValue}
                    onSelectRow={onCountrySelected}
                    ListItem={SingleSelectListItem}
                    initiallyFocusedItemKey={initialSelectedValue}
                    shouldSingleExecuteRowSelect
                    shouldStopPropagation
                    addBottomSafeAreaPadding
                />
            </ScreenWrapper>
        </Modal>
    );
}

export default CountrySelectorModal;
