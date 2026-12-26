import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Modal from '@components/Modal';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import React from 'react';

import type {BusinessTypeItemType} from './types';

type BusinessTypeSelectorModalProps = {
    isVisible: boolean;
    currentBusinessType: string;
    onBusinessTypeSelected: (value: BusinessTypeItemType) => void;

    /** Function to call when the user closes the business type selector modal */
    onClose: () => void;

    label: string;
};

function BusinessTypeSelectorModal({isVisible, currentBusinessType, onBusinessTypeSelected, onClose, label}: BusinessTypeSelectorModalProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const incorporationTypes = ObjectUtils.typedKeys(CONST.INCORPORATION_TYPES).map((key) => ({
        value: key,
        text: translate(`businessInfoStep.incorporationType.${key}`),
        keyForList: key,
        isSelected: key === currentBusinessType,
    }));

    return (
        <Modal
            type={CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED}
            isVisible={isVisible}
            onClose={onClose}
            onBackdropPress={() => {
                onClose();
                Navigation.dismissModal();
            }}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <ScreenWrapper
                style={[styles.pb0]}
                includePaddingTop={false}
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="BusinessTypeSelectorModal"
            >
                <HeaderWithBackButtonAndTitle
                    title={label}
                    onBackButtonPress={onClose}
                />
                <SelectionList
                    data={incorporationTypes}
                    initiallyFocusedItemKey={currentBusinessType}
                    onSelectRow={onBusinessTypeSelected}
                    shouldSingleExecuteRowSelect
                    shouldStopPropagation
                    ListItem={SingleSelectListItem}
                    addBottomSafeAreaPadding
                />
            </ScreenWrapper>
        </Modal>
    );
}

export default BusinessTypeSelectorModal;
