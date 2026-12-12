import {isMobilePhoneWeb} from '@libs/isInLandscapeMode';

/**
 * On phones the prompt grows with its content instead of filling the screen, so the keyboard can't hide the edited line.
 * It ignores orientation, as swapping the form's scroll view on rotation remounts the prompt.
 */
const shouldAutoGrowPromptInput = isMobilePhoneWeb;

export default shouldAutoGrowPromptInput;
