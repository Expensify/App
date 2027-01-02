/**
 * Lets a scroller inside the report's inverted list scroll with the mouse wheel on web. That list listens for every
 * wheel event from inside it and scrolls itself by the whole wheel, unless the event's target is the scroller itself,
 * which it rarely is, since the pointer is usually over the scroller's text. Left alone, a wheel over the scroller's
 * text moves the list and never the scroller.
 */
import CONST from '@src/CONST';

import {useEffect, useRef} from 'react';
import {DeviceEventEmitter} from 'react-native';

/**
 * Returns a callback ref for the scroller. Pair it with `styles.overscrollBehaviorContain` on the same element: once the
 * list no longer hears the wheel, the browser would otherwise pass the wheel left over at the scroller's end to the
 * list's own scrolling, which runs backwards in the inverted list.
 */
function useNestedWheelScroll() {
    // The text input attaches its ref again on every render, and setting state there would be a nested update per letter
    const isListScrollingRef = useRef(false);
    const detachScrollerRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        const scrollingListener = DeviceEventEmitter.addListener(CONST.EVENTS.SCROLLING, (isScrolling: boolean) => {
            isListScrollingRef.current = isScrolling;
        });

        return () => {
            scrollingListener.remove();
            detachScrollerRef.current?.();
        };
    }, []);

    return (element: unknown) => {
        detachScrollerRef.current?.();
        detachScrollerRef.current = null;
        if (typeof HTMLElement === 'undefined' || !(element instanceof HTMLElement)) {
            return;
        }

        const keepWheelInScroller = (event: WheelEvent) => {
            // While the list is still moving, the wheel stays with it, so the scroller doesn't take over the moment it
            // passes under the pointer. A scroller whose content fits has nothing to scroll, so the list keeps the wheel too.
            if (isListScrollingRef.current || element.scrollHeight <= element.clientHeight) {
                return;
            }
            event.stopPropagation();
        };
        element.addEventListener('wheel', keepWheelInScroller, {passive: true});
        detachScrollerRef.current = () => element.removeEventListener('wheel', keepWheelInScroller);
    };
}

export default useNestedWheelScroll;
