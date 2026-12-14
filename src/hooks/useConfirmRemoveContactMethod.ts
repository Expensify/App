import {ModalActions} from '@components/Modal/Global/ModalContext';

import CONST from '@src/CONST';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';

/**
 * Asks the user to confirm removing a contact method, with the same wording everywhere a contact method can be removed.
 * Resolves to whether they confirmed.
 */
function useConfirmRemoveContactMethod() {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    return async () => {
        const result = await showConfirmModal({
            title: translate('contacts.removeContactMethod'),
            prompt: translate('contacts.removeAreYouSure'),
            confirmText: translate('common.yesContinue'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        return result.action === ModalActions.CONFIRM;
    };
}

export default useConfirmRemoveContactMethod;
