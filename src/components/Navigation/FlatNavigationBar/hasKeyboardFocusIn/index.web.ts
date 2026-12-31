import isHTMLElement from '@libs/isHTMLElement';

import type HasKeyboardFocusIn from './types';

const hasKeyboardFocusIn: HasKeyboardFocusIn = (element) => isHTMLElement(element) && !!element.querySelector(':focus-visible');

export default hasKeyboardFocusIn;
