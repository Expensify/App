/**
 * Keeps a bottom sheet clear of Safari's floating bars on iOS while its input is focused.
 */
import {isMobileSafari} from '@libs/Browser';

import {useState, useSyncExternalStore} from 'react';

/** Safari's address pill and form bar above the keyboard take about 100px together. A bigger change is the keyboard itself. */
const SAFARI_BARS_MAX_HEIGHT = 120;

function subscribeToFocus(callback: () => void) {
    document.addEventListener('focusin', callback);
    document.addEventListener('focusout', callback);
    return () => {
        document.removeEventListener('focusin', callback);
        document.removeEventListener('focusout', callback);
    };
}

function isTyping() {
    const element = document.activeElement;
    return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
}

/**
 * With the keyboard open, Safari can collapse its address pill and report a taller viewport while its form bar still
 * floats over the page. Holding the smallest height seen since the input got focus keeps the sheet's bottom above that bar.
 */
function useWindowHeightWhileTyping(windowHeight: number): number {
    const shouldHoldHeight = useSyncExternalStore(subscribeToFocus, isTyping) && isMobileSafari();
    const [smallestHeight, setSmallestHeight] = useState(windowHeight);

    const isGrowingByBarsOnly = windowHeight > smallestHeight && windowHeight - smallestHeight <= SAFARI_BARS_MAX_HEIGHT;
    if (shouldHoldHeight && isGrowingByBarsOnly) {
        return smallestHeight;
    }
    if (smallestHeight !== windowHeight) {
        setSmallestHeight(windowHeight);
    }
    return windowHeight;
}

export default useWindowHeightWhileTyping;
