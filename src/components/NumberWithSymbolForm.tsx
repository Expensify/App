import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import {useMouseActions} from '@hooks/useMouseContext';
import usePrevious from '@hooks/usePrevious';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileSafari} from '@libs/Browser';
import {canUseTouchScreen as canUseTouchScreenUtil} from '@libs/DeviceCapabilities';
import getElementID from '@libs/getElementID';
import getOperatingSystem from '@libs/getOperatingSystem';
import {
    addLeadingZero,
    handleNegativeAmountFlipping,
    replaceAllDigits,
    replaceCommasWithPeriod,
    stripCommaFromAmount,
    stripDecimalsFromAmount,
    stripSpacesFromAmount,
    validateAmount,
} from '@libs/MoneyRequestUtils';
import shouldIgnoreSelectionWhenUpdatedManually from '@libs/shouldIgnoreSelectionWhenUpdatedManually';

import CONST from '@src/CONST';

import type {ComponentRef, ForwardedRef} from 'react';
import type {KeyboardTypeOptions, StyleProp, TextStyle, ViewStyle} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useImperativeHandle, useRef, useState} from 'react';
import {View} from 'react-native';

import type {AmountTextInputKeyPressEvent} from './AmountTextInput';
import type {BaseTextInputRef} from './TextInput/BaseTextInput/types';
import type {TextInputWithSymbolProps} from './TextInputWithSymbol/types';

import BigNumberPad from './BigNumberPad';
import Button from './Button';
import FormHelpMessage from './FormHelpMessage';
import ScrollView from './ScrollView';
import TextInput from './TextInput';
import isTextInputFocused from './TextInput/BaseTextInput/isTextInputFocused';
import TextInputWithCurrencySymbol from './TextInputWithSymbol';

/** @deprecated Use AmountFormFieldProps or KeypadAmountEditorProps instead. See contributingGuides/NUMBER_WITH_SYMBOL_FORM_MIGRATION.md. */
type NumberWithSymbolFormProps = {
    /** Value to display, should already be formatted */
    value?: string;

    /** Callback to update the value in the FormProvider */
    onInputChange?: (number: string) => void;

    decimals?: number;

    /** Currency of the input */
    currency?: string;

    shouldShowBigNumberPad?: boolean;

    /** Footer to display at the bottom of the form */
    footer?: React.ReactNode;

    numberFormRef?: ForwardedRef<NumberWithSymbolFormRef>;

    /** Error to display at the bottom of the form */
    errorText?: string;

    /** Whether the form should use a standard TextInput as a base */
    displayAsTextInput?: boolean;

    /** Custom label for the TextInput */
    label?: string;

    shouldWrapInputInContainer?: boolean;
    scrollViewStyle?: StyleProp<ViewStyle>;

    /** Style for the outer text-input wrapper, the sibling of the currency symbol. */
    outerContainerStyles?: StyleProp<ViewStyle>;

    /** Whether to refocus the input when clicking on the ScrollView empty space */
    shouldRefocusOnScrollViewClick?: boolean;

    /** Whether the amount is negative */
    isNegative?: boolean;

    /** Function to toggle the amount to negative */
    toggleNegative?: () => void;

    /** Function to clear the negative amount */
    clearNegative?: () => void;

    /** Whether to allow flipping amount (shows flip button and enables toggle mechanism) */
    allowFlippingAmount?: boolean;

    /** Whether to allow direct negative input (for split amounts where value is already negative) */
    allowNegativeInput?: boolean;

    negativeSymbolStyle?: StyleProp<TextStyle>;

    /** Whether to use dynamic font size for the amount input */
    shouldUseDynamicFontSize?: boolean;

    /** Whether the input is disabled or not */
    disabled?: boolean;

    ref?: ForwardedRef<BaseTextInputRef>;
    onSubmitEditing?: () => void;
    keyboardType?: KeyboardTypeOptions;
    shouldShowFlipButton?: boolean;

    /** Whether to show the currency selection button */
    shouldShowCurrencyButton?: boolean;

    /** Extra content rendered at the start of the right-hand side, before the flip and currency buttons. `displayAsTextInput` mode only. */
    leadingRightHandSideComponent?: React.ReactNode;

    onCurrencyButtonPress?: () => void;

    /** Ref to the currency selection button, e.g. so a picker it opens can return focus to it. `displayAsTextInput` mode only. */
    currencyButtonRef?: ForwardedRef<ComponentRef<typeof View>>;

    /**
     * Label on the trailing dropdown button (e.g. currency code). When set, used instead of `currency` so the same control can show a unit or other suffix.
     */
    currencyButtonLabel?: string;

    /** Accessibility label for the trailing dropdown button (defaults to currency-based copy when unset) */
    currencyButtonAccessibilityLabel?: string;

    /**
     * Renders the flip and currency buttons as their icon plus label, without the pill background, so they read as
     * part of the field rather than as controls stacked on top of it. Their tap targets are unchanged.
     * Left off for `AmountFormInline`, whose trailing button (e.g. the Chronos OOO duration unit) is a control on top of a
     * standalone amount input rather than a row inside a form, so it keeps the pill.
     */
    shouldUseBorderlessButtons?: boolean;
} & Omit<TextInputWithSymbolProps, 'formattedAmount' | 'onAmountChange' | 'placeholder' | 'onSelectionChange' | 'onKeyPress' | 'onMouseDown' | 'onMouseUp' | 'containerStyles'>;

