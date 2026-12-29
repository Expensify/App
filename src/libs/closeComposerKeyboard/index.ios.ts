import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

import {Keyboard} from 'react-native';

function closeComposerKeyboard() {
    if (!ReportActionComposeFocusManager.isFocused() && !ReportActionComposeFocusManager.isEditFocused()) {
        return;
    }
    Keyboard.dismiss();
}

export default closeComposerKeyboard;
