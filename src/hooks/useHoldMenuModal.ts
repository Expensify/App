import type {HoldMenuModalWrapperProps} from '@components/Modal/Global/HoldMenuModalWrapper';
import HoldMenuModalWrapper from '@components/Modal/Global/HoldMenuModalWrapper';
import type {ModalProps} from '@components/Modal/Global/ModalContext';
import {useModal} from '@components/Modal/Global/ModalContext';
import runChoiceAfterAnswer from '@components/Modal/Global/runChoiceAfterAnswer';

type HoldMenuOptions = Omit<HoldMenuModalWrapperProps, keyof ModalProps | 'saveChoice'>;

const useHoldMenuModal = () => {
    const context = useModal();

    const showHoldMenu = (options: HoldMenuOptions) =>
        runChoiceAfterAnswer((saveChoice) =>
            context.showModal({
                component: HoldMenuModalWrapper,
                props: {...options, saveChoice},
            }),
        );

    return {showHoldMenu};
};

export default useHoldMenuModal;
