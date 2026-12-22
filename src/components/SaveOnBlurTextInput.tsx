/**
 * A text input on a settings page that edits a saved value in place instead of on a page of its own. The value is saved
 * when the input loses focus, and an edit the caller refuses stays in the input with its error until it is fixed.
 */
import useInlineEditDiscardPrompt from '@hooks/useInlineEditDiscardPrompt';
import useMirroredInputValue from '@hooks/useMirroredInputValue';

import React, {useRef, useState} from 'react';

import type {BaseTextInputProps, BaseTextInputRef} from './TextInput/BaseTextInput/types';

import TextInput from './TextInput';
import isTextInputRef from './TextInput/BaseTextInput/isTextInputRef';

type SaveOnBlurTextInputProps = Omit<BaseTextInputProps, 'value' | 'defaultValue' | 'onChangeText' | 'onFocus' | 'onBlur' | 'errorText' | 'ref'> & {
    /** The saved value, as the input shows it */
    value: string;

    /** Saves a valid value that differs from the saved one */
    onSave: (newValue: string) => void;

    /** Turns what was typed into the value to validate and save, the way the field's own page did before saving. Trims it by default */
    getValueToSave?: (typedValue: string) => string;

    /** Error for a value the field cannot save, or nothing when it can */
    getErrorMessage?: (newValue: string) => string | undefined;
};

const trimValue = (typedValue: string) => typedValue.trim();

function SaveOnBlurTextInput({value, onSave, getValueToSave = trimValue, getErrorMessage, ...textInputProps}: SaveOnBlurTextInputProps) {
    const [inputError, setInputError] = useState('');
    const {inputValue, setInputValue, isEdited, startEditing, finishEditing, discardEditing} = useMirroredInputValue(value, () => setInputError(''));
    const inputRef = useRef<BaseTextInputRef>(null);

    const {shouldKeepEditOnBlur} = useInlineEditDiscardPrompt({
        hasUnsavedEdit: isEdited && getValueToSave(inputValue) !== value,
        discardEdit: () => {
            discardEditing();
            setInputError('');
        },
        focusInput: () => {
            if (!isTextInputRef(inputRef.current)) {
                return;
            }
            inputRef.current.focus();
        },
    });

    const saveValue = () => {
        if (shouldKeepEditOnBlur()) {
            return;
        }
        const typedValue = finishEditing();
        // Leaving the input untouched is not an edit, so it neither validates nor saves.
        if (typedValue === undefined) {
            setInputError('');
            return;
        }
        const newValue = getValueToSave(typedValue);
        const errorMessage = getErrorMessage?.(newValue);
        if (errorMessage) {
            setInputError(errorMessage);
            return;
        }
        setInputError('');
        setInputValue(newValue);
        if (newValue === value) {
            return;
        }
        onSave(newValue);
    };

    return (
        <TextInput
            {...textInputProps}
            ref={inputRef}
            value={inputValue}
            onChangeText={setInputValue}
            onFocus={startEditing}
            onBlur={saveValue}
            errorText={inputError}
        />
    );
}

export default SaveOnBlurTextInput;
export type {SaveOnBlurTextInputProps};
