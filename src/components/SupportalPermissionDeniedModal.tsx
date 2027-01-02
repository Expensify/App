import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {clearSupportalPermissionDenied} from '@userActions/App';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useEffectEvent, useRef} from 'react';

function SupportalPermissionDeniedModal() {
    const {translate} = useLocalize();
    const [supportalPermissionDeniedPayload] = useOnyx(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED);
    const {showConfirmModal} = useConfirmModal();
    const isSupportalModalOpenRef = useRef(false);

    const showSupportalPermissionDeniedModal = useEffectEvent((isRefreshing: boolean | undefined) => {
        if (isSupportalModalOpenRef.current) {
            return;
        }
        isSupportalModalOpenRef.current = true;
        showConfirmModal({
            title: translate('supportalNoAccess.title'),
            prompt: translate(isRefreshing ? 'supportalNoAccess.descriptionWithRefresh' : 'supportalNoAccess.description'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
            settleOnSessionChange: true,
        }).then(() => {
            isSupportalModalOpenRef.current = false;
            clearSupportalPermissionDenied();
        });
    });

    useEffect(() => {
        if (!supportalPermissionDeniedPayload) {
            return;
        }
        showSupportalPermissionDeniedModal(supportalPermissionDeniedPayload.isRefreshing);
    }, [supportalPermissionDeniedPayload]);

    return null;
}

export default SupportalPermissionDeniedModal;
