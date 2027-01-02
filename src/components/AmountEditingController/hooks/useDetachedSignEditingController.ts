import {getMagnitude, restoreSign} from '@components/AmountEditingController/signedMagnitude';
import type {AmountEditingKeyPressEvent, AmountEditingSelection} from '@components/AmountEditingController/types';

import useAmountEditingController from './useAmountEditingController';

type UseDetachedSignEditingControllerParams = {
    /** Canonical signed value. Only an empty value resets editing state, unless `shouldFollowExternalValue` is set. */
    value?: string;

    /** Called with the canonical signed value when an edit commits. */
    onInputChange?: (value: string) => void;

    /** Called instead of `onInputChange` when the field itself drops the decimals because their number changed, which is not an edit */
    onDecimalsDropped?: (value: string) => void;

    /** Whether negative values are allowed. The canonical value always stores its sign. */
    allowNegative?: boolean;

    /** Number of decimal places accepted by the controller. */
    decimals?: number;

    /** Maximum number of integer digits accepted by the controller. */
    maxLength?: number;

    /** Whether to show a new `value` that didn't come from the user */
    shouldFollowExternalValue?: boolean;
};

/**
 * Editing controller for inputs that display only the magnitude while the sign is rendered outside them. The canonical
 * value keeps its sign: typing a minus toggles it, pasting a signed number sets it, replacing the whole number clears it,
 * and backspace at the start of the magnitude removes it.
 */
function useDetachedSignEditingController({
    value,
    onInputChange,
    onDecimalsDropped,
    allowNegative = false,
    decimals,
    maxLength,
    shouldFollowExternalValue,
}: UseDetachedSignEditingControllerParams) {
    const toDisplayText = (canonicalValue: string) => (allowNegative ? getMagnitude(canonicalValue) : canonicalValue);

    const toCanonicalValue = (displayText: string, previousCanonicalValue: string, previousSelection: AmountEditingSelection) =>
        allowNegative ? restoreSign(displayText, previousCanonicalValue, previousSelection) : displayText;

    const controller = useAmountEditingController({value, onInputChange, onDecimalsDropped, allowNegative, decimals, maxLength, shouldFollowExternalValue, toDisplayText, toCanonicalValue});

    const isNegative = allowNegative && controller.value.startsWith('-');

    const toggleSign = () => {
        if (!allowNegative) {
            return;
        }

        const currentValue = controller.getNumber();
        controller.setCanonicalValue(currentValue.startsWith('-') ? currentValue.slice(1) : `-${currentValue}`);
    };

    const clearSign = () => {
        const currentValue = controller.getNumber();
        if (!currentValue.startsWith('-')) {
            return;
        }

        controller.setCanonicalValue(currentValue.slice(1));
    };

    // The sign sits before the magnitude, so backspace with nothing before the caret deletes the sign instead
    const deleteSignBeforeCaret = () => {
        const isCaretAtStart = controller.selection.start === 0 && controller.selection.end === 0;

        if ((!controller.formattedNumber || isCaretAtStart) && isNegative) {
            clearSign();
            return true;
        }

        return false;
    };

    // The pad deletes through this, so the sign goes first
    const deleteBackward = () => {
        if (deleteSignBeforeCaret()) {
            return;
        }

        controller.deleteBackward();
    };

    const handleKeyPress = (event: AmountEditingKeyPressEvent) => {
        const key = event.nativeEvent.key;

        if (typeof key === 'string' && key.toLowerCase() === 'backspace') {
            deleteSignBeforeCaret();
        }

        controller.handleKeyPress(event);
    };

    return {
        ...controller,
        isNegative,
        toggleSign,
        deleteBackward,
        handleKeyPress,
    };
}

export default useDetachedSignEditingController;
