import type {HoldMenuModalWrapperProps} from '@components/Modal/Global/HoldMenuModalWrapper';
import HoldMenuModalWrapper from '@components/Modal/Global/HoldMenuModalWrapper';
import type {ModalProps} from '@components/Modal/Global/ModalContext';
import {useModal} from '@components/Modal/Global/ModalContext';

import type {RunPayOrApprove} from './useHoldMenuSubmit';

type HoldMenuOptions = Omit<HoldMenuModalWrapperProps, keyof ModalProps | 'saveChoice'>;

const useHoldMenuModal = () => {
    const context = useModal();

    const showHoldMenu = async (options: HoldMenuOptions) => {
        const choice: {payOrApprove?: Promise<RunPayOrApprove>} = {};
        const answer = await context.showModal({
            component: HoldMenuModalWrapper,
            props: {
                ...options,
                saveChoice: (payOrApprove) => {
                    choice.payOrApprove = payOrApprove;
                },
            },
        });
        const runPayOrApprove = await choice.payOrApprove;
        runPayOrApprove?.();
        return answer;
    };

    return {showHoldMenu};
};

export default useHoldMenuModal;
