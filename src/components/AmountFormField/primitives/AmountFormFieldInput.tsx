import type {AmountEditingKeyPressEvent} from '@components/AmountEditingController';
import {useAmountFormFieldActions, useAmountFormFieldState} from '@components/AmountFormField/context';
import type {AmountFormFieldInputProps} from '@components/AmountFormField/types';
import TextInput from '@components/TextInput';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {TextInputSelectionChangeEvent} from 'react-native';

import {View} from 'react-native';

/** Text input primitive connected to an AmountFormField root. */
function AmountFormFieldInput({
    prefixCharacter = '',
    ref,
    onKeyPress,
    onBlur,
    accessibilityLabel,
    autoFocus,
    contentWidth,
    disabled,
    disableKeyboard,
    keyboardType,
    label,
    onFocus,
    prefixContainerStyle,
    sentryLabel,
    readOnly,
    shouldApplyPaddingToContainer,
    shouldUseDefaultLineHeightForPrefix,
    onSubmitEditing,
    submitBehavior = 'submit',
    testID,
    touchableInputWrapperStyle,
    style,
    children,
}: AmountFormFieldInputProps) {
    const styles = useThemeStyles();
    const {errorText, errorSize, formattedNumber, selection} = useAmountFormFieldState();
    const {handleKeyPress, handleSelectionChange, setNumber} = useAmountFormFieldActions();

    const handleInputKeyPress = (event: AmountEditingKeyPressEvent) => {
        handleKeyPress(event);
        onKeyPress?.(event);
    };

    return (
        <TextInput
            accessibilityLabel={accessibilityLabel}
            sentryLabel={sentryLabel ?? CONST.SENTRY_LABEL.AMOUNT_FORM_FIELD.INPUT}
            // On android autoCapitalize="words" is necessary when keyboardType="decimal-pad" or inputMode="decimal" to prevent input lag.
            // See https://github.com/Expensify/App/issues/51868 for more information
            autoCapitalize="words"
            autoFocus={autoFocus}
            contentWidth={contentWidth}
            disabled={disabled}
            disableKeyboard={disableKeyboard}
            errorText={errorText}
            errorSize={errorSize}
            inputMode={!keyboardType ? CONST.INPUT_MODE.DECIMAL : undefined}
            inputStyle={style}
            keyboardType={keyboardType ?? CONST.KEYBOARD_TYPE.DECIMAL_PAD}
            label={label}
            onBlur={onBlur}
            onChangeText={setNumber}
            onFocus={onFocus}
            onKeyPress={handleInputKeyPress}
            onSelectionChange={(event: TextInputSelectionChangeEvent) => handleSelectionChange(event.nativeEvent.selection.start, event.nativeEvent.selection.end)}
            onSubmitEditing={onSubmitEditing}
            prefixCharacter={prefixCharacter}
            prefixContainerStyle={prefixContainerStyle}
            readOnly={readOnly}
            prefixStyle={styles.colorMuted}
            ref={ref}
            // BaseTextInput only exposes the area inside its border through this prop
            rightHandSideComponent={children ? <View style={[styles.flexRow, styles.gap2, styles.alignItemsCenter]}>{children}</View> : undefined}
            selection={selection}
            shouldApplyPaddingToContainer={shouldApplyPaddingToContainer}
            shouldUseDefaultLineHeightForPrefix={shouldUseDefaultLineHeightForPrefix}
            submitBehavior={submitBehavior}
            testID={testID}
            touchableInputWrapperStyle={touchableInputWrapperStyle}
            value={formattedNumber}
        />
    );
}

export default AmountFormFieldInput;
