import useDebounce from '@hooks/useDebounce';

import CONST from '@src/CONST';

import {useRef} from 'react';

/**
 * Debounces a function to save a draft for a report comment or report action draft.
 * @param saveDraft - The function to save the draft. It will be called with the arguments passed to the triggerSaveDraft function.
 * @param wait - The number of milliseconds to delay.
 * @param shouldExecuteOnUnmount - Whether to execute the save draft function on unmount.
 * @returns An object containing the debounced save draft function, the trigger save draft function, and the is save pending ref.
 * @property {Function} debouncedSaveDraft - The debounced save draft function.
 * @property {Function} triggerSaveDraft - The trigger save draft function.
 * @property {Ref<boolean>} isSavePending - The ref to check whether the save is pending.
 */
function useDebouncedSaveDraft<SaveDraftArgs extends unknown[]>(saveDraftFn: (...args: SaveDraftArgs) => void, wait = CONST.TIMING.DRAFT_SAVE_DEBOUNCE_TIME, shouldExecuteOnUnmount = false) {
    const isSavePending = useRef(false);

    const debouncedSaveDraft = useDebounce(
        (...args: SaveDraftArgs) => {
            if (!isSavePending.current) {
                return;
            }
            saveDraftFn(...args);
            isSavePending.current = false;
        },
        wait,
        // maxWait writes a draft every `wait` while typing continues.
        {shouldExecuteOnUnmount, maxWait: wait},
    );

    const saveDraft = (...args: SaveDraftArgs) => {
        isSavePending.current = true;
        debouncedSaveDraft(...args);
    };

    const cancelSaveDraft = () => {
        isSavePending.current = false;
    };

    return {
        saveDraft,
        isSavePending,
        cancelSaveDraft,
    };
}

export default useDebouncedSaveDraft;
