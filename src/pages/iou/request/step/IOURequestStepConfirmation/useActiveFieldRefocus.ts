/**
 * Remembers the field the user is on in the money request confirmation, so cancelling the discard prompt can put the cursor
 * back in its input. A blur doesn't count as leaving the field: on iOS, the swipe that opens the prompt blurs the input first,
 * and nothing tells that blur apart from a tap that only hides the keyboard. The user leaves a field by moving to another field
 * or control, by opening a field's list, or by leaving the screen.
 */
import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import shouldForceKeyboardIfAlreadyFocused from '@libs/shouldForceKeyboardIfAlreadyFocused';

import CONST from '@src/CONST';

import type {RefObject} from 'react';

import {useNavigation} from '@react-navigation/native';
import {useEffect, useRef} from 'react';

type UseActiveFieldRefocusResult = {
    /** Takes the field the user moved to, with its input's ref when it has one */
    setActiveField: OnActiveFieldChange;

    /** Forgets the active field when focus lands on another part of the form, like a row, a toggle or the confirm button */
    clearActiveFieldUnlessFocused: () => void;

    /** Puts the cursor back in the active field's input once the discard prompt has closed */
    refocusActiveField: () => void;
};

function useActiveFieldRefocus(): UseActiveFieldRefocusResult {
    const navigation = useNavigation();
    const activeInputRef = useRef<RefObject<BaseTextInputRef | null> | undefined>(undefined);

    // A page opened on top of the form, or another tab, means the user left the form, so a later Cancel has no field to return to
    useEffect(
        () =>
            navigation.addListener('blur', () => {
                activeInputRef.current = undefined;
            }),
        [navigation],
    );

    const setActiveField: OnActiveFieldChange = (inputRef) => {
        activeInputRef.current = inputRef;
    };

    const getActiveTextInput = () => {
        const input = activeInputRef.current?.current ?? null;
        return isTextInputRef(input) ? input : null;
    };

    // An inline input reports itself before its focus event reaches the form, so a focus that didn't land on the active input landed on another control
    const clearActiveFieldUnlessFocused = () => {
        if (getActiveTextInput()?.isFocused()) {
            return;
        }
        activeInputRef.current = undefined;
    };

    const refocusActiveField = () => {
        // Forces the keyboard because iOS can still report the read-only input as focused
        focusComposerWithDelay(getActiveTextInput, CONST.COMPOSER_FOCUS_DELAY, () => navigation.isFocused())(true, undefined, shouldForceKeyboardIfAlreadyFocused());
    };

    return {setActiveField, clearActiveFieldUnlessFocused, refocusActiveField};
}

export default useActiveFieldRefocus;
