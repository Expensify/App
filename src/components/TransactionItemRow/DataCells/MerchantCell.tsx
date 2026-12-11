import {EditableCell, useInlineEditState} from '@components/EditableCell';
import {useEditingCellActions} from '@components/EditableCell/EditingCellContext';
import type {EditableProps} from '@components/EditableCell/types';
import TextInput from '@components/TextInput';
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
import {View} from 'react-native';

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

type DraftMerchantOrDescriptionCellProps = Pick<MerchantOrDescriptionCellProps, 'merchantOrDescription' | 'isDescription' | 'isMerchantRequired'> & {
    /** The expense the draft is kept under */
    transactionID: string;
};

type InlineMerchantOrDescriptionCellProps = Omit<MerchantOrDescriptionCellProps, 'draftTransactionID' | 'isMerchantRequired'>;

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

/** The markdown source the editor shows. Description is stored as HTML, so mentions are turned back into names. */
function useEditableValue(merchantOrDescription: string, isDescription: boolean | undefined) {
    const accountIDToName = useMentionedAccountIDToNameMap(isDescription ? merchantOrDescription : undefined);
    const editableValue = isDescription ? Parser.htmlToMarkdown(merchantOrDescription, {accountIDToName}) : merchantOrDescription;
    return {editableValue, accountIDToName};
}

// Match the save action's cleanup so whitespace-only edits do not send updates.
function getNormalizedValue(value: string, isDescription: boolean | undefined) {
    return isDescription ? StringUtils.removeInvisibleCharacters(value) : value.trim();
}

/** Inline edit and table edit mode must agree on whether a value changed */
function isSameNormalizedValue(value: string, originalValue: string, isDescription: boolean | undefined) {
    return getNormalizedValue(value, isDescription) === getNormalizedValue(originalValue, isDescription);
}

function MerchantOrDescriptionInput({isDescription, value, onChangeText, onBlur, onSubmitEditing, onFocus, onCancel, autoFocus}: MerchantOrDescriptionInputProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const inputRef = useRef<ComponentRef<typeof RNTextInput> | null>(null);
    const hasInitializedSelectionRef = useRef(false);

    const initializeSelection = () => {
        // HTML paste dispatches focus again; only the first focus of the editor should move the caret to the end.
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
                inputRef.current = element as ComponentRef<typeof RNTextInput> | null;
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

function InlineMerchantOrDescriptionCell({merchantOrDescription, shouldShowTooltip, shouldUseNarrowLayout, isDescription, canEdit, onSave}: InlineMerchantOrDescriptionCellProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {editableValue, accountIDToName} = useEditableValue(merchantOrDescription, isDescription);
    const {setShouldPreserveEditorFocus} = useEditingCellActions();

    const text = !isDescription ? merchantOrDescription : StringUtils.lineBreaksToSpaces(Parser.htmlToText(merchantOrDescription, {accountIDToName}));

    const {isEditing, isAwaitingConfirm, localValue, setLocalValue, startEditing, save, cancelEditing} = useInlineEditState(
        canEdit,
        editableValue,
        onSave
            ? (value) => {
                  if (isDescription && !isValidMoneyRequestDescription(StringUtils.removeInvisibleCharacters(value))) {
                      showInlineEditError(translate('iou.error.descriptionTooLong'));
                      return false;
                  }
                  return onSave(getNormalizedValue(value, isDescription));
              }
            : undefined,
        (value, originalValue) => isSameNormalizedValue(value, originalValue, isDescription),
    );

    // Description replaces its single-line preview with a taller editor, so blurring it early can move a sibling pencil before mouse-up.
    // Release preservation when a save starts, so its eventual completion cannot clear the next editor's flag.
    useEffect(() => {
        if (!isDescription || !isEditing || isAwaitingConfirm) {
            return;
        }
        setShouldPreserveEditorFocus(true);
        return () => setShouldPreserveEditorFocus(false);
    }, [isDescription, isEditing, isAwaitingConfirm, setShouldPreserveEditorFocus]);

    return (
        <EditableCell
            canEdit={canEdit}
            isEditing={isEditing}
            onStartEditing={startEditing}
            editContentContainerStyle={isDescription && styles.mv2}
            editContent={
                <MerchantOrDescriptionInput
                    isDescription={isDescription}
                    value={localValue}
                    onChangeText={setLocalValue}
                    onBlur={save}
                    onSubmitEditing={save}
                    onCancel={cancelEditing}
                    autoFocus
                />
            }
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

/**
 * A cell in table edit mode. Its editor stays open and writes to the expense's draft, which the table's Save sends.
 * Unlike EditableCell, it never claims the app-wide editing state, because many drafting cells mount and unmount together and would race it.
 */
function DraftMerchantOrDescriptionCell({merchantOrDescription, isDescription, isMerchantRequired = true, transactionID}: DraftMerchantOrDescriptionCellProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {editableValue} = useEditableValue(merchantOrDescription, isDescription);
    const draft = useExpenseTableEditCellDraft(transactionID, isDescription ? EXPENSE_DRAFT_FIELD.COMMENT : EXPENSE_DRAFT_FIELD.MERCHANT, editableValue, (value, originalValue) =>
        isSameNormalizedValue(value, originalValue, isDescription),
    );
    const [isFocused, setIsFocused] = useState(false);

    // Blur writes nothing to the expense. It only cleans the draft up, or reverts it to the original when it isn't valid.
    const normalizeDraft = () => {
        setIsFocused(false);
        // An untouched cell skips cleanup, so its blur never validates or reports an unchanged value.
        if (draft.value === editableValue) {
            return;
        }
        const value = getNormalizedValue(draft.value, isDescription);
        if (!isDescription && !value) {
            draft.setValue(editableValue);
            return;
        }
        const error = isDescription ? getInlineDescriptionErrorMessage(translate, value) : getInlineMerchantErrorMessage(translate, value, isMerchantRequired);
        showInlineEditError(error);
        draft.setValue(error ? editableValue : value);
    };

    return (
        <View style={[styles.editableCell, isFocused || draft.isChanged ? styles.editableCellFocus : styles.editableCellOpen, isDescription && styles.mv2]}>
            <MerchantOrDescriptionInput
                isDescription={isDescription}
                value={draft.value}
                onChangeText={draft.setValue}
                // Submitting also blurs, and blur already cleans up the draft, so a submit handler would repeat its error toast.
                onBlur={normalizeDraft}
                onFocus={() => setIsFocused(true)}
            />
        </View>
    );
}

function MerchantOrDescriptionCell({
    merchantOrDescription,
    shouldShowTooltip,
    shouldUseNarrowLayout,
    isDescription,
    canEdit,
    onSave,
    draftTransactionID,
    isMerchantRequired,
}: MerchantOrDescriptionCellProps) {
    // Edit mode only opens the cells that could be edited inline. The rest stay read-only.
    if (draftTransactionID && canEdit && onSave) {
        return (
            <DraftMerchantOrDescriptionCell
                // The list recycles rows for other expenses, and the cell's typed text and focus state must not follow along.
                key={draftTransactionID}
                merchantOrDescription={merchantOrDescription}
                isDescription={isDescription}
                isMerchantRequired={isMerchantRequired}
                transactionID={draftTransactionID}
            />
        );
    }
    return (
        <InlineMerchantOrDescriptionCell
            merchantOrDescription={merchantOrDescription}
            shouldShowTooltip={shouldShowTooltip}
            shouldUseNarrowLayout={shouldUseNarrowLayout}
            isDescription={isDescription}
            canEdit={canEdit}
            onSave={onSave}
        />
    );
}

export default MerchantOrDescriptionCell;
