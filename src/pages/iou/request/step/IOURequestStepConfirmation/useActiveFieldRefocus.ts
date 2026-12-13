/**
 * Remembers the field the user is on in the money request confirmation, so cancelling the discard prompt can put the cursor
 * back in its input. A blur doesn't count as leaving the field: on iOS, the swipe that opens the prompt blurs the input first,
 * and nothing tells that blur apart from a tap that only hides the keyboard. The user leaves a field by moving to another field
 * or control, by opening a field's list, or by leaving the screen.
 */
import type {GetInlineInput, OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import shouldForceKeyboardIfAlreadyFocused from '@libs/shouldForceKeyboardIfAlreadyFocused';

import CONST from '@src/CONST';

import {useNavigation} from '@react-navigation/native';
import {useEffect, useRef} from 'react';

type UseActiveFieldRefocusResult = {
    /** Takes the field the user moved to, with a getter for its input when it has one */
    setActiveField: OnActiveFieldChange;

    /** Forgets the active field when focus lands on another part of the form, like a row, a toggle or the confirm button */
    clearActiveFieldUnlessFocused: () => void;

    /** Puts the cursor back in the active field's input once the discard prompt has closed */
    refocusActiveField: () => void;
};

function useActiveFieldRefocus(): UseActiveFieldRefocusResult {
    const navigation = useNavigation();
    const getActiveInputRef = useRef<GetInlineInput | undefined>(undefined);

    // A page opened on top of the form, or another tab, means the user left the form, so a later Cancel has no field to return to
    useEffect(
        () =>
            navigation.addListener('blur', () => {
                getActiveInputRef.current = undefined;
            }),
        [navigation],
    );

    const setActiveField = (getInput?: GetInlineInput) => {
        getActiveInputRef.current = getInput;
    };

    const getActiveTextInput = () => {
        const input = getActiveInputRef.current?.() ?? null;
        return isTextInputRef(input) ? input : null;
    };

    // An inline input reports itself before its focus event reaches the form, so a focus that didn't land on the active input landed on another control
    const clearActiveFieldUnlessFocused = () => {
        if (getActiveTextInput()?.isFocused()) {
            return;
        }
        getActiveInputRef.current = undefined;
    };

    const refocusActiveField = () => {
        // The delay waits for the prompt to close and the inputs to become editable again. Checking focus once it's over keeps the
        // keyboard from opening under a page the user went to in the meantime. On iOS the read-only input can still count as focused
        // after the keyboard went away, so the keyboard is asked for again.
        focusComposerWithDelay(getActiveTextInput, CONST.COMPOSER_FOCUS_DELAY, () => navigation.isFocused())(true, undefined, shouldForceKeyboardIfAlreadyFocused());
    };

    return {setActiveField, clearActiveFieldUnlessFocused, refocusActiveField};
}

export default useActiveFieldRefocus;
