import type TextInputAccessibilityResult from './type';

/**
 * Default (iOS) implementation: sets accessibilityValue so VoiceOver announces the entered value on re-focus, unless the
 * value must stay hidden (masked in FullStory or secret), where the field's own value handling is kept.
 * No hidden label element or accessibilityLabelledBy is needed on iOS.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function useTextInputAccessibility(value: string | undefined, _accessibilityLabel: string, shouldHideValue = false): TextInputAccessibilityResult {
    const accessibilityValue = shouldHideValue ? undefined : {text: value ?? ''};
    return {
        accessibilityValue,
        accessibilityLabelledBy: undefined,
        hiddenLabel: null,
    };
}

export default useTextInputAccessibility;
