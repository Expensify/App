import {isMobileSafari} from '@libs/Browser';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getHadTabNavigation from '@libs/hadTabNavigation';
import isHTMLElement from '@libs/isHTMLElement';

import CONST from '@src/CONST';
import KeyboardUtils from '@src/utils/keyboard';

import {useEffect, useRef} from 'react';

import type {KeyboardScrollable, UseKeyboardDrivenScroll} from './types';

/** Longer than Safari takes to open the keyboard and shrink the page. */
const PAGE_SHRINK_TIMEOUT_MS = 1000;

function getScrollableNode(scrollable: KeyboardScrollable | null): HTMLElement | undefined {
    const node: unknown = scrollable?.getScrollableNode();
    return isHTMLElement(node) ? node : undefined;
}

// Touch browsers have no keyboard frames, so wait for the keyboard to open before scrolling.
const useKeyboardDrivenScroll: UseKeyboardDrivenScroll = (scrollableRef) => {
    const cancelScrollRef = useRef<(() => void) | null>(null);

    useEffect(() => () => cancelScrollRef.current?.(), []);

    return (offset) => {
        cancelScrollRef.current?.();
        const scrollAnimated = () => scrollableRef.current?.scrollTo({y: Math.max(offset, 0), animated: true});

        const node = getScrollableNode(scrollableRef.current);
        const input = document.activeElement;
        // A keyboard user can start typing immediately, which interrupts a smooth scroll.
        if (node && isHTMLElement(input) && input !== document.body && getHadTabNavigation() && !canUseTouchScreen()) {
            node.scrollTop = Math.max(offset, 0);
            return;
        }

        // Only iOS Safari shrinks the page for the keyboard. The wait ends on blur, so it needs a focused input.
        if (!node || !isMobileSafari() || KeyboardUtils.isKeyboardVisible() || !isHTMLElement(input) || input === document.body) {
            const timer = setTimeout(scrollAnimated, CONST.ANIMATED_TRANSITION);
            cancelScrollRef.current = () => clearTimeout(timer);
            return;
        }

        // Scrolling in the frame the page shrinks moves the input above the keyboard in one step. The timeout covers pages
        // that don't shrink. A page can shrink in steps, so each further shrink scrolls again until the input loses focus.
        const heightBeforeKeyboard = node.clientHeight;
        let smallestHeight = heightBeforeKeyboard;
        const timer = setTimeout(scrollAnimated, PAGE_SHRINK_TIMEOUT_MS);
        const observer = new ResizeObserver(() => {
            const height = node.clientHeight;
            // A smaller change, like a banner, isn't the keyboard
            if (heightBeforeKeyboard - height <= CONST.SMART_BANNER_HEIGHT || height >= smallestHeight) {
                return;
            }
            smallestHeight = height;
            clearTimeout(timer);
            node.scrollTop = Math.max(offset, 0);
        });
        const cancelScroll = () => {
            observer.disconnect();
            clearTimeout(timer);
            input.removeEventListener('blur', cancelScroll);
            cancelScrollRef.current = null;
        };
        cancelScrollRef.current = cancelScroll;
        input.addEventListener('blur', cancelScroll);
        observer.observe(node);
    };
};

export default useKeyboardDrivenScroll;
