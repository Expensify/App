import type UseBlurComposerOnKeyboardHide from './types';

// iOS blurs the composer itself when the keyboard closes, and the native composer on Android does it through useBlurOnKeyboardHide
const useBlurComposerOnKeyboardHide: UseBlurComposerOnKeyboardHide = () => {};

export default useBlurComposerOnKeyboardHide;
