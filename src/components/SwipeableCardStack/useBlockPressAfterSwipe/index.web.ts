import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {useEffect, useRef} from 'react';

import type UseBlockPressAfterSwipe from './types';

/**
 * On web, the gesture handler captures the pointer on the element it went down on, so releasing a swipe that started on
 * a button or the receipt still clicks it. The click after a swipe is stopped before it reaches the element.
 */
const useBlockPressAfterSwipe: UseBlockPressAfterSwipe = () => {
    const ref = useRef<ComponentRef<typeof View>>(null);
    const shouldBlockNextClickRef = useRef(false);

    useEffect(() => {
        // On web the view is a DOM element.
        const element: unknown = ref.current;
        if (!(element instanceof HTMLElement)) {
            return;
        }

        // A new pointer down starts a new interaction, so a swipe that never ended in a click doesn't block the next tap.
        const resetBlock = () => {
            shouldBlockNextClickRef.current = false;
        };
        const blockClick = (event: MouseEvent) => {
            if (!shouldBlockNextClickRef.current) {
                return;
            }
            shouldBlockNextClickRef.current = false;
            event.stopPropagation();
            event.preventDefault();
        };

        element.addEventListener('pointerdown', resetBlock, true);
        element.addEventListener('click', blockClick, true);
        return () => {
            element.removeEventListener('pointerdown', resetBlock, true);
            element.removeEventListener('click', blockClick, true);
        };
    }, []);

    return {
        ref,
        blockNextPress: () => {
            shouldBlockNextClickRef.current = true;
        },
    };
};

export default useBlockPressAfterSwipe;
