import isHTMLElement from '@libs/isHTMLElement';

import type IsNonInteractiveElement from './types';

/** Elements that keep their default mouse down behavior, so pressing them never steals or forces the input focus. */
const INTERACTIVE_ELEMENT_SELECTOR = 'input, textarea, button, a, [role="button"], [role="link"], [contenteditable="true"]';

const isNonInteractiveElement: IsNonInteractiveElement = (element) => isHTMLElement(element) && !element.closest(INTERACTIVE_ELEMENT_SELECTOR);

export default isNonInteractiveElement;
