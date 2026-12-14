/**
 * Asks "Discard changes?" when the expense view is left while one of its inputs holds an edit it hasn't saved. The
 * inputs save when they lose focus, but a back press on a phone leaves the expense before that blur reaches the input,
 * so the edit would be lost without a word.
 */
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

import {useRef} from 'react';

import type UseInlineEditDiscardPrompt from './types';

const useInlineEditDiscardPrompt: UseInlineEditDiscardPrompt = ({hasUnsavedEdit, discardEdit, focusInput}) => {
    const isPromptOpenRef = useRef(false);

    useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => hasUnsavedEdit,
        onVisibilityChange: (isVisible) => {
            isPromptOpenRef.current = isVisible;
        },
        onConfirm: discardEdit,
        onCancel: focusInput,
    });

    return {shouldKeepEditOnBlur: () => isPromptOpenRef.current};
};

export default useInlineEditDiscardPrompt;
