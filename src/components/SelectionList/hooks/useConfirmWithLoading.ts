/**
 * Gives a list's confirm button and its Ctrl+Enter shortcut one shared press. Both show the spinner, and a second press
 * of either one is ignored while the first is still working.
 */
import type {ConfirmButtonOptions, ListItem} from '@components/SelectionList/types';

import usePressLoading from '@hooks/usePressLoading';

import type {PressEvent} from '@src/types/utils/PlatformTypes';

function useConfirmWithLoading<TItem extends ListItem>(confirmButtonOptions: ConfirmButtonOptions<TItem> | undefined): ConfirmButtonOptions<TItem> | undefined {
    const {isLoading, startWithLoading} = usePressLoading({isLoading: confirmButtonOptions?.isLoading});

    if (!confirmButtonOptions?.onConfirm) {
        return confirmButtonOptions;
    }

    const {onConfirm, shouldShowLoadingImmediatelyOnPress} = confirmButtonOptions;

    return {
        ...confirmButtonOptions,
        isLoading,
        onConfirm: (event?: PressEvent) => {
            if (isLoading) {
                return;
            }
            if (shouldShowLoadingImmediatelyOnPress) {
                return startWithLoading(() => onConfirm(event));
            }
            return onConfirm(event, startWithLoading);
        },
    };
}

export default useConfirmWithLoading;
