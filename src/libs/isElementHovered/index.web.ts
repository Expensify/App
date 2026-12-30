import isHTMLElement from '@libs/isHTMLElement';

import type IsElementHovered from './types';

const isElementHovered: IsElementHovered = (element) => isHTMLElement(element) && element.matches(':hover');

export default isElementHovered;
