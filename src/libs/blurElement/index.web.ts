import isHTMLElement from '@libs/isHTMLElement';

import type BlurElement from './types';

const blurElement: BlurElement = (element) => {
    if (!isHTMLElement(element)) {
        return;
    }
    element.blur();
};

export default blurElement;
