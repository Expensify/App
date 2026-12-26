import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import TextWithTooltip from '@components/TextWithTooltip';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useThemeStyles from '@hooks/useThemeStyles';

import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {StyleProp, TextStyle} from 'react-native';

import React, {useRef} from 'react';

import type {EditableProps} from './types';

import EditableCell from './EditableCell';
import useInlineEditState from './useInlineEditState';

type InlineTextEditCellProps = {
    /** Current value shown in display mode and used as the initial edit buffer */
    value: string;

    accessibilityLabel: string;

    /** Style for the default display text and the TextInput while editing. With children, only the input uses it. */
    displayTextStyle?: StyleProp<TextStyle>;

    /**
     * Normalizes the value before saving and for change detection.
     * Defaults to sanitizeName so a pasted non-breaking space is treated as unchanged when the action would no-op.
     */
    sanitize?: (value: string) => string;

    /**
     * Display content replacing the default single-line text, for a cell that shows more than the
     * value being edited, such as a cardholder block whose subtitle is the card name. The box that
     * normally wraps display content is dropped so that layout keeps its own line heights. Editing
     * still swaps the whole cell for the input.
     */
    children?: ReactNode;
} & EditableProps<string>;

/**
 * Generic inline text editing cell for tables. Composes EditableCell with an inline TextInput
 * and the shared inline edit state. Domain tables supply the value, a canEdit flag, and an onSave
 * handler that performs the actual persistence.
 *
 * Invalid values are handled by onSave, which no-ops on rejection. The cell then reverts to the
 * original value. On narrow layouts EditableCell renders the display text only, so tables keep
 * their existing tap-to-navigate behavior there.
 */
function InlineTextEditCell({value, accessibilityLabel, displayTextStyle, canEdit, onSave, sanitize = StringUtils.sanitizeName, children}: InlineTextEditCellProps) {
    const styles = useThemeStyles();
    const inputRef = useRef<BaseTextInputRef | null>(null);

    const {isEditing, localValue, setLocalValue, startEditing, save, cancelEditing} = useInlineEditState(
        canEdit,
        value,
        onSave ? (newValue) => onSave(sanitize(newValue)) : undefined,
        (newValue, originalValue) => sanitize(newValue) === sanitize(originalValue),
    );

    const handleChangeText = (text: string) => setLocalValue(StringUtils.lineBreaksToSpaces(text));

    const handleEscape = () => {
        cancelEditing();
        inputRef.current?.blur();
    };

    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ESCAPE, handleEscape, {captureOnInputs: true, isActive: isEditing});

    return (
        <EditableCell
            canEdit={canEdit}
            isEditing={isEditing}
            onStartEditing={startEditing}
            shouldRenderDisplayChrome={!children}
            accessibilityLabel={[accessibilityLabel, value].filter(Boolean).join(', ')}
            editContent={
                <TextInput
                    ref={inputRef}
                    accessibilityLabel={accessibilityLabel}
                    value={localValue}
                    onChangeText={handleChangeText}
                    onBlur={save}
                    onSubmitEditing={save}
                    autoFocus
                    submitBehavior="blurAndSubmit"
                    // Match the display cell's type.
                    inputStyle={displayTextStyle}
                    textInputContainerStyles={styles.editableCellInputStyle}
                    touchableInputWrapperStyle={styles.editableCellInputStyle}
                    hideFocusedState
                    shouldApplyPaddingToContainer={false}
                />
            }
        >
            {children ?? (
                <TextWithTooltip
                    shouldShowTooltip
                    text={localValue}
                    numberOfLines={1}
                    style={displayTextStyle}
                />
            )}
        </EditableCell>
    );
}

export default InlineTextEditCell;
