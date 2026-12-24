import AmountFormField from '@components/AmountFormField';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import isHTMLElement from '@libs/isHTMLElement';
import mergeRefs from '@libs/mergeRefs';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {BlurEvent, View} from 'react-native';

import {useEffect, useRef} from 'react';

import type {AmountFormInlineProps} from './types';

import useAmountFormCurrency from './useAmountFormCurrency';

function isContainerWithContains(value: unknown): value is {contains: (node: unknown) => boolean} {
    return typeof value === 'object' && value !== null && 'contains' in value && typeof value.contains === 'function';
}

function isFocusMovingToElement(event: BlurEvent | undefined, target: unknown): boolean {
    const relatedTarget = event?.nativeEvent && 'relatedTarget' in event.nativeEvent ? event.nativeEvent.relatedTarget : null;
    if (!relatedTarget || !target) {
        return false;
    }
    if (relatedTarget === target) {
        return true;
    }
    // Check for contains explicitly because native typecheck does not expose DOM Node methods on HTMLElement.
    return isHTMLElement(target) && isHTMLElement(relatedTarget) && isContainerWithContains(target) && target.contains(relatedTarget);
}

/**
 * FormProvider adapter that renders the amount as a text input inside a form row.
 * It also works without a FormProvider, when the caller passes `value` and `onInputChange` itself.
 */
function AmountFormInline({
    value,
    currency = CONST.CURRENCY.USD,
    amountMaxLength,
    errorText,
    onInputChange,
    onCurrencyButtonPress,
    isCurrencyPickerVisible = false,
    label,
    decimals: decimalsProp,
    hideCurrencySymbol = false,
    shouldShowCurrencyButton = false,
    currencyButtonLabel,
    currencyButtonAccessibilityLabel,
    disabled = false,
    autoFocus,
    onSubmitEditing,
    onFocus,
    onBlur,
    ref,
    numberFormRef,
}: AmountFormInlineProps) {
    const {decimals, symbol} = useAmountFormCurrency(currency, decimalsProp);
    const currencyButtonText = currencyButtonLabel ?? currency;
    const inputRef = useRef<BaseTextInputRef | null>(null);
    const currencyButtonRef = useRef<ComponentRef<typeof View>>(null);
    const isFieldFocusedRef = useRef(false);
    const isOpeningCurrencyPickerRef = useRef(false);
    const clearOpeningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const cancelPendingOpeningReset = () => {
        if (clearOpeningTimerRef.current === null) {
            return;
        }
        clearTimeout(clearOpeningTimerRef.current);
        clearOpeningTimerRef.current = null;
    };

    useEffect(() => cancelPendingOpeningReset, []);

    // Clear the opening flag when the picker closes in case opening it never blurred the input, so the next blur still fires.
    useEffect(() => {
        if (isCurrencyPickerVisible) {
            return;
        }
        cancelPendingOpeningReset();
        isOpeningCurrencyPickerRef.current = false;
    }, [isCurrencyPickerVisible]);

    const markFieldFocused = () => {
        isFieldFocusedRef.current = true;
        cancelPendingOpeningReset();
        isOpeningCurrencyPickerRef.current = false;
    };

    const markInputFocused = () => {
        markFieldFocused();
        onFocus?.();
    };

    // Set the opening flag on press start because Button blurs itself on click before running onPress (for example on Enter or Space).
    const startCurrencyPickerPress = () => {
        cancelPendingOpeningReset();
        if (isFieldFocusedRef.current) {
            isOpeningCurrencyPickerRef.current = true;
        }
    };

    // Defer clearing the flag past the click event that follows mouseup or Space keyup, so a cancelled press does not skip the next real blur.
    const finishCurrencyPickerPress = () => {
        cancelPendingOpeningReset();
        clearOpeningTimerRef.current = setTimeout(() => {
            clearOpeningTimerRef.current = null;
            isOpeningCurrencyPickerRef.current = false;
        }, 0);
    };

    const openCurrencyPicker = () => {
        startCurrencyPickerPress();
        onCurrencyButtonPress?.();
    };

    const notifyFieldBlur = (event: BlurEvent, siblingTarget: unknown) => {
        // Focus moving between the amount input and its currency button stays within the field, so do not report a blur.
        if (isFocusMovingToElement(event, siblingTarget)) {
            return;
        }
        isFieldFocusedRef.current = false;
        // Opening the currency picker moves focus off the field, so skip forwarding blur while the picker is opening or open.
        if (isCurrencyPickerVisible || isOpeningCurrencyPickerRef.current) {
            isOpeningCurrencyPickerRef.current = false;
            return;
        }
        onBlur?.(event);
    };

    return (
        <AmountFormField
            value={value ?? ''}
            onInputChange={onInputChange}
            decimals={decimals}
            maxLength={amountMaxLength}
            errorText={errorText}
            ref={numberFormRef}
        >
            <AmountFormField.Input
                prefixCharacter={hideCurrencySymbol ? '' : symbol}
                accessibilityLabel={label}
                label={label}
                disabled={disabled}
                autoFocus={autoFocus}
                onFocus={markInputFocused}
                onBlur={(event) => notifyFieldBlur(event, currencyButtonRef.current)}
                onSubmitEditing={onSubmitEditing}
                ref={mergeRefs(inputRef, ref)}
            >
                {shouldShowCurrencyButton && !!currencyButtonText && (
                    <AmountFormField.CurrencyPickerButton
                        ref={currencyButtonRef}
                        currency={currencyButtonText}
                        accessibilityLabel={currencyButtonAccessibilityLabel}
                        onFocus={markFieldFocused}
                        onBlur={(event) => notifyFieldBlur(event, inputRef.current)}
                        onPressIn={startCurrencyPickerPress}
                        onPressOut={finishCurrencyPickerPress}
                        onPress={openCurrencyPicker}
                        isDisabled={disabled}
                    />
                )}
            </AmountFormField.Input>
        </AmountFormField>
    );
}

export default AmountFormInline;
export type {AmountFormInlineProps};
