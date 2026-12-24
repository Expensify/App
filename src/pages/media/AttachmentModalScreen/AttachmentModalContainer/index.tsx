import Modal from '@components/Modal';

import Navigation from '@libs/Navigation/Navigation';

import AttachmentModalBaseContent from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent';
import AttachmentStateContextProvider from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/AttachmentStateContextProvider';
import AttachmentModalContext from '@pages/media/AttachmentModalScreen/AttachmentModalContext';
import type {AttachmentModalScreenType} from '@pages/media/AttachmentModalScreen/types';

import CONST from '@src/CONST';

import React, {useContext, useEffect, useState} from 'react';

import type AttachmentModalContainerProps from './types';

function AttachmentModalContainer<Screen extends AttachmentModalScreenType>({
    navigation,
    contentProps,
    modalType,
    onShow,
    onClose,
    shouldHandleNavigationBack,
}: AttachmentModalContainerProps<Screen>) {
    const [isVisible, setIsVisible] = useState(true);
    const attachmentsContext = useContext(AttachmentModalContext);

    const resetAttachmentModalAndClose = () => {
        attachmentsContext.setCurrentAttachment(undefined);
        setIsVisible(false);
        onClose?.();
    };

    const closeModal = () => {
        Navigation.dismissModal();
        resetAttachmentModalAndClose();
    };

    useEffect(() => {
        onShow?.();

        return () => {
            resetAttachmentModalAndClose?.();
        };
    }, [resetAttachmentModalAndClose, onShow]);

    // Back only removes this screen, not the modal drawn above it. Hide the modal as soon as the screen starts to close, like the close button does, so it does not stay on top until the screen's animation ends.
    useEffect(() => navigation.addListener('transitionStart', ({data}) => setIsVisible(!data.closing)), [navigation]);

    return (
        <Modal
            isVisible={isVisible}
            type={modalType ?? CONST.MODAL.MODAL_TYPE.CENTERED_UNSWIPEABLE}
            initialFocus={() => {
                if (!contentProps.submitRef?.current) {
                    return false;
                }
                return contentProps.submitRef.current;
            }}
            shouldHandleNavigationBack={shouldHandleNavigationBack}
            onClose={closeModal}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <AttachmentStateContextProvider>
                <AttachmentModalBaseContent
                    {...contentProps}
                    onClose={closeModal}
                />
            </AttachmentStateContextProvider>
        </Modal>
    );
}

export default AttachmentModalContainer;
