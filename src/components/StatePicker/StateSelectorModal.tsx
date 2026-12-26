import HeaderWithBackButton from '@components/HeaderWithBackButton';
import Modal from '@components/Modal';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useDebouncedState from '@hooks/useDebouncedState';
import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import searchOptions from '@libs/searchOptions';
import type {Option} from '@libs/searchOptions';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

type StateSelectorModalProps = {
    isVisible: boolean;

    /** Function to call when the user closes the business type selector modal */
    onClose: () => void;

    label: string;
    currentState: string;
    onStateSelected: (value: Option) => void;

    /** Function to call when the user presses on the modal backdrop */
    onBackdropPress?: () => void;
};

function StateSelectorModal({isVisible, currentState, onStateSelected, onClose, label, onBackdropPress}: StateSelectorModalProps) {
    const {translate} = useLocalize();
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');
    const styles = useThemeStyles();
    const initialSelectedValue = useInitialSelection(currentState || undefined, {isVisible});
    const initialSelectedValues = initialSelectedValue ? [initialSelectedValue] : [];

    const countryStates = Object.values(COMMON_CONST.STATES).map(({stateISO: stateKey}) => {
        const stateName = translate(`allStates.${stateKey}.stateName`);
        const stateISO = translate(`allStates.${stateKey}.stateISO`);
        return {
            value: stateISO,
            keyForList: stateISO,
            text: stateName,
            isSelected: currentState === stateISO,
            searchValue: StringUtils.sanitizeString(`${stateISO}${stateName}`),
        };
    });

    const orderedCountryStates = moveInitialSelectionToTop(countryStates, initialSelectedValues);
    const searchResults = searchOptions(debouncedSearchValue, debouncedSearchValue ? countryStates : orderedCountryStates);

    const textInputOptions = {
        headerMessage: debouncedSearchValue.trim() && !searchResults.length ? translate('common.noResultsFound') : '',
        value: searchValue,
        label: translate('common.search'),
        onChangeText: setSearchValue,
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
                testID="StateSelectorModal"
            >
                <HeaderWithBackButton
                    title={label}
                    shouldShowBackButton
                    onBackButtonPress={onClose}
                />
                <SelectionList
                    data={searchResults}
                    ListItem={SingleSelectListItem}
                    onSelectRow={onStateSelected}
                    textInputOptions={textInputOptions}
                    searchValueForFocusSync={debouncedSearchValue}
                    initiallyFocusedItemKey={initialSelectedValue}
                    disableMaintainingScrollPosition
                    shouldSingleExecuteRowSelect
                    shouldStopPropagation
                    addBottomSafeAreaPadding
                />
            </ScreenWrapper>
        </Modal>
    );
}

export default StateSelectorModal;