/** @deprecated Use AmountFormFieldRef (AmountFormField) or AmountEditingRef (KeypadAmountEditor) instead. See contributingGuides/NUMBER_WITH_SYMBOL_FORM_MIGRATION.md. */
type NumberWithSymbolFormRef = {
    clearSelection: () => void;
    updateNumber: (newNumber: string) => void;
    getNumber: () => string;
};

const canUseTouchScreen = canUseTouchScreenUtil();

/**
 * Returns the new selection object based on the updated number's length
 */
const getNewSelection = (oldSelection: {start: number; end: number}, prevLength: number, newLength: number) => {
    const cursorPosition = oldSelection.end + (newLength - prevLength);
    return {start: cursorPosition, end: cursorPosition};
};

const NUMBER_VIEW_ID = 'numberView';
const NUM_PAD_CONTAINER_VIEW_ID = 'numPadContainerView';
const NUM_PAD_VIEW_ID = 'numPadView';

/**
 * @deprecated Use AmountFormField (for inline fields) or KeypadAmountEditor (for full-screen forms) instead.
 * See contributingGuides/NUMBER_WITH_SYMBOL_FORM_MIGRATION.md.
 *
 * Generic number input form with symbol (currency or unit).
 *
 * Can render either a standard TextInput or a number input with BigNumberPad and symbol interaction.
 * Already handles number decimals and input validation.
 */
