import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';

import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

/**
 * In mobile landscape the Android keyboard leaves too little room for the composer and the report list together. When another
 * input has the keyboard, like an expense's inline amount, the composer has to go so that the list keeps the space to
 * show that input. It goes as the keyboard starts to open: while the keyboard animates, a list left with no height makes
 * Android take the focus away from the input.
 */
function useShouldHideComposerBehindKeyboard(): boolean {
    const isLandscapeKeyboardActive = useShouldFooterBeInsideList();
    return isLandscapeKeyboardActive && !ReportActionComposeFocusManager.isFocused();
}

export default useShouldHideComposerBehindKeyboard;
