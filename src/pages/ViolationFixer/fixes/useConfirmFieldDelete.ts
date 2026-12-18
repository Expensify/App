import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';

type FieldDeleteCopy = {
    title: string;
    prompt: string;
    confirmText: string;
};

/**
 * Asks before a violation fixer row clears a value the workspace no longer lets the user pick, with the same modal the
 * full expense shows for that field. The cleared value waits in the card's draft until Next, like any other edit.
 */
function useConfirmFieldDelete() {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    return async (copy: FieldDeleteCopy, deleteValue: () => void) => {
        const {action} = await showConfirmModal({...copy, cancelText: translate('common.cancel')});
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        deleteValue();
    };
}

export default useConfirmFieldDelete;
