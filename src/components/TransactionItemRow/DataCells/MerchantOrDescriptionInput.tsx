/**
 * The text editor of a Merchant or Description cell, shared by inline edit and the table's edit mode.
 */
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {moveSelectionToEnd, scrollToBottom} from '@libs/InputUtils';
import StringUtils from '@libs/StringUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React, {useRef} from 'react';

type MerchantOrDescriptionInputProps = {
    isDescription?: boolean;
    value: string;
    onChangeText: (value: string) => void;
    onBlur: () => void;
    onSubmitEditing?: () => void;
    onFocus?: () => void;

    /** Called on Escape, before the editor blurs. Without it Escape does nothing. */
    onCancel?: () => void;
    autoFocus?: boolean;
};

/** The ref type also allows a form element, which has no isFocused */
function isTextInput(element: BaseTextInputRef | null): element is AnimatedTextInputRef {
    return !!element && 'isFocused' in element;
}

function MerchantOrDescriptionInput({isDescription, value, onChangeText, onBlur, onSubmitEditing, onFocus, onCancel, autoFocus}: MerchantOrDescriptionInputProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const inputRef = useRef<AnimatedTextInputRef | null>(null);
    const hasInitializedSelectionRef = useRef(false);

    const initializeSelection = () => {
        // useHtmlPaste re-dispatches focus after a paste. Only the first focus may jump to the end, so pasting into a long description doesn't scroll it to the bottom.
        if (hasInitializedSelectionRef.current) {
            return;
        }
        hasInitializedSelectionRef.current = true;
        requestAnimationFrame(() => {
            const input = inputRef.current;
            if (!input) {
                return;
            }

            scrollToBottom(input);
            moveSelectionToEnd(input);
        });
    };

    const cancelAndBlur = () => {
        onCancel?.();
        inputRef.current?.blur();
    };

    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ESCAPE, cancelAndBlur, {captureOnInputs: true, isActive: !!onCancel});

    return (
        <TextInput
            ref={(element) => {
                inputRef.current = isTextInput(element) ? element : null;
            }}
            accessibilityLabel={translate(isDescription ? 'common.description' : 'common.merchant')}
            sentryLabel={CONST.SENTRY_LABEL.TABLE.EDITABLE_CELL}
            value={value}
            type={isDescription ? 'markdown' : 'default'}
            multiline={isDescription}
            autoGrowHeight={isDescription}
            maxAutoGrowHeight={isDescription ? variables.textInputAutoGrowMaxHeight : undefined}
            // Sanitize line breaks on change for single line inputs.
            onChangeText={(text) => onChangeText(isDescription ? text : StringUtils.lineBreaksToSpaces(text))}
            onBlur={onBlur}
            onSubmitEditing={onSubmitEditing}
            onFocus={() => {
                onFocus?.();
                initializeSelection();
            }}
            autoFocus={autoFocus}
            submitBehavior="blurAndSubmit"
            // EditableCell is responsible for the cell's hover and focus styles (border, background).
            // Suppress TextInput's own border and background to avoid visual conflicts.
            textInputContainerStyles={[styles.editableCellInputStyle, isDescription && styles.editableCellMultilineInputStyle]}
            // Cancel TextInput's multiline bottom inset; EditableCell already owns the cell padding.
            touchableInputWrapperStyle={[styles.editableCellInputStyle, isDescription && [styles.editableCellMultilineInputStyle, styles.mbn1]]}
            hideFocusedState
            shouldApplyPaddingToContainer={false}
        />
    );
}

export default MerchantOrDescriptionInput;
export type {MerchantOrDescriptionInputProps};
