import useDebouncedState from '@hooks/useDebouncedState';
import useSidePanelState from '@hooks/useSidePanelState';

import {isTextFieldElement} from '@libs/FormElementUtils';
import isHTMLElement from '@libs/isHTMLElement';

import {useEffect} from 'react';

import type UseTackInputFocus from './types';

/**
 * Detects input or text area focus on browsers, to avoid scrolling on virtual viewports
 */

const useTackInputFocus: UseTackInputFocus = (enable = false) => {
    const [, isInputFocusDebounced, setIsInputFocus] = useDebouncedState(false);
    const {shouldHideSidePanel} = useSidePanelState();

    const handleFocusIn = (event: FocusEvent) => {
        const targetElement = event.target;
        if (!isHTMLElement(targetElement)) {
            return;
        }
        if (isTextFieldElement(targetElement)) {
            setIsInputFocus(true);
        }
    };

    const handleFocusOut = (event: FocusEvent) => {
        const targetElement = event.target;
        if (!isHTMLElement(targetElement)) {
            return;
        }
        if (isTextFieldElement(targetElement)) {
            setIsInputFocus(false);
        }
    };

    useEffect(() => {
        if (!enable || !shouldHideSidePanel) {
            return;
        }
        window.addEventListener('focusin', handleFocusIn);
        window.addEventListener('focusout', handleFocusOut);
        return () => {
            window.removeEventListener('focusin', handleFocusIn);
            window.removeEventListener('focusout', handleFocusOut);
        };
    }, [enable, handleFocusIn, handleFocusOut, shouldHideSidePanel]);

    return isInputFocusDebounced;
};

export default useTackInputFocus;
