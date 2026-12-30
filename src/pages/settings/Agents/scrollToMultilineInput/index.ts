import type {ScrollWithKeyboard, ScrollWithKeyboardOptions} from '@hooks/useKeyboardDrivenScroll/types';

// The browser scrolls to the focused input itself, so only the native apps scroll it with the keyboard.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function scrollToMultilineInput(scrollWithKeyboard: ScrollWithKeyboard, shouldScrollToMultilineInput: boolean, inputTopOffset: number, options?: ScrollWithKeyboardOptions) {}

export default scrollToMultilineInput;
