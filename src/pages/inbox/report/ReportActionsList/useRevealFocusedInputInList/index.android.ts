/**
 * Scrolls the report list so that an input focused inside it, like an expense's inline amount or description, is in
 * sight once the keyboard is up. Android scrolls a focused input the keyboard would cover into sight by itself, but the
 * list keeps the bottom of its viewport in place when the keyboard shrinks it, which pushes an input near the top of
 * the list out of sight above it.
 *
 * The list is scrolled once, after the keyboard has opened, and only when the input ended out of sight. Scrolling it in
 * step with the keyboard makes the input jump up and down on Android: a scroll shows at once, but the list's new size,
 * which the keyboard changes on every frame, shows a frame or more later, so each frame has one without the other.
 */
import getScrollDeltaToReveal, {EXTRA_SCROLL_PADDING} from '@libs/getScrollDeltaToReveal';

import {useActionListContext} from '@pages/inbox/ActionListContext';

import CONST from '@src/CONST';

import type {HostInstance} from 'react-native';

import {useEffect} from 'react';
import {TextInput} from 'react-native';
import {KeyboardEvents} from 'react-native-keyboard-controller';

/** The list's native scroller, a host view that also has the ScrollView's imperative methods */
type ScrollHostInstance = HostInstance & {
    scrollTo: (options: {y: number; animated: boolean}) => void;
};

function isScrollHostInstance(node: unknown): node is ScrollHostInstance {
    return typeof node === 'object' && node !== null && 'getBoundingClientRect' in node && 'scrollTo' in node;
}

function useRevealFocusedInputInList() {
    const {getListRef} = useActionListContext();

    useEffect(() => {
        let revealTimeout: ReturnType<typeof setTimeout> | undefined;

        const revealFocusedInput = () => {
            const list = getListRef()?.current;
            const scroller = list?.getNativeScrollRef?.();
            const input = TextInput.State.currentlyFocusedInput();
            const offset = list?.getState?.()?.scroll;
            // An input outside of the list, like the composer, stays where it is
            if (!list || !input || offset === undefined || !isScrollHostInstance(scroller) || !scroller.contains(input)) {
                return;
            }

            // While the keyboard resizes the list, the scroll view keeps its height inside the container that clips it
            // (BottomPinnedScrollView), so only the part of it inside that container is in sight
            const scrollerRect = scroller.getBoundingClientRect();
            const clipRect = scroller.parentElement?.getBoundingClientRect() ?? scrollerRect;
            const visibleTop = Math.max(scrollerRect.top, clipRect.top);
            const visibleArea = {top: visibleTop, height: Math.min(scrollerRect.top + scrollerRect.height, clipRect.top + clipRect.height) - visibleTop};
            const inputRect = input.getBoundingClientRect();
            // The view revealed below can be a whole group of fields when the list is tall, like in portrait. Checking that
            // view alone would scroll the list for an input in plain sight when the fields next to it are cut off.
            if (Math.round(getScrollDeltaToReveal(inputRect, visibleArea, 0)) === 0) {
                return;
            }

            // The input alone leaves out its label and border, so reveal the biggest view around it that still fits
            let field = inputRect;
            for (let parent = input.parentElement; parent && parent !== scroller; parent = parent.parentElement) {
                const parentRect = parent.getBoundingClientRect();
                if (parentRect.height > visibleArea.height) {
                    break;
                }
                field = parentRect;
            }

            // In landscape the list can be barely taller than the field, so the padding shrinks to let the field fit
            const padding = Math.min(EXTRA_SCROLL_PADDING, Math.max(0, (visibleArea.height - field.height) / 2));
            const delta = getScrollDeltaToReveal(field, visibleArea, padding);
            // The padding can leave the field no room to spare, so it counts as in sight when it's less than half a point off
            if (Math.round(delta) === 0) {
                return;
            }
            // The list runs from the oldest action down, so moving its content down on screen means a smaller offset
            list.scrollToOffset({offset: Math.max(offset + delta, 0), animated: true});
        };

        // Wait for the keyboard and for what makes room for it (the collapsing header, the hidden composer) to settle
        const subscription = KeyboardEvents.addListener('keyboardDidShow', () => {
            clearTimeout(revealTimeout);
            revealTimeout = setTimeout(revealFocusedInput, CONST.ANIMATION_IN_TIMING);
        });

        return () => {
            subscription.remove();
            clearTimeout(revealTimeout);
        };
    }, [getListRef]);
}

export default useRevealFocusedInputInList;
