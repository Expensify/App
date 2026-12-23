import type {ScrollWithKeyboard} from '@hooks/useKeyboardDrivenScroll/types';

import scrollToMultilineInput from '@pages/settings/Agents/scrollToMultilineInput';

// The prompt always grows with its content on native, so it's scrolled to like any multiline input
function scrollToPromptInput(scrollWithKeyboard: ScrollWithKeyboard, promptTopOffset: number) {
    scrollToMultilineInput(scrollWithKeyboard, true, promptTopOffset);
}

export default scrollToPromptInput;
