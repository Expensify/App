import type {AmountEditingKeyPressEvent, AmountEditingRef} from '@components/AmountEditingController/types';
import type {BaseTextInputProps, BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import type {ForwardedRef, ReactNode} from 'react';
import type {StyleProp, TextStyle} from 'react-native';

type AmountFormFieldRef = AmountEditingRef;

type AmountFormFieldProps = {
    /** Canonical value shared by composed primitives; only an empty value resets editing state. */
    value?: string;

    /** Called with the canonical value whenever the user commits an edit. */
    onInputChange?: (value: string) => void;

    /** Called instead of `onInputChange` when the field itself drops the decimals because their number changed, which is not an edit */
    onDecimalsDropped?: (value: string) => void;

    /** Whether negative values are allowed; the canonical value always stores its sign. */
    allowNegative?: boolean;

    /** Number of decimal places accepted by the form. */
    decimals?: number;

    /** Maximum number of integer digits accepted by the form. */
    maxLength?: number;

    /** Whether to show a new `value` that didn't come from the user, for example a stored amount that arrives late */
    shouldFollowExternalValue?: boolean;

    /** Error message rendered by the text input. */
    errorText?: string;

    /** Ref exposing the number editing imperative API. */
    ref?: ForwardedRef<AmountFormFieldRef>;

    /** Composed primitives that consume AmountFormField state and actions through context. */
    children: ReactNode;
};

type AmountFormFieldInputProps = {
    /** Style applied to the amount input. */
    style?: StyleProp<TextStyle>;

    /** Reference to the underlying text input. */
    ref?: ForwardedRef<BaseTextInputRef>;

    /** Callback for keyboard events received by the amount input. */
    onKeyPress?: (event: AmountEditingKeyPressEvent) => void;

    /**
     * Trailing accessories (e.g. `SignFlipButton`, `CurrencyPickerButton`) rendered inside the input border, always after the value.
     * The accessories are hidden while the underlying text input shows its clear button or loading indicator,
     * so exposing those props on this primitive would make the children disappear.
     */
    children?: ReactNode;
} & Pick<
    BaseTextInputProps,
    | 'accessibilityLabel'
    | 'autoFocus'
    | 'contentWidth'
    | 'disabled'
    | 'disableKeyboard'
    | 'keyboardType'
    | 'label'
    | 'onBlur'
    | 'onFocus'
    | 'onSubmitEditing'
    | 'prefixCharacter'
    | 'prefixContainerStyle'
    | 'sentryLabel'
    | 'readOnly'
    | 'shouldApplyPaddingToContainer'
    | 'shouldUseDefaultLineHeightForPrefix'
    | 'submitBehavior'
    | 'testID'
    | 'touchableInputWrapperStyle'
>;

export type {AmountFormFieldRef, AmountFormFieldInputProps, AmountFormFieldProps};
