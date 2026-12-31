import type {ScrollWithKeyboard, ScrollWithKeyboardOptions} from '@hooks/useKeyboardDrivenScroll/types';

function scrollToMultilineInput(scrollWithKeyboard: ScrollWithKeyboard, shouldScrollToMultilineInput: boolean, inputTopOffset: number, options?: ScrollWithKeyboardOptions) {
    if (!shouldScrollToMultilineInput) {
        return;
    }
    scrollWithKeyboard(inputTopOffset, options);
}

export default scrollToMultilineInput;
