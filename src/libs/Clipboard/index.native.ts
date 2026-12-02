import Clipboard from '@react-native-clipboard/clipboard';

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

// Capability follows the native method. A JS wrapper existing without that method must not advertise HTML.
const canSetHtml: CanSetHtml = () => typeof Clipboard.setHtmlAndText === 'function';

const setHtml: SetHtml = (html, text) => {
    if (typeof Clipboard.setHtmlAndText !== 'function') {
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
