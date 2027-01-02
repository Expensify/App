import useDebounce from '@hooks/useDebounce';

import CONST from '@src/CONST';

import {useRef} from 'react';

/**
 * Debounces a function to save a draft for a report comment or report action draft.
 * @param saveDraftFn - The function that saves the draft. It is called with the arguments of the last saveDraft call.
 * @param wait - The number of milliseconds to delay the save.
 * @param shouldExecuteOnUnmount - Whether a pending save still runs when the component unmounts. When false, it is dropped.
 * @returns An object with:
 * - saveDraft: marks a save as pending and calls the debounced save with its arguments.
 * - isSavePending: a ref that tells the delayed callback whether to save the draft.
 * - cancelSaveDraft: clears the pending flag, so the delayed call does nothing.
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
