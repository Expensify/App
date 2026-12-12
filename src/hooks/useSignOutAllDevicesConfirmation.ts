/**
 * Shows the confirmation for signing out on all devices, shared by Device management and a domain member's details.
 * The confirmation stays open with an error when the sign-out fails, so the user can retry or cancel.
 */
import CONST from '@src/CONST';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';

type SignOutAllDevicesConfirmationOptions = {
    /** Explains who will be signed out */
    prompt: string;

    /** Shown in the confirmation when `signOut` resolves to false */
    errorMessage: string;

    /** Resolves to whether the sign-out succeeded */
    signOut: () => Promise<boolean>;
};

// The modal system updates an open modal with the same ID instead of stacking another, so a fast double press can't
// open two confirmations for the same destructive action. This works on web too, where useSingleExecution doesn't guard.
const SIGN_OUT_ALL_DEVICES_MODAL_ID = 'sign-out-all-devices';

function useSignOutAllDevicesConfirmation() {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {showConfirmModal} = useConfirmModal();

    const confirmSignOutAllDevices = ({prompt, errorMessage, signOut}: SignOutAllDevicesConfirmationOptions) => {
        if (isOffline) {
            showConfirmModal({
                id: SIGN_OUT_ALL_DEVICES_MODAL_ID,
                title: translate('common.youAppearToBeOffline'),
                prompt: translate('common.offlinePrompt'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }
        showConfirmModal({
            id: SIGN_OUT_ALL_DEVICES_MODAL_ID,
            title: translate('deviceManagementPage.signOutAllDevices'),
            prompt,
            confirmText: translate('deviceManagementPage.signOutAllDevices'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            shouldDisableConfirmButtonWhenOffline: true,
            onConfirm: async () => {
                const didSignOut = await signOut();
                if (!didSignOut) {
                    return errorMessage;
                }
            },
        });
    };

    return confirmSignOutAllDevices;
}

export default useSignOutAllDevicesConfirmation;
