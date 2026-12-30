import isHTMLElement from '@libs/isHTMLElement';

import type ScrollElementIntoView from './types';

const scrollElementIntoView: ScrollElementIntoView = (element, options) => {
    if (!isHTMLElement(element)) {
        return;
    }
    element.scrollIntoView?.(options);
};

export default scrollElementIntoView;
