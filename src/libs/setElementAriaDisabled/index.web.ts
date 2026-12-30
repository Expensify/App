import isHTMLElement from '@libs/isHTMLElement';

import type SetElementAriaDisabled from './types';

const setElementAriaDisabled: SetElementAriaDisabled = (element, isDisabled) => {
    if (!isHTMLElement(element)) {
        return;
    }
    element.setAttribute('aria-disabled', String(isDisabled));
};

export default setElementAriaDisabled;
