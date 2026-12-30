/**
 * Generic inline number editing cell for tables. Same role as InlineTextEditCell, but the
 * editor is NumberWithSymbolForm so currency amounts and rates share focus, Escape, and save
 * wiring instead of copying it per table.
 *
 * Callers convert to a frontend numeric string before passing `value`. Invalid values are
 * handled by onSave, which no-ops on rejection. The cell then reverts to the original value.
 * A promise keeps the typed value on screen until the confirm modal closes. Cancelling that modal
 * closes the editor. A synchronous false leaves the editor open with the typed value.
 */
import NumberWithSymbolForm from '@components/NumberWithSymbolForm';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import TextWithTooltip from '@components/TextWithTooltip';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLocalizedCurrencySymbol, hasSpaceBetweenSymbolAndAmount} from '@libs/CurrencyUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React, {useRef} from 'react';
import {View} from 'react-native';

import type {EditableProps} from './types';

import EditableCell from './EditableCell';
import useInlineEditState from './useInlineEditState';

// A cell with `children` has to choose whether to keep room for the edit button, which sits at a left-aligned cell's trailing edge and can cover them.
type TrailingContentProps =
    | {
          children?: never;
          shouldReserveEditButtonClearance?: never;
      }
    | {
          /** Rendered right after the display text (like an icon), so it stays next to the value instead of at the cell's edge. Hidden while editing. */
          children: ReactNode;

          /** Pass true when `children` sit next to the edit button in a left-aligned cell, or it covers them. Keep it fixed while shown, or the row shifts. */
          shouldReserveEditButtonClearance: boolean;
      };

type InlineNumberEditCellProps = {
    /** Frontend numeric string used as the initial edit buffer. Conversion stays at the call site. */
    value: string;

    currency: string;

    /** Formatted display string (includes the currency symbol). Differs from `value`, which is the editable number only. */
    displayText: string;

    accessibilityLabel: string;

    /** NumberWithSymbolForm decimal places. Omit to use its default of 0. */
    decimals?: number;

    /** Lets the user type a leading minus. */
    allowNegativeInput?: boolean;

    /**
     * Defaults to right, with the pencil on the left so it does not cover the number.
     * Pass left to keep the pencil on the right.
     */
    textAlign?: 'left' | 'right';

    /** Defaults to Number() comparison so "1.00" and "1" are treated as unchanged. */
    isEqual?: (newValue: string, originalValue: string) => boolean;
} & EditableProps<string> &
    TrailingContentProps;

const areNumericValuesEqual = (newValue: string, originalValue: string) => Number(newValue) === Number(originalValue);

function InlineNumberEditCell({
    value,
    currency,
    displayText,
    accessibilityLabel,
    decimals,
    allowNegativeInput = false,
    textAlign = 'right',
    isEqual = areNumericValuesEqual,
    children,
    shouldReserveEditButtonClearance,
    canEdit,
    onSave,
}: InlineNumberEditCellProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {preferredLocale} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const inputRef = useRef<BaseTextInputRef | null>(null);
    const isRightAligned = textAlign === 'right';

    const refocusInput = () => {
        inputRef.current?.focus();
    };

    const {isEditing, isAwaitingConfirm, setLocalValue, startEditing, save, cancelEditing} = useInlineEditState(canEdit, value, onSave, isEqual, refocusInput);
    const hasSymbolSpaceInPreview = hasSpaceBetweenSymbolAndAmount(preferredLocale, currency, getCurrencyDecimals);

    const focusOnMount = (ref: BaseTextInputRef | null) => {
        inputRef.current = ref;
        ref?.focus();
    };

    const handleEscape = () => {
        cancelEditing();
        inputRef.current?.blur();
    };

    // The confirm modal handles Escape while it is open. This shortcut would otherwise cancel the edit underneath it.
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ESCAPE, handleEscape, {captureOnInputs: true, isActive: isEditing && !isAwaitingConfirm});

    const displayTextElement = (
        <TextWithTooltip
            shouldShowTooltip
            numberOfLines={1}
            text={displayText}
            style={[styles.lh16, styles.optionDisplayName, styles.pre, styles.flexShrink1, isRightAligned && styles.textAlignRight]}
        />
    );

    return (
        <EditableCell
            canEdit={canEdit}
            isEditing={isEditing}
            onStartEditing={startEditing}
            editIconPosition={isRightAligned ? 'left' : 'right'}
            accessibilityLabel={[accessibilityLabel, displayText].filter(Boolean).join(', ')}
            editContent={
                <NumberWithSymbolForm
                    ref={focusOnMount}
                    value={value}
                    decimals={decimals}
                    currency={currency}
                    symbol={getLocalizedCurrencySymbol(preferredLocale, currency) ?? ''}
                    symbolPosition={CONST.TEXT_INPUT_SYMBOL_POSITION.PREFIX}
                    isSymbolPressable={false}
                    allowNegativeInput={allowNegativeInput}
                    disableKeyboard={false}
                    shouldShowBigNumberPad={false}
                    shouldWrapInputInContainer={false}
                    shouldApplyPaddingToContainer={false}
                    shouldRefocusOnScrollViewClick
                    hideFocusedState
                    // A left-aligned amount grows into the cell. Measuring that width after paint makes each new digit jump, so the field fills the cell instead.
                    autoGrow={isRightAligned}
                    onInputChange={setLocalValue}
                    onBlur={save}
                    onSubmitEditing={save}
                    accessibilityLabel={accessibilityLabel}
                    style={[styles.lh16, styles.optionDisplayName, styles.pr0, !isRightAligned && styles.flex1, isRightAligned && styles.textAlignRight]}
                    containerStyle={[styles.editableCellInputStyle]}
                    outerContainerStyles={!isRightAligned ? [styles.flex1, styles.mnw0] : undefined}
                    touchableInputWrapperStyle={styles.editableCellInputStyle}
                    scrollViewStyle={[styles.flexRow, styles.alignItemsCenter, !isRightAligned && styles.w100, isRightAligned && styles.justifyContentEnd]}
                    symbolTextStyle={[styles.editableCellSymbolStyle, hasSymbolSpaceInPreview && styles.pr1]}
                />
            }
        >
            {children ? (
                // Keeps room for the trailing edit button even while it is hidden, so hover doesn't shift the row
                <View
                    style={[
                        styles.flexRow,
                        styles.alignItemsCenter,
                        styles.gap2,
                        isRightAligned && styles.justifyContentEnd,
                        !isRightAligned && shouldReserveEditButtonClearance && StyleUtils.getPaddingRight(variables.editableCellEditButtonClearance),
                    ]}
                >
                    {displayTextElement}
                    {children}
                </View>
            ) : (
                displayTextElement
            )}
        </EditableCell>
    );
}

export default InlineNumberEditCell;
