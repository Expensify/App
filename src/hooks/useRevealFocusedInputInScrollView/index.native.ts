/**
 * Scrolls a page so that an input focused inside it is in sight once the keyboard is up. In landscape the keyboard leaves
 * room for little more than one field, and what Android and iOS scroll by themselves leaves the input partly under it.
 *
 * The page is scrolled once, after the keyboard has opened, and only when the input ended out of sight. This is what
 * `useRevealFocusedInputInList` does for the inverted report list on Android.
 */
import getScrollDeltaToReveal, {EXTRA_SCROLL_PADDING} from '@libs/getScrollDeltaToReveal';

import CONST from '@src/CONST';

import type {HostInstance} from 'react-native';

import {useEffect} from 'react';
import {Dimensions, TextInput} from 'react-native';
import {KeyboardEvents} from 'react-native-keyboard-controller';

import type UseRevealFocusedInputInScrollView from './types';

/** The page's native scroller, a host view that also has the ScrollView's imperative methods */
type ScrollHostInstance = HostInstance & {
    scrollTo: (options: {y: number; animated: boolean}) => void;
};

function isScrollHostInstance(node: unknown): node is ScrollHostInstance {
    return typeof node === 'object' && node !== null && 'getBoundingClientRect' in node && 'scrollTo' in node;
}

const useRevealFocusedInputInScrollView: UseRevealFocusedInputInScrollView = (scrollViewRef) => {
    useEffect(() => {
        let revealTimeout: ReturnType<typeof setTimeout> | undefined;

        const revealFocusedInput = (keyboardHeight: number) => {
            const scroller = scrollViewRef.current?.getNativeScrollRef?.();
            const content = scrollViewRef.current?.getInnerViewRef?.();
            const input = TextInput.State.currentlyFocusedInput();
            // An input outside of the page's scroll view stays where it is
            if (!input || !content || !isScrollHostInstance(scroller) || !scroller.contains(input)) {
                return;
            }

            // The page can keep its height and reach under the keyboard, so what is in sight ends where the keyboard starts
            const scrollerRect = scroller.getBoundingClientRect();
            const keyboardTop = Dimensions.get('window').height - keyboardHeight;
            const visibleArea = {top: scrollerRect.top, height: Math.min(scrollerRect.height, keyboardTop - scrollerRect.top)};
            const inputRect = input.getBoundingClientRect();
            // The view revealed below can be a whole group of fields when the page is tall, like in portrait. Checking that
            // view alone would scroll the page for an input in plain sight when the fields next to it are cut off.
            if (Math.round(getScrollDeltaToReveal(inputRect, visibleArea, 0)) === 0) {
                return;
            }

            // The input alone leaves out its label, border and error, so reveal the biggest view around it that still fits
            let field = inputRect;
            for (let parent = input.parentElement; parent && parent !== content && parent !== scroller; parent = parent.parentElement) {
                const parentRect = parent.getBoundingClientRect();
                if (parentRect.height > visibleArea.height) {
                    break;
                }
                field = parentRect;
            }

            // In landscape the page can be barely taller than the field, so the padding shrinks to let the field fit
            const padding = Math.min(EXTRA_SCROLL_PADDING, Math.max(0, (visibleArea.height - field.height) / 2));
            const delta = getScrollDeltaToReveal(field, visibleArea, padding);
            if (Math.round(delta) === 0) {
                return;
            }
            // The content starts above the visible area by as much as the page is scrolled
            const offset = visibleArea.top - content.getBoundingClientRect().top;
            scroller.scrollTo({y: Math.max(offset + delta, 0), animated: true});
        };

        // Wait for the keyboard and for the page, which shrinks to make room for it, to settle
        const subscription = KeyboardEvents.addListener('keyboardDidShow', ({height}) => {
            clearTimeout(revealTimeout);
            revealTimeout = setTimeout(() => revealFocusedInput(height), CONST.ANIMATION_IN_TIMING);
        });

        return () => {
            subscription.remove();
            clearTimeout(revealTimeout);
        };
    }, [scrollViewRef]);
};

export default useRevealFocusedInputInScrollView;
