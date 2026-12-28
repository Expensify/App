/**
 * Asks "Discard changes?" when the expense view is left while one of its inputs holds an edit it hasn't saved. The
 * inputs save when they lose focus, but a back press on a phone leaves the expense before that blur reaches the input,
 * so the edit would be lost without a word.
 */
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

import CONST from '@src/CONST';

import {useEffect, useRef} from 'react';

import type UseInlineEditDiscardPrompt from './types';

const useInlineEditDiscardPrompt: UseInlineEditDiscardPrompt = ({hasUnsavedEdit, discardEdit, focusInput}) => {
    const isPromptOpenRef = useRef(false);
    const focusTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(focusTimeoutRef.current), []);

    useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => hasUnsavedEdit,
        onVisibilityChange: (isVisible) => {
            isPromptOpenRef.current = isVisible;
        },
        onConfirm: discardEdit,
        onCancel: () => {
            // The prompt resolves before its hide animation ends, and iOS drops a focus that lands during it.
            focusTimeoutRef.current = setTimeout(focusInput, CONST.ANIMATED_TRANSITION);
        },
    });

    return {shouldKeepEditOnBlur: () => isPromptOpenRef.current};
};

export default useInlineEditDiscardPrompt;
