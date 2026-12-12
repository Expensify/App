import type {TurboModule} from 'react-native';

import Clipboard from '@react-native-clipboard/clipboard';
import {TurboModuleRegistry} from 'react-native';

import type {CanSetHtml, SetHtml, SetString} from './types';

/**
 * Sets a string on the Clipboard object via @react-native-clipboard/clipboard
 */
const setString: SetString = async (text) => {
    try {
        // The native bridge confirms invocation, not eventual OS clipboard persistence.
        Clipboard.setString(text);
        return true;
    } catch {
        return false;
    }
};

type NativeClipboardModule = TurboModule & {setHtmlAndText?: unknown};

// The patched JS wrapper always defines setHtmlAndText. An older binary without the native method would throw from it,
// so capability follows the native module, and Copy message falls back to plain text on that binary.
const canSetHtml: CanSetHtml = () => typeof TurboModuleRegistry.get<NativeClipboardModule>('RNCClipboard')?.setHtmlAndText === 'function';

const setHtml: SetHtml = (html, text) => {
    if (!canSetHtml()) {
        Clipboard.setString(text);
        return;
    }
    // A failed rich write falls back inside the native method. A later JavaScript write could replace a newer copy.
    Clipboard.setHtmlAndText(html, text);
};

export default {
    setString,
    canSetHtml,
    setHtml,
};
