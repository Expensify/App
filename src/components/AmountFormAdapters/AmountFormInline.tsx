import AmountFormField from '@components/AmountFormField';

import CONST from '@src/CONST';

import {useEffect, useRef} from 'react';

import type {AmountFormInlineProps} from './types';

import useAmountFormCurrency from './useAmountFormCurrency';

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
    const isInputFocusedRef = useRef(false);
    const isOpeningCurrencyPickerRef = useRef(false);

    useEffect(() => {
        if (isCurrencyPickerVisible) {
            return;
        }
        isOpeningCurrencyPickerRef.current = false;
    }, [isCurrencyPickerVisible]);

    const markInputFocused = () => {
        isInputFocusedRef.current = true;
        isOpeningCurrencyPickerRef.current = false;
        onFocus?.();
    };

    const openCurrencyPicker = () => {
        if (isInputFocusedRef.current) {
            isOpeningCurrencyPickerRef.current = true;
        }
        onCurrencyButtonPress?.();
    };

    const notifyBlur: AmountFormInlineProps['onBlur'] = (event) => {
        isInputFocusedRef.current = false;
        // Opening the currency picker moves focus off the amount input, so skip forwarding blur while the picker is opening or open.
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
                onBlur={notifyBlur}
                onSubmitEditing={onSubmitEditing}
                ref={ref}
            >
                {shouldShowCurrencyButton && !!currencyButtonText && (
                    <AmountFormField.CurrencyPickerButton
                        currency={currencyButtonText}
                        accessibilityLabel={currencyButtonAccessibilityLabel}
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
