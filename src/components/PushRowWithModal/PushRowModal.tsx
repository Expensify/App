import HeaderWithBackButton from '@components/HeaderWithBackButton';
import Modal from '@components/Modal';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import MultiSelectListItem from '@components/SelectionList/ListItem/MultiSelectListItem';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import Text from '@components/Text';

import useDebouncedState from '@hooks/useDebouncedState';
import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import searchOptions from '@libs/searchOptions';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';

import React from 'react';

type PushRowModalProps = ForwardedFSClassProps & {
    isVisible: boolean;

    /** Keys of the checked rows. A single selection has at most one. */
    selectedOptions: string[];

    /** Rows toggle instead of closing the modal, and a Save button calls onConfirm */
    canSelectMultiple?: boolean;

    onOptionChange: (option: string) => void;

    /** Called by the Save button when `canSelectMultiple` */
    onConfirm?: () => void;

    /** Function to call when the user closes the modal */
    onClose: () => void;

    optionsList: Record<string, string>;
    headerTitle: string;
    searchInputTitle?: string;
};

type ListItemType = {
    value: string;
    text: string;
    keyForList: string;
    isSelected: boolean;
};

function PushRowModal({
    isVisible,
    selectedOptions,
    canSelectMultiple = false,
    onOptionChange,
    onConfirm,
    onClose,
    optionsList,
    headerTitle,
    searchInputTitle,
    forwardedFSClass,
}: PushRowModalProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');
    const initialSelectedValues = useInitialSelection(selectedOptions, {isVisible});

    const options = Object.entries(optionsList).map(([key, value]) => ({
        value: key,
        text: value,
        keyForList: key,
        isSelected: selectedOptions.includes(key),
        searchValue: StringUtils.sanitizeString(value),
    }));

    const orderedOptions = moveInitialSelectionToTop(options, initialSelectedValues);

    const handleSelectRow = (option: ListItemType) => {
        onOptionChange(option.value);
        if (!canSelectMultiple) {
            onClose();
        }
    };

    const handleClose = () => {
        onClose();
        setSearchValue('');
    };

    const searchResults = searchOptions(debouncedSearchValue, debouncedSearchValue ? options : orderedOptions);

    const textInputOptions = {
        headerMessage: debouncedSearchValue.trim() && !searchResults.length ? translate('common.noResultsFound') : '',
        label: searchInputTitle,
        value: searchValue,
        onChangeText: setSearchValue,
    };

    return (
        <Modal
            onClose={handleClose}
            isVisible={isVisible}
            type={CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED}
            onModalHide={handleClose}
            shouldUseCustomBackdrop
            shouldHandleNavigationBack
            forwardedFSClass={forwardedFSClass}
        >
            <ScreenWrapper
                includePaddingTop={false}
                includeSafeAreaPaddingBottom={false}
                testID="PushRowModal"
                forwardedFSClass={forwardedFSClass}
            >
                <HeaderWithBackButton
                    title={searchInputTitle ? headerTitle : translate('common.select')}
                    onBackButtonPress={onClose}
                />
                <SelectionList
                    data={searchResults}
                    canSelectMultiple={canSelectMultiple}
                    ListItem={canSelectMultiple ? MultiSelectListItem : SingleSelectListItem}
                    onSelectRow={handleSelectRow}
                    onSelectionButtonPress={canSelectMultiple ? handleSelectRow : undefined}
                    confirmButtonOptions={canSelectMultiple ? {showButton: true, text: translate('common.save'), onConfirm} : undefined}
                    customListHeaderContent={!searchInputTitle ? <Text style={[styles.mh5, styles.mb5]}>{headerTitle}</Text> : undefined}
                    textInputOptions={searchInputTitle ? textInputOptions : undefined}
                    searchValueForFocusSync={debouncedSearchValue}
                    initiallyFocusedItemKey={initialSelectedValues.at(0)}
                    disableMaintainingScrollPosition
                    shouldShowTooltips={false}
                    showScrollIndicator
                />
            </ScreenWrapper>
        </Modal>
    );
}

export default PushRowModal;
