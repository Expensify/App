/**
 * Lets a scroller inside the report's inverted list scroll with the mouse wheel on web. That list listens for every
 * wheel event from inside it and scrolls itself by the whole wheel, unless the event's target is the scroller itself,
 * which it rarely is, since the pointer is usually over the scroller's text. Left alone, a wheel over the scroller's
 * text moves the list and never the scroller.
 */
import CONST from '@src/CONST';

import {useEffect, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';

/**
 * Returns a callback ref for the scroller. Pair it with `styles.overscrollBehaviorContain` on the same element: once the
 * list no longer hears the wheel, the browser would otherwise pass the wheel left over at the scroller's end to the
 * list's own scrolling, which runs backwards in the inverted list.
 */
function useNestedWheelScroll() {
    const [scroller, setScroller] = useState<HTMLElement | null>(null);

    useEffect(() => {
        if (!scroller) {
            return;
        }

        // While the list is still moving, the wheel stays with it, so the scroller doesn't take over the moment it
        // passes under the pointer. One thing scrolls at a time.
        let isListScrolling = false;
        const scrollingListener = DeviceEventEmitter.addListener(CONST.EVENTS.SCROLLING, (isScrolling: boolean) => {
            isListScrolling = isScrolling;
        });

        const keepWheelInScroller = (event: WheelEvent) => {
            // A scroller whose content fits has nothing to scroll, so the list keeps the wheel
            if (isListScrolling || scroller.scrollHeight <= scroller.clientHeight) {
                return;
            }
            event.stopPropagation();
        };
        scroller.addEventListener('wheel', keepWheelInScroller, {passive: true});

        return () => {
            scroller.removeEventListener('wheel', keepWheelInScroller);
            scrollingListener.remove();
        };
    }, [scroller]);

    return (element: unknown) => setScroller(typeof HTMLElement !== 'undefined' && element instanceof HTMLElement ? element : null);
}

export default useNestedWheelScroll;