function NumberWithSymbolForm({
    value: number,
    symbol = '',
    currency = '',
    symbolPosition = CONST.TEXT_INPUT_SYMBOL_POSITION.PREFIX,
    hideSymbol = false,
    decimals = 0,
    maxLength,
    errorText,
    onInputChange,
    onSymbolButtonPress,
    isSymbolPressable = true,
    shouldShowBigNumberPad = canUseTouchScreen,
    displayAsTextInput = false,
    footer,
    numberFormRef,
    label,
    style,
    containerStyle,
    symbolTextStyle,
    shouldUseDynamicFontSize = false,
    autoGrow = true,
    disableKeyboard = true,
    prefixCharacter = '',
    hideFocusedState = true,
    shouldApplyPaddingToContainer = false,
    shouldUseDefaultLineHeightForPrefix = true,
    shouldWrapInputInContainer = true,
    scrollViewStyle,
    outerContainerStyles,
    shouldRefocusOnScrollViewClick = false,
    isNegative = false,
    allowFlippingAmount = false,
    allowNegativeInput = false,
    negativeSymbolStyle,
    toggleNegative,
    clearNegative,
    ref,
    disabled,
    onSubmitEditing,
    shouldShowFlipButton = false,
    shouldShowCurrencyButton = false,
    leadingRightHandSideComponent,
    onCurrencyButtonPress,
    currencyButtonRef,
    currencyButtonLabel,
    currencyButtonAccessibilityLabel,
    shouldUseBorderlessButtons = false,
    ...props
}: NumberWithSymbolFormProps) {
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'PlusMinus', 'CoinsButton']);
    const isInLandscapeMode = useIsInLandscapeMode();

    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {toLocaleDigit, numberFormat, translate} = useLocalize();
    const flipButtonAccessibilityLabel = `${translate('iou.flip')}, ${translate('iou.amount')}`;

    const textInput = useRef<BaseTextInputRef | null>(null);
    const numberRef = useRef<string | undefined>(undefined);
    const [currentNumber, setCurrentNumber] = useState(typeof number === 'string' ? number : '');

    const [shouldUpdateSelection, setShouldUpdateSelection] = useState(true);

    const isFocused = useIsFocused();
    const wasFocused = usePrevious(isFocused);

    const [selection, setSelection] = useState({
        start: currentNumber.length,
        end: currentNumber.length,
    });

    // When the prop resets to empty, mirror that in internal state so the field doesn't stay stuck at "0.00".
    useEffect(() => {
        if (number !== '') {
            return;
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing internal state to an externally-driven prop reset (Onyx); mirrors the existing pattern in this file
        setCurrentNumber('');
        setSelection({start: 0, end: 0});
    }, [number]);

    const forwardDeletePressedRef = useRef(false);
    // The ref is used to ignore any onSelectionChange event that happens while we are updating the selection manually in setNewNumber
    const willSelectionBeUpdatedManually = useRef(false);

    const currencyOrUnitButtonText = currencyButtonLabel ?? currency;
    const onTrailingDropdownPress = onCurrencyButtonPress ?? onSymbolButtonPress;

    const {setMouseDown, setMouseUp} = useMouseActions();
    const handleMouseDown = (e: React.MouseEvent<Element, MouseEvent>) => {
        e.stopPropagation();
        setMouseDown();
    };
    const handleMouseUp = (e: React.MouseEvent<Element, MouseEvent>) => {
        e.stopPropagation();
        setMouseUp();
    };

    const clearSelection = () => {
        setSelection({start: selection.end, end: selection.end});
    };

    /**
     * Event occurs when a user presses a mouse button over an DOM element.
     */
    const focusTextInput = (event: React.MouseEvent, ids: string[]) => {
        const relatedTargetId = getElementID(event.nativeEvent && 'target' in event.nativeEvent ? event.nativeEvent.target : undefined);
        if (relatedTargetId === undefined || !ids.includes(relatedTargetId)) {
            return;
        }

        event.preventDefault();
        clearSelection();

        if (!textInput.current) {
            return;
        }
        if (!isTextInputFocused(textInput)) {
            textInput.current.focus();
        }
    };

    /**
     * Sets the selection and the number accordingly to the number passed to the input
     * @param newNumber - Changed number from user input
     */
    const setNewNumber = (newNumber: string) => {
        // Remove spaces from the newNumber number because Safari on iOS adds spaces when pasting a copied number
        // More info: https://github.com/Expensify/App/issues/16974
        const newNumberWithoutSpaces = stripSpacesFromAmount(newNumber);
        const rawFinalNumber = newNumberWithoutSpaces.includes('.') ? stripCommaFromAmount(newNumberWithoutSpaces) : replaceCommasWithPeriod(newNumberWithoutSpaces);

        // When allowNegativeInput is true, keep negative sign as-is (for split amounts)
        // When allowFlippingAmount is true, strip the negative sign and call toggleNegative
        const finalNumber = allowNegativeInput ? rawFinalNumber : handleNegativeAmountFlipping(rawFinalNumber, allowFlippingAmount, toggleNegative);

        // Use a shallow copy of selection to trigger setSelection
        // More info: https://github.com/Expensify/App/issues/16385
        if (!validateAmount(finalNumber, decimals, maxLength, allowNegativeInput)) {
            setSelection((prevSelection) => ({...prevSelection}));
            return;
        }

        willSelectionBeUpdatedManually.current = true;
        let hasSelectionBeenSet = false;
        const strippedNumber = stripCommaFromAmount(finalNumber);
        numberRef.current = strippedNumber;
        setCurrentNumber((prevNumber) => {
            const isForwardDelete = prevNumber.length > strippedNumber.length && forwardDeletePressedRef.current;
            if (!hasSelectionBeenSet) {
                hasSelectionBeenSet = true;
                setSelection((prevSelection) => getNewSelection(prevSelection, isForwardDelete ? strippedNumber.length : prevNumber.length, strippedNumber.length));
                willSelectionBeUpdatedManually.current = false;
            }
            return strippedNumber;
        });
        onInputChange?.(strippedNumber);
    };

    /**
     * Set a new number number properly formatted, used for the TextInput
     * @param text - Changed text from user input
     */
    const setFormattedNumber = (text: string) => {
        // Remove spaces from the new number because Safari on iOS adds spaces when pasting a copied number
        // More info: https://github.com/Expensify/App/issues/16974
        const newNumberWithoutSpaces = stripSpacesFromAmount(text);
        // When allowNegativeInput is true, keep negative sign as-is
        const replacedCommasNumber = allowNegativeInput
            ? replaceCommasWithPeriod(newNumberWithoutSpaces)
            : handleNegativeAmountFlipping(replaceCommasWithPeriod(newNumberWithoutSpaces), allowFlippingAmount, toggleNegative);

        const withLeadingZero = addLeadingZero(replacedCommasNumber, allowNegativeInput);

        if (!validateAmount(withLeadingZero, decimals, maxLength, allowNegativeInput)) {
            setSelection((prevSelection) => ({...prevSelection}));
            return;
        }

        const strippedNumber = stripCommaFromAmount(withLeadingZero);
        const isForwardDelete = currentNumber.length > strippedNumber.length && forwardDeletePressedRef.current;

        willSelectionBeUpdatedManually.current = true;
        numberRef.current = strippedNumber;
        setCurrentNumber(strippedNumber);
        setSelection(getNewSelection(selection, isForwardDelete ? strippedNumber.length : currentNumber.length, strippedNumber.length));
        onInputChange?.(strippedNumber);
    };

    // Clears text selection if user visits symbol (currency) selector and comes back
    useEffect(() => {
        if (!isFocused || wasFocused) {
            return;
        }
        clearSelection();
    }, [isFocused, wasFocused, clearSelection]);

    // Modifies the number to match changed decimals.
    useEffect(() => {
        // If the field is intentionally empty (e.g. new manual expense flow before the user enters an amount)
        // or the current number is already valid for the new decimal count, nothing to do.
        if (number === '' || validateAmount(currentNumber, decimals, maxLength, allowNegativeInput || allowFlippingAmount)) {
            return;
        }

        // If the number doesn't support decimals, we can strip the decimals
        setNewNumber(stripDecimalsFromAmount(currentNumber));

        // we want to update only when decimals change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [decimals]);

    /**
     * Update number with number or Backspace pressed for BigNumberPad.
     * Validate new number with decimal number regex up to 6 digits and 2 decimal digit to enable Next button
     */
    const updateValueNumberPad = (key: string) => {
        if (shouldUpdateSelection && !isTextInputFocused(textInput)) {
            textInput.current?.focus();
        }
        // Backspace button is pressed
        if (key === '<' || key === 'Backspace') {
            if (currentNumber.length > 0) {
                const selectionStart = selection.start === selection.end ? selection.start - 1 : selection.start;
                const newNumber = `${currentNumber.substring(0, selectionStart)}${currentNumber.substring(selection.end)}`;
                setNewNumber(addLeadingZero(newNumber, allowNegativeInput));
            }
            return;
        }
        const newNumber = addLeadingZero(`${currentNumber.substring(0, selection.start)}${key}${currentNumber.substring(selection.end)}`, allowNegativeInput);
        setNewNumber(newNumber);
    };

    /**
     * Update long press number, to remove items pressing on <
     *
     * @param value - Changed text from user input
     */
    const updateLongPressHandlerState = (value: boolean) => {
        setShouldUpdateSelection(!value);
        if (!value && !isTextInputFocused(textInput)) {
            textInput.current?.focus();
        }
    };

    /**
     * Input handler to check for a forward-delete key (or keyboard shortcut) press.
     */
    const textInputKeyPress = (event: AmountTextInputKeyPressEvent) => {
        const key = event.nativeEvent.key.toLowerCase();

        const hasInputValue = !!textInput.current && 'value' in textInput.current && !!textInput.current.value;
        if (!hasInputValue && key === 'backspace' && isNegative) {
            clearNegative?.();
        }

        if (isMobileSafari() && key === CONST.PLATFORM_SPECIFIC_KEYS.CTRL.DEFAULT) {
            // Optimistically anticipate forward-delete on iOS Safari (in cases where the Mac Accessibility keyboard is being
            // used for input). If the Control-D shortcut doesn't get sent, the ref will still be reset on the next key press.
            forwardDeletePressedRef.current = true;
            return;
        }
        // Control-D on Mac is a keyboard shortcut for forward-delete. See https://support.apple.com/en-us/HT201236 for Mac keyboard shortcuts.
        // Also check for the keyboard shortcut on iOS in cases where a hardware keyboard may be connected to the device.
        const operatingSystem = getOperatingSystem() as string | null;
        const allowedOS: string[] = [CONST.OS.MAC_OS, CONST.OS.IOS];
        forwardDeletePressedRef.current = key === 'delete' || (allowedOS.includes(operatingSystem ?? '') && !!event.nativeEvent.ctrlKey && key === 'd');
    };

    useImperativeHandle(numberFormRef, () => ({
        clearSelection,
        updateNumber: (newNumber: string) => {
            const updatedNumber = handleNegativeAmountFlipping(newNumber, allowFlippingAmount, toggleNegative);

            setCurrentNumber(updatedNumber);
            setSelection({start: updatedNumber.length, end: updatedNumber.length});
        },
        getNumber: () => currentNumber,
    }));

    const formattedNumber = replaceAllDigits(currentNumber, toLocaleDigit);

    const handleSelectionChange = (selectionStart: number, selectionEnd: number) => {
        if (shouldIgnoreSelectionWhenUpdatedManually && willSelectionBeUpdatedManually.current) {
            willSelectionBeUpdatedManually.current = false;
            return;
        }
        if (!shouldUpdateSelection) {
            return;
        }
        // When the number is updated in setNewNumber on iOS, in onSelectionChange formattedNumber stores the number before the update. Using numberRef allows us to read the updated number
        const maxSelection = numberRef.current?.length ?? formattedNumber.length;
        numberRef.current = undefined;
        const start = Math.min(selectionStart, maxSelection);
        const end = Math.min(selectionEnd, maxSelection);
        setSelection({start, end});
    };

    // Calculate dynamic font size based on the total length of the amount display
    const totalLength = formattedNumber.length + (hideSymbol ? 0 : symbol.length) + (isNegative ? 1 : 0);
    const dynamicAmountStyle = StyleUtils.getAmountInputFontSize(totalLength);

    /**
     * Handles pressing the flip button (+/-) to toggle negative sign
     * Only available in displayAsTextInput mode for manual expense flow
     */
    const handleFlipPress = () => {
        // Toggle the minus sign prefix in the value
        const isRemovingSign = currentNumber.startsWith('-');
        const newValue = isRemovingSign ? currentNumber.slice(1) : `-${currentNumber}`;
        // Guard the manual selection update the same way setNewNumber/setFormattedNumber do: on native the
        // controlled TextInput can emit onSelectionChange with the stale selection while the value update is
        // applied, which would write the old cursor position back and undo the shift below. numberRef lets
        // handleSelectionChange read the updated value length when computing maxSelection.
        willSelectionBeUpdatedManually.current = true;
        numberRef.current = newValue;
        setCurrentNumber(newValue);
        // Shift the cursor by the length of the toggled sign so it stays in the same logical position
        // relative to the digits (e.g. on an empty field {0,0} -> {1,1}, placing the cursor after the "-").
        // Without this the cursor stays before the "-", so typing produces an invalid string like "5-" that
        // validateAmount rejects, making the entered number disappear.
        const offset = isRemovingSign ? -1 : 1;
        setSelection((prevSelection) => ({
            start: Math.max(prevSelection.start + offset, 0),
            end: Math.max(prevSelection.end + offset, 0),
        }));
        onInputChange?.(newValue);
    };

    // Borderless buttons read as part of the field rather than as controls on top of it, so their labels take the
    // supporting text color instead of the button's own, matching the icons beside them.
    const borderlessButtonTextStyle = shouldUseBorderlessButtons ? styles.textSupporting : undefined;

    /**
     * Creates the right-hand side component for text input mode
     * Renders flip (+/-) button and/or currency selection button when enabled
     * Only shown when clear button is not visible (see TextInput conditional rendering)
     */
    const textInputRightHandSideComponent = (
        <View style={[styles.flexRow, styles.gap2, styles.alignItemsCenter]}>
            {leadingRightHandSideComponent}
            {shouldShowFlipButton && allowNegativeInput && canUseTouchScreen && (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.FLIP_BUTTON}
                    size={CONST.BUTTON_SIZE.SMALL}
                    innerStyles={shouldUseBorderlessButtons ? styles.bgTransparent : undefined}
                    // `innerStyles` never reaches the hover style `Button` layers on top, so the pill the
                    // borderless treatment removes would come back under the cursor without this.
                    hoverStyles={shouldUseBorderlessButtons ? styles.bgTransparent : undefined}
                    onPress={handleFlipPress}
                    onMouseDown={(e) => e.preventDefault()}
                    contentContainerStyle={styles.justifyContentCenter}
                    accessibilityLabel={flipButtonAccessibilityLabel}
                    isDisabled={disabled}
                >
                    <Button.Icon
                        src={icons.PlusMinus}
                        accessibilityLabel={translate('iou.flip')}
                    />
                    <Button.Text style={borderlessButtonTextStyle}>{translate('iou.flip')}</Button.Text>
                </Button>
            )}
            {shouldShowCurrencyButton && !!currencyOrUnitButtonText && (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.CURRENCY_BUTTON}
                    ref={currencyButtonRef}
                    size={CONST.BUTTON_SIZE.SMALL}
                    innerStyles={shouldUseBorderlessButtons ? styles.bgTransparent : undefined}
                    // `innerStyles` never reaches the hover style `Button` layers on top, so the pill the
                    // borderless treatment removes would come back under the cursor without this.
                    hoverStyles={shouldUseBorderlessButtons ? styles.bgTransparent : undefined}
                    onPress={onTrailingDropdownPress}
                    // Keep the press from blurring the input. Callers that only reveal these buttons while the
                    // field is focused would otherwise unmount this one before the press lands, leaving the
                    // currency unreachable until an amount is typed.
                    onMouseDown={(e) => e.preventDefault()}
                    contentContainerStyle={styles.justifyContentCenter}
                    accessibilityLabel={currencyButtonAccessibilityLabel ?? `${translate('common.selectCurrency')}, ${currencyOrUnitButtonText}`}
                    isDisabled={disabled}
                >
                    <Button.Icon
                        src={icons.CoinsButton}
                        accessibilityLabel={translate('common.currency')}
                    />
                    <Button.Text style={borderlessButtonTextStyle}>{currencyOrUnitButtonText}</Button.Text>
                </Button>
            )}
        </View>
    );

    if (displayAsTextInput) {
        return (
            <TextInput
                label={label}
                sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.INPUT}
                accessibilityLabel={props.accessibilityLabel ?? label}
                value={formattedNumber}
                onChangeText={setFormattedNumber}
                selection={selection}
                onSelectionChange={(e) => handleSelectionChange(e.nativeEvent.selection.start, e.nativeEvent.selection.end)}
                ref={(newRef: BaseTextInputRef | null) => {
                    if (typeof ref === 'function') {
                        ref(newRef);
                    } else if (ref && 'current' in ref) {
                        // eslint-disable-next-line no-param-reassign
                        ref.current = newRef;
                    }
                    textInput.current = newRef;
                }}
                disabled={disabled}
                readOnly={props.readOnly}
                prefixCharacter={hideSymbol ? '' : symbol}
                prefixStyle={styles.colorMuted}
                keyboardType={props.keyboardType ?? CONST.KEYBOARD_TYPE.DECIMAL_PAD}
                // On android autoCapitalize="words" is necessary when keyboardType="decimal-pad" or inputMode="decimal" to prevent input lag.
                // See https://github.com/Expensify/App/issues/51868 for more information
                autoCapitalize="words"
                inputMode={!props.keyboardType ? CONST.INPUT_MODE.DECIMAL : undefined}
                errorText={errorText}
                style={style}
                autoFocus={props.autoFocus}
                autoGrowExtraSpace={props.autoGrowExtraSpace}
                autoGrowMarginSide={props.autoGrowMarginSide}
                onSubmitEditing={onSubmitEditing}
                onFocus={props.onFocus}
                onBlur={props.onBlur}
                testID={props.testID}
                rightHandSideComponent={shouldShowCurrencyButton || shouldShowFlipButton || !!leadingRightHandSideComponent ? textInputRightHandSideComponent : undefined}
            />
        );
    }

    const textInputComponent = (
        <TextInputWithCurrencySymbol
            formattedAmount={formattedNumber}
            onChangeAmount={setNewNumber}
            onSymbolButtonPress={onSymbolButtonPress}
            placeholder={numberFormat(0)}
            ref={(newRef: BaseTextInputRef | null) => {
                if (typeof ref === 'function') {
                    ref(newRef);
                } else if (ref && 'current' in ref) {
                    // eslint-disable-next-line no-param-reassign
                    ref.current = newRef;
                }
                textInput.current = newRef;
            }}
            disabled={disabled}
            readOnly={props.readOnly}
            symbol={symbol}
            hideSymbol={hideSymbol}
            symbolPosition={symbolPosition}
            selection={selection}
            onSelectionChange={handleSelectionChange}
            onKeyPress={textInputKeyPress}
            isSymbolPressable={isSymbolPressable && !shouldWrapInputInContainer}
            symbolTextStyle={[symbolTextStyle, shouldUseDynamicFontSize ? dynamicAmountStyle : undefined]}
            style={[style, shouldUseDynamicFontSize ? dynamicAmountStyle : undefined]}
            containerStyle={containerStyle}
            containerStyles={outerContainerStyles}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            autoFocus={props.autoFocus}
            autoGrow={autoGrow}
            disableKeyboard={disableKeyboard}
            prefixCharacter={prefixCharacter}
            hideFocusedState={hideFocusedState}
            shouldApplyPaddingToContainer={shouldApplyPaddingToContainer}
            shouldUseDefaultLineHeightForPrefix={shouldUseDefaultLineHeightForPrefix}
            autoGrowExtraSpace={props.autoGrowExtraSpace}
            autoGrowMarginSide={props.autoGrowMarginSide}
            contentWidth={props.contentWidth}
            onPress={props.onPress}
            onBlur={props.onBlur}
            submitBehavior={props.submitBehavior}
            testID={props.testID}
            prefixStyle={props.prefixStyle}
            prefixContainerStyle={props.prefixContainerStyle}
            touchableInputWrapperStyle={props.touchableInputWrapperStyle}
            isNegative={isNegative}
            negativeSymbolStyle={negativeSymbolStyle}
            toggleNegative={toggleNegative}
            onFocus={props.onFocus}
            accessibilityLabel={props.accessibilityLabel}
            keyboardType={props.keyboardType}
            shouldAllowFocusInLandscapeMode
        />
    );

    if (isInLandscapeMode) {
        return (
            <>
                <ScrollView
                    contentContainerStyle={[styles.flexGrow1, styles.flexRow]}
                    style={[styles.flex1, styles.ph5]}
                >
                    <View style={[styles.justifyContentCenter, styles.alignItemsCenter, styles.numberWithSymbolFormInputContainerLandscape]}>
                        <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentCenter]}>{textInputComponent}</View>
                        <View style={[styles.flexRow, styles.justifyContentCenter, styles.gap2]}>
                            {isSymbolPressable && (
                                <Button
                                    sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.CURRENCY_BUTTON}
                                    size={CONST.BUTTON_SIZE.SMALL}
                                    onPress={onSymbolButtonPress}
                                    style={styles.minWidth18}
                                    contentContainerStyle={styles.justifyContentCenter}
                                    accessibilityLabel={`${translate('common.selectCurrency')}, ${currency}`}
                                >
                                    <Button.Icon
                                        src={icons.CoinsButton}
                                        accessibilityLabel={translate('common.currency')}
                                    />
                                    <Button.Text>{currency}</Button.Text>
                                </Button>
                            )}
                            {allowFlippingAmount && (
                                <Button
                                    sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.FLIP_BUTTON}
                                    size={CONST.BUTTON_SIZE.SMALL}
                                    onPress={toggleNegative}
                                    style={styles.minWidth18}
                                    contentContainerStyle={styles.justifyContentCenter}
                                    accessibilityLabel={flipButtonAccessibilityLabel}
                                >
                                    <Button.Icon
                                        src={icons.PlusMinus}
                                        accessibilityLabel={translate('iou.flip')}
                                    />
                                    <Button.Text>{translate('iou.flip')}</Button.Text>
                                </Button>
                            )}
                        </View>
                        {!!errorText && (
                            <FormHelpMessage
                                style={[styles.ph5, styles.w100]}
                                isError
                                message={errorText}
                            />
                        )}
                    </View>

                    {shouldShowBigNumberPad ? (
                        <View
                            style={[styles.flex1, styles.justifyContentCenter]}
                            id={NUM_PAD_CONTAINER_VIEW_ID}
                        >
                            {shouldShowBigNumberPad ? (
                                <BigNumberPad
                                    id={NUM_PAD_VIEW_ID}
                                    numberPressed={updateValueNumberPad}
                                    longPressHandlerStateChanged={updateLongPressHandlerState}
                                />
                            ) : null}
                        </View>
                    ) : null}
                </ScrollView>

                {!!footer && <View style={[styles.w100, styles.justifyContentEnd, styles.pageWrapper, styles.pt0]}>{footer}</View>}
            </>
        );
    }

    return (
        <ScrollView
            contentContainerStyle={[styles.flexGrow1, scrollViewStyle]}
            style={[
                !shouldWrapInputInContainer && styles.flexGrow0,
                // Hide pointer cursor when refocus feature is enabled (empty space shouldn't look clickable)
                shouldRefocusOnScrollViewClick && styles.cursorAuto,
            ]}
            onMouseDown={(e) => {
                if (!shouldRefocusOnScrollViewClick) {
                    return;
                }
                e.preventDefault();
                e.stopPropagation();
                textInput.current?.focus();
            }}
        >
            {shouldWrapInputInContainer ? (
                <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                    <View
                        id={NUMBER_VIEW_ID}
                        onMouseDown={(event) => focusTextInput(event, [NUMBER_VIEW_ID])}
                        style={[styles.flex1, styles.w100, styles.alignItemsCenter, styles.justifyContentCenter]}
                    >
                        <View style={[styles.flexRow, styles.moneyRequestAmountContainer, styles.alignItemsCenter, styles.justifyContentCenter]}>{textInputComponent}</View>
                        {isSymbolPressable && !!currency && !canUseTouchScreen && (
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.CURRENCY_BUTTON}
                                size={CONST.BUTTON_SIZE.SMALL}
                                onPress={onSymbolButtonPress}
                                style={styles.minWidth18}
                                contentContainerStyle={styles.justifyContentCenter}
                                accessibilityLabel={`${translate('common.selectCurrency')}, ${currency}`}
                            >
                                <Button.Icon
                                    src={icons.CoinsButton}
                                    accessibilityLabel={translate('common.currency')}
                                />
                                <Button.Text>{currency}</Button.Text>
                            </Button>
                        )}
                        {!!errorText && (
                            <FormHelpMessage
                                style={[styles.pAbsolute, styles.b0, shouldShowBigNumberPad ? styles.mb5 : styles.mb3, styles.ph5, styles.w100]}
                                isError
                                message={errorText}
                            />
                        )}
                    </View>
                </View>
            ) : (
                textInputComponent
            )}

            <View style={[styles.flexRow, styles.justifyContentCenter, shouldShowBigNumberPad ? styles.mb2 : styles.mb0, styles.gap2]}>
                {isSymbolPressable && canUseTouchScreen && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.CURRENCY_BUTTON}
                        size={CONST.BUTTON_SIZE.SMALL}
                        onPress={onSymbolButtonPress}
                        style={styles.minWidth18}
                        contentContainerStyle={styles.justifyContentCenter}
                        accessibilityLabel={`${translate('common.selectCurrency')}, ${currency}`}
                    >
                        <Button.Icon
                            src={icons.CoinsButton}
                            accessibilityLabel={translate('common.currency')}
                        />
                        <Button.Text>{currency}</Button.Text>
                    </Button>
                )}
                {allowFlippingAmount && canUseTouchScreen && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.NUMBER_WITH_SYMBOL_FORM.FLIP_BUTTON}
                        size={CONST.BUTTON_SIZE.SMALL}
                        onPress={toggleNegative}
                        style={styles.minWidth18}
                        contentContainerStyle={styles.justifyContentCenter}
                        accessibilityLabel={flipButtonAccessibilityLabel}
                    >
                        <Button.Icon
                            src={icons.PlusMinus}
                            accessibilityLabel={translate('iou.flip')}
                        />
                        <Button.Text>{translate('iou.flip')}</Button.Text>
                    </Button>
                )}
            </View>

            {shouldShowBigNumberPad || !!footer ? (
                <View
                    onMouseDown={(event) => focusTextInput(event, [NUM_PAD_CONTAINER_VIEW_ID, NUM_PAD_VIEW_ID])}
                    style={[styles.w100, styles.justifyContentEnd, styles.pageWrapper, styles.pt0]}
                    id={NUM_PAD_CONTAINER_VIEW_ID}
                >
                    {shouldShowBigNumberPad ? (
                        <BigNumberPad
                            id={NUM_PAD_VIEW_ID}
                            numberPressed={updateValueNumberPad}
                            longPressHandlerStateChanged={updateLongPressHandlerState}
                        />
                    ) : null}
                    {footer}
                </View>
            ) : null}
        </ScrollView>
    );
}

export default NumberWithSymbolForm;
export type {NumberWithSymbolFormProps, NumberWithSymbolFormRef};
