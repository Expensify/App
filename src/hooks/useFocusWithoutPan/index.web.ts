import {isMobileSafari} from '@libs/Browser';
import isHTMLElement from '@libs/isHTMLElement';

import {useEffect} from 'react';

import type UseFocusWithoutPan from './types';

/** A touch that moved further is a drag, not a tap. */
const TAP_SLOP_PX = 10;

/**
 * iOS Safari pans the page to a tapped input the keyboard would cover. Focusing the input before Safari handles the tap
 * stops the pan, for forms that scroll the input above the keyboard themselves.
 */
const useFocusWithoutPan: UseFocusWithoutPan = (inputRef, isEnabled) => {
    useEffect(() => {
        const input = inputRef.current;
        if (!isEnabled || !isMobileSafari() || !isHTMLElement(input)) {
            return;
        }

        let touchStart: {x: number; y: number} | undefined;
        const recordTouchStart = (event: TouchEvent) => {
            const touch = event.touches.item(0);
            // A second finger makes it a pinch, not a tap
            touchStart = touch && event.touches.length === 1 ? {x: touch.clientX, y: touch.clientY} : undefined;
        };
        const forgetTap = () => {
            touchStart = undefined;
        };
        // A second finger outside the input doesn't reach the input's listeners
        const forgetTapOnSecondFinger = (event: TouchEvent) => {
            if (event.touches.length <= 1) {
                return;
            }
            touchStart = undefined;
        };
        const forgetTapOnDrag = (event: TouchEvent) => {
            const touch = event.touches.item(0);
            if (!touch || !touchStart || Math.hypot(touch.clientX - touchStart.x, touch.clientY - touchStart.y) <= TAP_SLOP_PX) {
                return;
            }
            touchStart = undefined;
        };
        const focusInputWithoutScroll = () => {
            // When zoomed, only Safari's pan brings the input into view
            if (!touchStart || document.activeElement === input || (window.visualViewport?.scale ?? 1) > 1) {
                return;
            }
            touchStart = undefined;
            input.focus({preventScroll: true});
        };

        input.addEventListener('touchstart', recordTouchStart, {passive: true});
        input.addEventListener('touchmove', forgetTapOnDrag, {passive: true});
        input.addEventListener('touchend', focusInputWithoutScroll, {passive: true});
        input.addEventListener('touchcancel', forgetTap, {passive: true});
        document.addEventListener('touchstart', forgetTapOnSecondFinger, {passive: true});
        return () => {
            document.removeEventListener('touchstart', forgetTapOnSecondFinger);
            input.removeEventListener('touchstart', recordTouchStart);
            input.removeEventListener('touchmove', forgetTapOnDrag);
            input.removeEventListener('touchend', focusInputWithoutScroll);
            input.removeEventListener('touchcancel', forgetTap);
        };
    }, [inputRef, isEnabled]);
};

export default useFocusWithoutPan;
