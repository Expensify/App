import isHTMLElement from '@libs/isHTMLElement';

import type GetElementValue from './types';

const getElementValue: GetElementValue = (element) => (isHTMLElement(element) && 'value' in element && typeof element.value === 'string' ? element.value : undefined);

export default getElementValue;
