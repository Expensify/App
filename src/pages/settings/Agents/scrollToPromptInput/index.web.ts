import type {ScrollWithKeyboard} from '@hooks/useKeyboardDrivenScroll/types';

import {isMobileWebKit} from '@libs/Browser';
import isInLandscapeMode, {isMobilePhoneWeb} from '@libs/isInLandscapeMode';

/**
 * Scrolls the form to the focused prompt. Only iOS browsers on a phone leave the form's scroll view in place once the
 * page shrinks for the keyboard. In landscape the browser pans the page to the input itself.
 */
function scrollToPromptInput(scrollWithKeyboard: ScrollWithKeyboard, promptTopOffset: number) {
    // Right after a rotation the prompt's layout can change before the viewport width that isInLandscapeMode() reads by
    // default, so the layout viewport width (window.innerWidth) is passed instead
    if (!isMobilePhoneWeb || !isMobileWebKit() || isInLandscapeMode(window.innerWidth)) {
        return;
    }
    scrollWithKeyboard(promptTopOffset);
}

export default scrollToPromptInput;
