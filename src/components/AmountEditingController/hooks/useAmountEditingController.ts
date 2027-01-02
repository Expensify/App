import type {AmountEditingSelection} from '@components/AmountEditingController/types';
import {normalizeAmountInput, toCanonicalValueDefault, toDisplayTextDefault} from '@components/AmountEditingController/utils';

import useLocalize from '@hooks/useLocalize';

import {replaceAllDigits, stripDecimalsFromAmount, validateAmount} from '@libs/MoneyRequestUtils';

import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState} from 'react';

import useAmountSelection from './useAmountSelection';

type UseAmountEditingControllerParams = {
    value?: string;

    onInputChange?: (value: string) => void;

    /** Called instead of `onInputChange` when the field itself drops the decimals because their number changed, which is not an edit */
    onDecimalsDropped?: (value: string) => void;

    allowNegative?: boolean;

    /** Number of decimal places accepted by the controller. */
    decimals?: number;

    /** Maximum number of integer digits accepted by the controller. */
    maxLength?: number;

    /** Whether to show a new external value. By default only an empty one is, so a recalculated amount can't replace what the user types. */
    shouldFollowExternalValue?: boolean;

    /** Maps canonical values to displayed text. Defaults to identity. */
    toDisplayText?: (canonicalValue: string) => string;

    /** Maps validated text to a canonical value, given the selection the edit replaced. Defaults to identity. */
    toCanonicalValue?: (displayText: string, previousCanonicalValue: string, previousSelection: AmountEditingSelection) => string;
};

/** Runs on mount and whenever `decimals` changes, sanitizing values that exceed the new precision. */
function useDecimalsChangeEffect(decimals: number, sanitizeForDecimals: (decimals: number) => void) {
    const previousDecimals = useRef<number | undefined>(undefined);
    const sanitizeForDecimalsEvent = useEffectEvent(sanitizeForDecimals);

    useEffect(() => {
        if (previousDecimals.current === decimals) {
            return;
        }

        previousDecimals.current = decimals;
        sanitizeForDecimalsEvent(decimals);
    }, [decimals]);
}

/** Owns numeric value, formatting, validation, and commits while delegating caret state to `useAmountSelection`. */
function useAmountEditingController({
    value: externalValueProp,
    onInputChange,
    onDecimalsDropped = onInputChange,
    allowNegative = false,
    decimals = 0,
    maxLength,
    shouldFollowExternalValue = false,
    toDisplayText = toDisplayTextDefault,
    toCanonicalValue = toCanonicalValueDefault,
}: UseAmountEditingControllerParams) {
    const {fromLocaleDigit, toLocaleDigit} = useLocalize();

    const externalValue = externalValueProp ?? '';

    const [currentValue, setCurrentValue] = useState(externalValue);
    const [previousExternalValue, setPreviousExternalValue] = useState(externalValue);

    // Keep the latest committed value available across batched state updates.
    const committedValueRef = useRef(externalValue);

    const formattedNumber = replaceAllDigits(toDisplayText(currentValue), toLocaleDigit);

    const {selection, collapse, reset, syncToEnd, syncAfterEdit, handleKeyPress, rejectEdit, handleNativeSelectionChange, setShouldUpdateSelection} = useAmountSelection({
        displayText: formattedNumber,
    });

    // Reset when the external value is cleared. Other external changes are ignored while editing, unless the caller asked to follow them.
    if (previousExternalValue !== externalValue) {
        setPreviousExternalValue(externalValue);
        if (externalValue === '') {
            setCurrentValue('');
            reset();
        } else if (shouldFollowExternalValue && externalValue !== currentValue) {
            setCurrentValue(externalValue);
            reset(toDisplayText(externalValue).length);
        }
    }

    // Commits a canonical value and returns the previously committed value.
    const applyValue = (nextValue: string, {notify = true, onChange = onInputChange}: {notify?: boolean; onChange?: (value: string) => void} = {}) => {
        const previousValue = committedValueRef.current;

        committedValueRef.current = nextValue;
        setCurrentValue(nextValue);

        if (notify && nextValue !== previousValue) {
            onChange?.(nextValue);
        }

        return previousValue;
    };

    const setNumber = (inputValue: string) => {
        const numberWithLeadingZero = normalizeAmountInput(inputValue, {fromLocaleDigit, allowNegative});

        if (!validateAmount(numberWithLeadingZero, decimals, maxLength, allowNegative)) {
            rejectEdit();
            return;
        }

        // The change event lands before the native selection event, so this is still the selection the edit replaced.
        const nextValue = toCanonicalValue(numberWithLeadingZero, committedValueRef.current, selection);
        const previousValue = applyValue(nextValue);

        syncAfterEdit({previousText: toDisplayText(previousValue), nextText: toDisplayText(nextValue)});
    };

    // Replaces the canonical value without validation or notification and moves the caret to the end.
    const updateNumber = (newNumber: string) => {
        applyValue(newNumber, {notify: false});
        syncToEnd(toDisplayText(newNumber));
    };

    // Commits a canonical value without validation and without moving the caret, notifying the parent by default.
    const setCanonicalValue = (nextValue: string, {notify = true}: {notify?: boolean} = {}) => {
        applyValue(nextValue, {notify});
    };

    // Replaces the selected range with text, or inserts it at the caret.
    const insertAtSelection = (text: string) => {
        setNumber(`${formattedNumber.slice(0, selection.start)}${text}${formattedNumber.slice(selection.end)}`);
    };

    // Deletes the selected range, or the character before the caret when nothing is selected.
    const deleteBackward = () => {
        const isCollapsed = selection.start === selection.end;

        if (isCollapsed && selection.start === 0) {
            return;
        }

        const deleteStart = isCollapsed ? selection.start - 1 : selection.start;
        setNumber(`${formattedNumber.slice(0, deleteStart)}${formattedNumber.slice(selection.end)}`);
    };

    const getNumber = () => committedValueRef.current;

    useLayoutEffect(() => {
        // Keep the ref in sync with external resets, which bypass applyValue.
        committedValueRef.current = currentValue;
    }, [currentValue]);

    useDecimalsChangeEffect(decimals, (newDecimals) => {
        // Empty values and values already valid at the new precision need no update.
        if (currentValue === '' || validateAmount(currentValue, newDecimals, maxLength, allowNegative)) {
            return;
        }

        // Preserve the canonical sign because text conversion treats a full selection as a replacement.
        const nextValue = stripDecimalsFromAmount(currentValue);
        const previousValue = applyValue(nextValue, {onChange: onDecimalsDropped});

        syncAfterEdit({previousText: toDisplayText(previousValue), nextText: toDisplayText(nextValue)});
    });

    return {
        value: currentValue,
        formattedNumber,
        selection,
        setNumber,
        insertAtSelection,
        deleteBackward,
        setCanonicalValue,
        updateNumber,
        getNumber,
        clearSelection: collapse,
        handleSelectionChange: handleNativeSelectionChange,
        handleKeyPress,
        setShouldUpdateSelection,
    };
}

export default useAmountEditingController;
