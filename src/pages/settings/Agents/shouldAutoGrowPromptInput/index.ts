import {isMobilePhoneWeb} from '@libs/isInLandscapeMode';

/**
 * On phones the prompt grows with its content up to a max height instead of filling the screen, so the open keyboard
 * can't squeeze it or hide the line being edited, and the form scrolls to fit it above the keyboard. It doesn't depend on
 * orientation, because swapping the form's scroll view on rotation remounts the prompt.
 */
const shouldAutoGrowPromptInput = isMobilePhoneWeb;

export default shouldAutoGrowPromptInput;
