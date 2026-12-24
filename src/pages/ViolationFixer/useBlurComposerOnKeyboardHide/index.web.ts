import KeyboardUtils from '@src/utils/keyboard';

import {useEffect} from 'react';

import type UseBlurComposerOnKeyboardHide from './types';

// Chrome on Android closes the keyboard on Back without blurring the focused input. The composer would then stay focused
// and keep the footer hidden, so it is blurred once the keyboard is gone, as the native composer is on Android.
const useBlurComposerOnKeyboardHide: UseBlurComposerOnKeyboardHide = (isComposerFocused) => {
    useEffect(() => {
        if (!isComposerFocused) {
            return;
        }
        let wasKeyboardVisible = KeyboardUtils.isKeyboardVisible();
        return KeyboardUtils.subscribeKeyboardVisibilityChange((isKeyboardVisible) => {
            // Only a keyboard that closes counts, since the resizes while it opens still report it as hidden
            if (wasKeyboardVisible && !isKeyboardVisible && document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
            }
            wasKeyboardVisible = isKeyboardVisible;
        });
    }, [isComposerFocused]);
};

export default useBlurComposerOnKeyboardHide;
