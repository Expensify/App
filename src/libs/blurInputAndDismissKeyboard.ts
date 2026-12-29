import {Keyboard} from 'react-native';

import ComposerFocusManager from './ComposerFocusManager';

/**
 * Call this when a dropdown or bottom sheet opens while another field may still have the keyboard up.
 * Blurring the field stops its keyboard from coming back when the list closes. Dismissing the keyboard stops the bottom sheet from opening above it.
 */
function blurInputAndDismissKeyboard() {
    ComposerFocusManager.blurActiveInput();
    Keyboard.dismiss();
}

export default blurInputAndDismissKeyboard;
