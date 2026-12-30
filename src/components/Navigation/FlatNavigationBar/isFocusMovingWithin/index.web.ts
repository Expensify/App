import isHTMLElement from '@libs/isHTMLElement';

import type IsFocusMovingWithin from './types';

const isFocusMovingWithin: IsFocusMovingWithin = (event) => {
    const currentTarget = event.currentTarget;
    // The native event is a DOM FocusEvent, whose relatedTarget is the element receiving focus.
    const relatedTarget = 'relatedTarget' in event.nativeEvent ? event.nativeEvent.relatedTarget : null;
    return isHTMLElement(currentTarget) && isHTMLElement(relatedTarget) && currentTarget.contains(relatedTarget);
};

export default isFocusMovingWithin;
