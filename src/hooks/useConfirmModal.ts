import ConfirmModalWrapper from '@components/Modal/Global/ConfirmModalWrapper';
import type {ModalProps} from '@components/Modal/Global/ModalContext';
import {useModal} from '@components/Modal/Global/ModalContext';

type ConfirmModalOptions = Omit<React.ComponentProps<typeof ConfirmModalWrapper>, keyof ModalProps> & {
    id?: string;
    /** If true, this modal's promise resolves with DISMISS on sign-out or account switch. If false, the promise neither resolves nor rejects in that case. */
    settleOnSessionChange?: boolean;
};

const useConfirmModal = () => {
    const context = useModal();

    const showConfirmModal = ({id, settleOnSessionChange, ...options}: ConfirmModalOptions) => {
        return context.showModal({
            component: ConfirmModalWrapper,
            id,
            settleOnSessionChange,
            props: {
                shouldHandleNavigationBack: true,
                ...options,
            },
        });
    };

    return {
        ...context,
        closeModal: () => context.closeModal(),
        closeModalByID: (id: string) => context.closeModalByID(id),
        showConfirmModal,
    };
};
export default useConfirmModal;
