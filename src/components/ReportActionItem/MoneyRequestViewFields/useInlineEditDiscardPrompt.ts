/**
 * Asks "Discard changes?" when the expense view is left while one of its inputs holds an edit it hasn't saved. The
 * inputs save when they lose focus, but a back press on a phone leaves the expense before that blur reaches the input,
 * and on web a press on the back button or the overlay takes focus before it leaves, so the input keeps its edit through
 * those blurs for the prompt to ask about it.
 */
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

import isHTMLElement from '@libs/isHTMLElement';

import CONST from '@src/CONST';

import type {BlurEvent} from 'react-native';

import {useRef} from 'react';

/** Controls that leave the expense, which on web take focus as they are pressed */
const LEAVE_CONTROL_IDS = new Set<string>([CONST.BACK_BUTTON_NATIVE_ID, CONST.OVERLAY.TOP_BUTTON_NATIVE_ID, CONST.OVERLAY.BOTTOM_BUTTON_NATIVE_ID]);

/** Whether the input loses focus to a control that leaves the expense. On web, the blur's relatedTarget is the element taking focus. */
function isFocusMovingToLeaveControl(event?: BlurEvent) {
    const relatedTarget = event && 'relatedTarget' in event.nativeEvent ? event.nativeEvent.relatedTarget : null;
    return isHTMLElement(relatedTarget) && LEAVE_CONTROL_IDS.has(relatedTarget.id);
}

type UseInlineEditDiscardPromptParams = {
    /** Whether leaving the input now would save something, which leaving the expense would lose */
    hasUnsavedEdit: boolean;

    /** Puts the saved value back in the input once the user discards the edit */
    discardEdit: () => void;

    /** Focuses the input once the user cancels, so they can carry on with the edit */
    focusInput: () => void;
};

type UseInlineEditDiscardPromptResult = {
    /**
     * Whether the input's blur must keep the edit unsaved, so the prompt asks about it: the blur behind the open prompt,
     * or one to a control that leaves the expense.
     */
    shouldKeepEditOnBlur: (event?: BlurEvent) => boolean;
};

function useInlineEditDiscardPrompt({hasUnsavedEdit, discardEdit, focusInput}: UseInlineEditDiscardPromptParams): UseInlineEditDiscardPromptResult {
    const isPromptOpenRef = useRef(false);

    useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => hasUnsavedEdit,
        onVisibilityChange: (isVisible) => {
            isPromptOpenRef.current = isVisible;
        },
        onConfirm: discardEdit,
        onCancel: focusInput,
    });

    return {shouldKeepEditOnBlur: (event) => isPromptOpenRef.current || (hasUnsavedEdit && isFocusMovingToLeaveControl(event))};
}

export default useInlineEditDiscardPrompt;
