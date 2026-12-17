import useThemeStyles from '@hooks/useThemeStyles';

import Log from '@libs/Log';
import mergeRefs from '@libs/mergeRefs';

import React, {useEffect, useRef} from 'react';
import {AppState, Keyboard} from 'react-native';

import type {BaseTextInputProps, BaseTextInputRef} from './BaseTextInput/types';

import BaseTextInput from './BaseTextInput';
import isTextInputFocused from './BaseTextInput/isTextInputFocused';

function TextInput({ref, navigation, ...props}: BaseTextInputProps) {
    const styles = useThemeStyles();
    const textInputRef = useRef<BaseTextInputRef | null>(null);

    useEffect(() => {
        if (!props.disableKeyboard) {
            return;
        }

        if (!navigation) {
            Log.warn('disableKeyboard is enabled, but "navigation" isn\'t passed to the TextInput component!');
        }

        const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
            // Only the input that currently owns focus should dismiss the custom keyboard on background;
            // otherwise a sibling disableKeyboard input would dismiss the active field's keyboard.
            // isTextInputFocused returns null when the ref isn't ready, which also skips dismissal.
            if (!nextAppState.match(/inactive|background/) || (navigation && !navigation.isFocused()) || !isTextInputFocused(textInputRef)) {
                return;
            }

            Keyboard.dismiss();
        });

        return () => {
            appStateSubscription.remove();
        };
    }, [props.disableKeyboard, navigation]);

    return (
        <BaseTextInput
            {...props}
            // Setting autoCompleteType to new-password throws an error on Android/iOS, so fall back to password in that case

            ref={mergeRefs(textInputRef, ref)}
            autoCompleteType={props.autoCompleteType === 'new-password' ? 'password' : props.autoCompleteType}
            inputStyle={[styles.baseTextInput, props.inputStyle]}
            textInputContainerStyles={[props.textInputContainerStyles]}
        />
    );
}

// No-op on native — keyboard restoration is only needed on mobile Chrome (web)
function getIsRestoringKeyboardFocus() {
    return false;
}

export default TextInput;
export {getIsRestoringKeyboardFocus};
