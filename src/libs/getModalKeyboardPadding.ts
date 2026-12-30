import type {ModalBottomInsetParams} from './getModalBottomInset';

import getModalBottomInset from './getModalBottomInset';

type ModalKeyboardPaddingParams = ModalBottomInsetParams & {
    /** Keyboard height reported by react-native-keyboard-controller, measured from the bottom of the screen */
    keyboardHeight: number;
};

/**
 * Bottom padding that keeps a bottom-docked modal sheet above the keyboard.
 * Without edge-to-edge (HybridApp) the modal stops above the navigation bar while the keyboard height counts from the screen bottom, so that overlap is not padded again.
 */
function getModalKeyboardPadding({keyboardHeight, frameHeight, windowHeight, safeAreaPaddingTop, safeAreaPaddingBottom}: ModalKeyboardPaddingParams): number {
    'worklet';

    const modalBottomInset = getModalBottomInset({frameHeight, windowHeight, safeAreaPaddingTop, safeAreaPaddingBottom});
    return Math.max(safeAreaPaddingBottom, keyboardHeight - modalBottomInset);
}

export default getModalKeyboardPadding;
