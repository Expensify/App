import type {ConfirmButtonOptions, ListItem} from '@components/SelectionList/types';
import isRoleHandlingOwnEnter from '@components/SelectionList/utils/isRoleHandlingOwnEnter';

import useActiveElementRole from '@hooks/useActiveElementRole';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';

import CONST from '@src/CONST';
import type {WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

type UseSelectionListShortcutsParams<TItem extends ListItem> = {
    selectFocusedItem: () => void;
    getFocusedOption: () => TItem | undefined;
    confirmButtonOptions: ConfirmButtonOptions<TItem> | undefined;
    isActive: boolean;
    focusedIndex: number;
    isSearchInputTarget?: (event: WebKeyboardEvent | undefined) => boolean;
    disableKeyboardShortcuts: boolean;
    shouldStopPropagation: boolean | undefined;
    shouldBubble: boolean;
};

/** Registers a SelectionList's Enter / Ctrl+Enter shortcuts, disabling Enter while an interactive element is focused. */
function useSelectionListShortcuts<TItem extends ListItem>({
    selectFocusedItem,
    getFocusedOption,
    confirmButtonOptions,
    isActive,
    focusedIndex,
    isSearchInputTarget,
    disableKeyboardShortcuts,
    shouldStopPropagation,
    shouldBubble,
}: UseSelectionListShortcutsParams<TItem>) {
    const activeElementRole = useActiveElementRole();
    const disableEnterShortcut = isRoleHandlingOwnEnter(activeElementRole);
    const shouldHandleFocusedRowEnter = focusedIndex >= 0 && !disableEnterShortcut;
    const shouldHandleEnter = (event: WebKeyboardEvent | undefined) => !!isSearchInputTarget?.(event) || (shouldHandleFocusedRowEnter && !shouldBubble);

    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ENTER, selectFocusedItem, {
        captureOnInputs: true,
        shouldBubble: isSearchInputTarget ? false : shouldBubble,
        shouldStopPropagation: !!isSearchInputTarget || shouldStopPropagation,
        shouldHandleEvent: isSearchInputTarget ? shouldHandleEnter : undefined,
        isActive: !disableKeyboardShortcuts && isActive && (!!isSearchInputTarget || shouldHandleFocusedRowEnter),
    });

    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER,
        (e) => {
            const focusedOption = getFocusedOption();
            if (focusedOption && confirmButtonOptions?.onConfirmFocusedOption) {
                confirmButtonOptions.onConfirmFocusedOption(focusedOption);
                return;
            }
            if (confirmButtonOptions?.onConfirm) {
                confirmButtonOptions.onConfirm(e);
                return;
            }
            selectFocusedItem();
        },
        {
            captureOnInputs: true,
            shouldBubble,
            isActive: !disableKeyboardShortcuts && isActive && !confirmButtonOptions?.isDisabled,
        },
    );
}

export default useSelectionListShortcuts;
