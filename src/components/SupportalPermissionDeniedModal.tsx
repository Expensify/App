import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {clearSupportalPermissionDenied} from '@userActions/App';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useEffectEvent, useRef, useState} from 'react';

import {ModalActions} from './Modal/Global/ModalContext';

function SupportalPermissionDeniedModal() {
    const {translate} = useLocalize();
    const [supportalPermissionDeniedPayload] = useOnyx(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED);
    const {showConfirmModal} = useConfirmModal();
    const isSupportalModalOpenRef = useRef(false);
    const [dismissedPayload, setDismissedPayload] = useState<typeof supportalPermissionDeniedPayload>();

    const showSupportalPermissionDeniedModal = useEffectEvent(() => {
        const payload = supportalPermissionDeniedPayload;
        if (!payload || payload === dismissedPayload || isSupportalModalOpenRef.current) {
            return;
        }
        isSupportalModalOpenRef.current = true;
        showConfirmModal({
            title: translate('supportalNoAccess.title'),
            prompt: translate('supportalNoAccess.descriptionWithCommand', payload.command),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
            settleOnSessionChange: true,
        }).then(({action}) => {
            isSupportalModalOpenRef.current = false;
            if (action === ModalActions.DISMISS) {
                // A new account's signal may have arrived while the outgoing prompt still held the guard.
                setDismissedPayload(payload);
                return;
            }
            clearSupportalPermissionDenied();
        });
    });

    useEffect(() => {
        if (!supportalPermissionDeniedPayload) {
            return;
        }
        showSupportalPermissionDeniedModal();
    }, [supportalPermissionDeniedPayload, dismissedPayload]);

    return null;
}

export default SupportalPermissionDeniedModal;
