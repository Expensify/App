import isHTMLElement from '@libs/isHTMLElement';

import type SubscribeToAnchorMovement from './types';

/**
 * FlashList writes an explicit pixel width onto each row after the window has already resized, which moves this
 * button without changing the button's own size. Watch the ancestors that do change size, and report once the button's window rect has actually moved.
 */
const subscribeToAnchorMovement: SubscribeToAnchorMovement = (anchor, onMove) => {
    if (typeof ResizeObserver === 'undefined' || !isHTMLElement(anchor)) {
        return () => {};
    }

    const initialRect = anchor.getBoundingClientRect();
    let lastLeft = initialRect.left;
    let lastTop = initialRect.top;
    let lastWidth = initialRect.width;
    let lastHeight = initialRect.height;
    let frame = 0;

    const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            if (!anchor.isConnected) {
                return;
            }
            const nextRect = anchor.getBoundingClientRect();
            if (nextRect.left === lastLeft && nextRect.top === lastTop && nextRect.width === lastWidth && nextRect.height === lastHeight) {
                return;
            }
            lastLeft = nextRect.left;
            lastTop = nextRect.top;
            lastWidth = nextRect.width;
            lastHeight = nextRect.height;
            onMove();
        });
    });

    let node: HTMLElement | null = anchor;
    while (node) {
        observer.observe(node);
        node = node.parentElement;
    }

    return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
    };
};

export default subscribeToAnchorMovement;
