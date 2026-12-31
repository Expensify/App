import HeaderTitle from '@components/HeaderTitle';
import Modal from '@components/Modal';
import type {ModalProps} from '@components/Modal/Global/ModalContext';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import TurnstileWidget from './TurnstileWidget';

type CloudflareChallengeModalProps = ModalProps & {
    onSuccess: () => void;
    onDismiss: () => void;
};

function CloudflareChallengeModal({onSuccess, onDismiss}: CloudflareChallengeModalProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    return (
        <Modal
            type={CONST.MODAL.MODAL_TYPE.CONFIRM}
            isVisible
            onClose={onDismiss}
        >
            <View style={[styles.p5]}>
                <HeaderTitle>
                    <HeaderTitle.Text style={[styles.mb2]}>{translate('cloudflareChallengeModal.title')}</HeaderTitle.Text>
                </HeaderTitle>
                <Text style={[styles.mb4]}>{translate('cloudflareChallengeModal.body')}</Text>
                <TurnstileWidget
                    onSuccess={onSuccess}
                    onLoadFailure={onDismiss}
                />
            </View>
        </Modal>
    );
}

export default CloudflareChallengeModal;
