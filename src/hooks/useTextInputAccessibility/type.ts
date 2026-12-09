import type {ReactNode} from 'react';

type TextInputAccessibilityResult = {
    accessibilityValue: {text: string} | undefined;

    /** The accessibilityLabelledBy prop for the TextInput, defined on Android only */
    accessibilityLabelledBy: string | undefined;

    /** A hidden label element to render before the TextInput (Android only) */
    hiddenLabel: ReactNode;
};

/**
 * Returns the accessibility props, and the hidden label when the platform needs one, that make a screen reader announce a text input's label and value.
 *
 * @param value - The input's text, which becomes its accessibility value
 * @param accessibilityLabel - The label to announce for the input
 * @param shouldHideValue - Whether to leave the text out of the accessibility value, for a masked or secret field
 */
type UseTextInputAccessibility = (value: string | undefined, accessibilityLabel: string, shouldHideValue?: boolean) => TextInputAccessibilityResult;

export type {TextInputAccessibilityResult, UseTextInputAccessibility};
