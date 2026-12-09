/**
 * Scrolls the report list so that an input focused inside it, like an expense's inline amount or description, is in
 * sight once the keyboard is up. The list does not let Android do this itself (`scrollsChildToFocus={false}`), as
 * Android ignores the flip of the inverted list's rows and scrolls to the mirrored position. Only mobile landscape needs
 * it, where the keyboard leaves the list so little height that the input easily ends up out of sight.
 */
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';

import getScrollDeltaToReveal, {EXTRA_SCROLL_PADDING} from '@libs/getScrollDeltaToReveal';

import {useActionListContext} from '@pages/inbox/ActionListContext';

import CONST from '@src/CONST';

import type {HostInstance} from 'react-native';

import {useEffect} from 'react';
import {TextInput} from 'react-native';
import {KeyboardEvents} from 'react-native-keyboard-controller';

function isHostInstance(node: unknown): node is HostInstance {
    return typeof node === 'object' && node !== null && 'getBoundingClientRect' in node;
}

function useRevealFocusedInputInList() {
    const {getListRef} = useActionListContext();
    const isInLandscapeMode = useIsInLandscapeMode();

    useEffect(() => {
        if (!isInLandscapeMode) {
            return;
        }

        let revealTimeout: ReturnType<typeof setTimeout> | undefined;

        const revealFocusedInput = () => {
            const list = getListRef()?.current;
            const scroller = list?.getNativeScrollRef?.();
            const input = TextInput.State.currentlyFocusedInput();
            const offset = list?.getAbsoluteLastScrollOffset?.();
            // An input outside of the list, like the composer, stays where it is
            if (!list || !input || offset === undefined || !isHostInstance(scroller) || !scroller.contains(input)) {
                return;
            }

            // These rects include the flip of the inverted list and its rows, so they are where the user sees them
            const visibleArea = scroller.getBoundingClientRect();
            // The input alone leaves out its label and border, so reveal the biggest view around it that still fits
            let field = input.getBoundingClientRect();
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
            // The list is inverted, so moving its content up on screen means a smaller offset
            list.scrollToOffset({offset: Math.max(offset - delta, 0), animated: true});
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
    }, [getListRef, isInLandscapeMode]);
}

export default useRevealFocusedInputInList;
