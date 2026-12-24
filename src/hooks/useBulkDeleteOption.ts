/**
 * The Delete option of a list page's bulk actions. It asks for confirmation before it deletes the selected rows, as
 * every list page does, so the page only says what to call it and what to delete.
 */
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import CONST from '@src/CONST';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import useConfirmModal from './useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';

type UseBulkDeleteOptionParams = WithRequiredSentryLabel & {
    /** The option's text in the bulk actions menu */
    text: string;

    /** The confirmation's title */
    title: string;

    /** The confirmation's question, which says what will be deleted */
    prompt: string;

    /** Deletes the selected rows, once the user confirms */
    onConfirm: () => void;
};

type BulkDeleteOption = DropdownOption<typeof CONST.POLICY.BULK_ACTION_TYPES.DELETE>;

function useBulkDeleteOption({text, title, prompt, onConfirm, sentryLabel}: UseBulkDeleteOptionParams): BulkDeleteOption {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);

    return {
        icon: icons.Trashcan,
        text,
        value: CONST.POLICY.BULK_ACTION_TYPES.DELETE,
        sentryLabel,
        // The confirmation takes the focus, so the menu must not give it back to its button when it closes
        shouldSkipFocusRestore: true,
        onSelected: async () => {
            const {action} = await showConfirmModal({
                title,
                prompt,
                confirmText: translate('common.delete'),
                cancelText: translate('common.cancel'),
                buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            });
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            onConfirm();
        },
    };
}

export default useBulkDeleteOption;
