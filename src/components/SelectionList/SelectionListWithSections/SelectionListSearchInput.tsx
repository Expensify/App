/** Sends submit and keypress events to the viewport that has actually committed. */
import SelectionListTextField from '@components/SelectionList/components/SelectionListTextField';
import focusTextInputRef from '@components/SelectionList/utils/focusTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import type {Ref} from 'react';
import type {TextInputKeyPressEvent, TextInputSubmitEditingEvent} from 'react-native';

import React, {useLayoutEffect} from 'react';

import {useSelectionListInteractionRefs} from './SelectionListRoot';

type SelectionListSearchInputProps = {
    label: string;
    hint?: string;
    value: string;
    onChangeText: (value: string) => void;
    shouldAutoFocus?: boolean;
    isLoading?: boolean;
    ref?: Ref<BaseTextInputRef | null>;
};

function SelectionListSearchInput({label, hint, value, onChangeText, shouldAutoFocus = false, isLoading, ref}: SelectionListSearchInputProps) {
    const {inputRef, isTextInputFocusedRef, inputQueryRef, viewportRef} = useSelectionListInteractionRefs();

    useLayoutEffect(() => {
        inputQueryRef.current = value;
    }, [inputQueryRef, value]);

    const focusInput = () => focusTextInputRef(inputRef.current);
    const handleKeyPress = (event: TextInputKeyPressEvent) => viewportRef.current?.handleSearchKeyPress(event);
    const updateInputFocus = (isFocused: boolean) => {
        isTextInputFocusedRef.current = isFocused;
    };

    useLayoutEffect(
        () => () => {
            isTextInputFocusedRef.current = false;
            inputQueryRef.current = undefined;
        },
        [inputQueryRef, isTextInputFocusedRef],
    );

    const updateQuery = (query: string) => {
        inputQueryRef.current = query;
        onChangeText(query);
    };

    const submitFocusedRow = (event: TextInputSubmitEditingEvent) => viewportRef.current?.submitFocusedRow(event.nativeEvent.text);

    return (
        <SelectionListTextField
            ref={inputRef}
            options={{label, hint, value, onChangeText: updateQuery, disableAutoFocus: !shouldAutoFocus, ref}}
            focusTextInput={focusInput}
            onFocusChange={updateInputFocus}
            onKeyPress={handleKeyPress}
            onSubmit={submitFocusedRow}
            isLoading={isLoading}
            shouldShowTextInput
        />
    );
}

export default SelectionListSearchInput;
