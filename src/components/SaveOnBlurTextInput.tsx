/**
 * A text input on a settings page that edits a saved value in place instead of on a page of its own. The value is saved
 * when the input loses focus, and an edit the caller refuses stays in the input with its error until it is fixed.
 */
import useInlineEditDiscardPrompt from '@hooks/useInlineEditDiscardPrompt';
import useLocalize from '@hooks/useLocalize';
import useMirroredInputValue from '@hooks/useMirroredInputValue';

import containsHtmlTag from '@libs/containsHtmlTag';
import StringUtils from '@libs/StringUtils';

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

    /** Called when the input takes focus, and again once it has handled losing it, which is after any save */
    onEditingChange?: (isEditing: boolean) => void;
};

const trimValue = (typedValue: string) => typedValue.trim();

function SaveOnBlurTextInput({value, onSave, getValueToSave = trimValue, getErrorMessage, onEditingChange, ...textInputProps}: SaveOnBlurTextInputProps) {
    const {translate} = useLocalize();
    const [inputError, setInputError] = useState('');
    const {inputValue, setInputValue, isEdited, startEditing, finishEditing, discardEditing} = useMirroredInputValue(value, () => setInputError(''));
    const inputRef = useRef<BaseTextInputRef>(null);

    // A form strips invisible characters before it validates and saves, so a pasted zero-width character cannot pass
    // for a different value. The field's own page was a form, and the input keeps doing the same.
    const getCleanValueToSave = (typedValue: string) => getValueToSave(StringUtils.removeInvisibleCharacters(typedValue));

    const {shouldKeepEditOnBlur} = useInlineEditDiscardPrompt({
        hasUnsavedEdit: isEdited && getCleanValueToSave(inputValue) !== value,
        discardEdit: () => {
            discardEditing();
            setInputError('');
            onEditingChange?.(false);
        },
        focusInput: () => {
            if (!isTextInputRef(inputRef.current)) {
                return;
            }
            inputRef.current.focus();
        },
    });

    const saveValue = () => {
        const typedValue = finishEditing();
        // Leaving the input untouched is not an edit, so it neither validates nor saves.
        if (typedValue === undefined) {
            setInputError('');
            return;
        }
        const newValue = getCleanValueToSave(typedValue);
        // A form rejects HTML tags ahead of the field's own validation, so the input does too.
        const errorMessage = containsHtmlTag(newValue) ? translate('common.error.invalidCharacter') : getErrorMessage?.(newValue);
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

    const startEdit = () => {
        startEditing();
        onEditingChange?.(true);
    };

    const endEdit = () => {
        if (shouldKeepEditOnBlur()) {
            return;
        }
        saveValue();
        onEditingChange?.(false);
    };

    return (
        <TextInput
            {...textInputProps}
            ref={inputRef}
            value={inputValue}
            onChangeText={setInputValue}
            onFocus={startEdit}
            onBlur={endEdit}
            errorText={inputError}
        />
    );
}

export default SaveOnBlurTextInput;
