import {isMobileSafari, isSafari} from '@libs/Browser';

import {useEffect} from 'react';

import type UseSafariTextInputReflow from './types';

/**
 * Safari's Shadow DOM can keep the previous line count when the input height changes.
 * @see https://github.com/Expensify/App/issues/76785
 */
const useSafariTextInputReflow: UseSafariTextInputReflow = (input, textInputHeight) => {
    useEffect(() => {
        if (!input.current || !(isSafari() || isMobileSafari()) || textInputHeight === 0) {
            return;
        }

        const element = input.current;
        const {style} = element;
        const original = style.whiteSpace || '';
        // With 'nowrap' the text is on one line for a frame, so Safari resets the scroll position to the top
        // and the caret can end up out of view (e.g. after pasting long text). Put the scroll position back.
        const {scrollTop} = element;

        style.whiteSpace = 'nowrap';
        const id = requestAnimationFrame(() => {
            style.whiteSpace = original;
            element.scrollTop = scrollTop;
        });

        // Prevent whiteSpace from getting stuck on 'nowrap' if component unmounts or re-renders
        return () => {
            cancelAnimationFrame(id);
            style.whiteSpace = original;
        };
    }, [input, textInputHeight]);
};

export default useSafariTextInputReflow;
