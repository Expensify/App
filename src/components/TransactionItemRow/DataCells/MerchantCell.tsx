import {DraftEditableCell, EditableCell, useInlineEditState} from '@components/EditableCell';
import {useEditingCellActions} from '@components/EditableCell/EditingCellContext';
import type {EditableProps} from '@components/EditableCell/types';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import TextWithTooltip from '@components/TextWithTooltip';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useExpenseTableEditCellDraft from '@hooks/useExpenseTableEditCellDraft';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {EXPENSE_DRAFT_FIELD} from '@libs/actions/ExpenseTableEdit';
import {moveSelectionToEnd, scrollToBottom} from '@libs/InputUtils';
import isValidMoneyRequestDescription, {getInlineDescriptionErrorMessage} from '@libs/isValidMoneyRequestDescription';
import Parser from '@libs/Parser';
import showInlineEditError from '@libs/showInlineEditError';
import StringUtils from '@libs/StringUtils';
import {getInlineMerchantErrorMessage} from '@libs/ValidationUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {TextInput as RNTextInput} from 'react-native';

import React, {useEffect, useRef, useState} from 'react';

type MerchantOrDescriptionCellProps = {
    merchantOrDescription: string;
    shouldUseNarrowLayout?: boolean;
    shouldShowTooltip: boolean;
    isDescription?: boolean;

    /** Set while the table is in edit mode, so the cell drafts its edit under this expense instead of saving it */
    draftTransactionID?: string;

    /** Whether the merchant can't be cleared, as on a report. Unreported expenses can have no merchant. */
    isMerchantRequired?: boolean;
} & EditableProps<string>;

function MerchantOrDescriptionCell({
    merchantOrDescription,
    shouldShowTooltip,
    shouldUseNarrowLayout,
    isDescription,
    canEdit,
    onSave,
    draftTransactionID,
    isMerchantRequired = true,
}: MerchantOrDescriptionCellProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const inputRef = useRef<ComponentRef<typeof RNTextInput> | null>(null);
    const accountIDToName = useMentionedAccountIDToNameMap(isDescription ? merchantOrDescription : undefined);
    const hasInitializedSelectionRef = useRef(false);
    const {setShouldPreserveEditorFocus} = useEditingCellActions();

    const text = !isDescription ? merchantOrDescription : StringUtils.lineBreaksToSpaces(Parser.htmlToText(merchantOrDescription, {accountIDToName}));
    const editableValue = isDescription ? Parser.htmlToMarkdown(merchantOrDescription, {accountIDToName}) : merchantOrDescription;

    // Match the save action's cleanup so whitespace-only edits do not send updates.
    const getNormalizedValue = (value: string) => (isDescription ? StringUtils.removeInvisibleCharacters(value) : value.trim());
    const isNormalizedEqual = (value: string, originalValue: string) => getNormalizedValue(value) === getNormalizedValue(originalValue);
    const draft = useExpenseTableEditCellDraft(
        canEdit && onSave ? draftTransactionID : undefined,
        isDescription ? EXPENSE_DRAFT_FIELD.COMMENT : EXPENSE_DRAFT_FIELD.MERCHANT,
        editableValue,
        isNormalizedEqual,
    );

    const {isEditing, isDrafting, isAwaitingConfirm, localValue, setLocalValue, startEditing, save, cancelEditing} = useInlineEditState(
        canEdit,
        editableValue,
        onSave
            ? (value) => {
                  if (isDescription && !isValidMoneyRequestDescription(StringUtils.removeInvisibleCharacters(value))) {
                      showInlineEditError(translate('iou.error.descriptionTooLong'));
                      return false;
                  }
                  return onSave(getNormalizedValue(value));
              }
            : undefined,
        isNormalizedEqual,
        undefined,
        draft,
        (draftValue, originalValue) => {
            const value = getNormalizedValue(draftValue);
            if (!isDescription && !value && isMerchantRequired) {
                return originalValue;
            }
            const error = isDescription ? getInlineDescriptionErrorMessage(translate, value) : getInlineMerchantErrorMessage(translate, value, isMerchantRequired);
            showInlineEditError(error);
            return error ? originalValue : value;
        },
    );
    const [isEditorFocused, setIsEditorFocused] = useState(false);

    const isMultilineInput = isDescription;

    // Description replaces its single-line preview with a taller editor, so blurring it early can move a sibling pencil before mouse-up.
    // Release preservation when a save starts, so its eventual completion cannot clear the next editor's flag.
    useEffect(() => {
        if (!isDescription || !isEditing || isAwaitingConfirm || isDrafting) {
            return;
        }
        setShouldPreserveEditorFocus(true);
        return () => setShouldPreserveEditorFocus(false);
    }, [isDescription, isEditing, isAwaitingConfirm, isDrafting, setShouldPreserveEditorFocus]);

    const handleChangeText = (value: string) => {
        // Sanitize line breaks on change for single line inputs.
        if (!isMultilineInput) {
            setLocalValue(StringUtils.lineBreaksToSpaces(value));
            return;
        }
        setLocalValue(value);
    };

    const handleRef = (element: BaseTextInputRef | null) => {
        inputRef.current = element as ComponentRef<typeof RNTextInput> | null;
    };

    const openEditor = () => {
        hasInitializedSelectionRef.current = false;
        startEditing();
    };

    const initializeSelection = () => {
        // HTML paste dispatches focus again; only opening the editor should move the caret to the end.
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

    const handleEscape = () => {
        cancelEditing();
        inputRef.current?.blur();
    };

    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ESCAPE, handleEscape, {captureOnInputs: true, isActive: isEditing && !isDrafting});

    const editContent = (
        <TextInput
            ref={handleRef}
            accessibilityLabel={translate(isDescription ? 'common.description' : 'common.merchant')}
            sentryLabel={CONST.SENTRY_LABEL.TABLE.EDITABLE_CELL}
            value={localValue}
            type={isDescription ? 'markdown' : 'default'}
            multiline={isDescription}
            autoGrowHeight={isDescription}
            maxAutoGrowHeight={isDescription ? variables.textInputAutoGrowMaxHeight : undefined}
            onChangeText={handleChangeText}
            onBlur={() => {
                setIsEditorFocused(false);
                save();
            }}
            // Submitting also blurs, and blur already cleans up a draft, so a second cleanup would repeat its error toast.
            onSubmitEditing={isDrafting ? undefined : save}
            onFocus={() => {
                setIsEditorFocused(true);
                initializeSelection();
            }}
            autoFocus={!isDrafting}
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

    if (isDrafting) {
        return (
            <DraftEditableCell
                editContentContainerStyle={isDescription && styles.mv2}
                isFocused={isEditorFocused}
            >
                {editContent}
            </DraftEditableCell>
        );
    }

    return (
        <EditableCell
            canEdit={canEdit}
            isEditing={isEditing}
            onStartEditing={openEditor}
            editContentContainerStyle={isDescription && styles.mv2}
            editContent={editContent}
        >
            <TextWithTooltip
                shouldShowTooltip={shouldShowTooltip}
                text={isDescription ? text : localValue}
                numberOfLines={1}
                style={shouldUseNarrowLayout ? [styles.lh20, styles.pre, styles.justifyContentCenter, styles.flex1] : [styles.lineHeightXLarge]}
                isSelectable
            />
        </EditableCell>
    );
}

export default MerchantOrDescriptionCell;
