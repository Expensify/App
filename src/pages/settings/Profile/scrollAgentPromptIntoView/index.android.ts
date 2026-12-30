/**
 * Scrolls to the prompt's top, which the scroll view stops at its end where Save is. A window shorter than the prompt,
 * e.g. landscape, is left to Android's own scroll to the caret, so growth and typing can scroll again safely.
 */
import scrollToMultilineInput from '@pages/settings/Agents/scrollToMultilineInput';

import type {ScrollAgentPromptIntoView} from './types';

const scrollAgentPromptIntoView: ScrollAgentPromptIntoView = (scrollWithKeyboard, promptWrapper, contentView, {isRepeatScroll, ...options} = {}) => {
    if (!contentView) {
        scrollToMultilineInput(scrollWithKeyboard, true, Number.MAX_SAFE_INTEGER, options);
        return;
    }
    promptWrapper?.measureLayout(contentView, (_x, y, _width, height) => {
        scrollToMultilineInput(scrollWithKeyboard, true, y, {...options, minVisibleHeight: height});
    });
};

export default scrollAgentPromptIntoView;
