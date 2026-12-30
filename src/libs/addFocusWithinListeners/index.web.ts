import isHTMLElement from '@libs/isHTMLElement';

import type {WebFocusEvent} from '@src/types/utils/PlatformTypes';

import type AddFocusWithinListeners from './types';

/**
 * Tracks when browser focus enters and leaves a container. Moving focus between two elements inside it doesn't count as leaving.
 */
const addFocusWithinListeners: AddFocusWithinListeners = (container, {onFocusIn, onFocusOut}) => {
    if (!isHTMLElement(container)) {
        return () => {};
    }
    const handleFocusIn = (event: WebFocusEvent) => {
        onFocusIn(isHTMLElement(event.target) ? event.target.id : '');
    };
    const handleFocusOut = (event: WebFocusEvent) => {
        if (event.relatedTarget instanceof Node && container.contains(event.relatedTarget)) {
            return;
        }
        onFocusOut(!!event.relatedTarget);
    };
    container.addEventListener('focusin', handleFocusIn);
    container.addEventListener('focusout', handleFocusOut);
    return () => {
        container.removeEventListener('focusin', handleFocusIn);
        container.removeEventListener('focusout', handleFocusOut);
    };
};

export default addFocusWithinListeners;
