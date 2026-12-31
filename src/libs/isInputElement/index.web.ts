import isHTMLElement from '@libs/isHTMLElement';

import CONST from '@src/CONST';

import type IsInputElement from './types';

const isInputElement: IsInputElement = (target) => isHTMLElement(target) && target.tagName === CONST.ELEMENT_NAME.INPUT;

export default isInputElement;
