import ConfirmModal from '@components/ConfirmModal';
import type {MultifactorAuthenticationCancelConfirm} from '@components/MultifactorAuthentication/config/types';

import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';

import React from 'react';

type BaseProps = Required<MultifactorAuthenticationCancelConfirm>;

type CancelConfirmModalProps = {
    isVisible: boolean;
    onConfirm: () => void;
    onCancel: () => void;
    confirmButtonTestID?: string;
    cancelButtonTestID?: string;
};

type CancelConfirmModalBaseProps = CancelConfirmModalProps & BaseProps;

function CancelConfirmModalBase({
    isVisible,
    onConfirm,
    onCancel,
    title,
    description,
    confirmButtonText,
    cancelButtonText,
    confirmButtonTestID,
    cancelButtonTestID,
}: CancelConfirmModalBaseProps) {
    const {translate} = useLocalize();

    return (
        <ConfirmModal
            buttonVariant={CONST.BUTTON_VARIANT.DANGER}
            title={translate(title)}
            onConfirm={onConfirm}
            onCancel={onCancel}
            isVisible={isVisible}
            prompt={translate(description)}
            confirmText={translate(confirmButtonText)}
            cancelText={translate(cancelButtonText)}
            confirmButtonTestID={confirmButtonTestID}
            cancelButtonTestID={cancelButtonTestID}
            shouldShowCancelButton
        />
    );
}

CancelConfirmModalBase.displayName = 'CancelConfirmModalBase';

function createCancelConfirmModal(displayName: string, baseProps: BaseProps): (props: CancelConfirmModalProps) => React.ReactElement<CancelConfirmModalProps> {
    function CancelConfirmModal(mutableProps: CancelConfirmModalProps) {
        const props = {...baseProps, ...mutableProps};

        return <CancelConfirmModalBase {...props} />;
    }

    CancelConfirmModal.displayName = displayName;

    return CancelConfirmModal;
}

export default createCancelConfirmModal;
export type {CancelConfirmModalProps};
