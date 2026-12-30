/**
 * iOS has no scroll to the caret to fall back on, so the page scrolls to its end, and only when the prompt gets focus.
 * Scrolling to the end again on growth or typing could hide an early line being edited in a prompt taller than the space above the keyboard.
 */
import scrollToMultilineInput from '@pages/settings/Agents/scrollToMultilineInput';

import type {ScrollAgentPromptIntoView} from './types';

const scrollAgentPromptIntoView: ScrollAgentPromptIntoView = (scrollWithKeyboard, _promptWrapper, _contentView, {isRepeatScroll = false, ...options} = {}) => {
    if (isRepeatScroll) {
        return;
    }
    scrollToMultilineInput(scrollWithKeyboard, true, Number.MAX_SAFE_INTEGER, options);
};

export default scrollAgentPromptIntoView;
