/**
 * Scrolls the report's list so a field of the expense view the user focuses sits in the middle of the space the
 * keyboard leaves between the header and the composer. The list is inverted and keeps its newest end in place when the
 * keyboard shrinks it, so a field near the top of the expense, like the amount, would otherwise slide under the header.
 */
import useKeyboardShownRef from '@hooks/useKeyboardShownRef';

import getOffsetFollowingKeyboard, {getFieldTargetCenter} from '@libs/getOffsetFollowingKeyboard';
import type {FocusSnapshot} from '@libs/getOffsetFollowingKeyboard';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import {isSyncedComposerTag} from '@pages/inbox/report/composerTags';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {FocusEvent, View} from 'react-native';
import type Reanimated from 'react-native-reanimated';

import {useEffect, useRef} from 'react';
import {useKeyboardHandler} from 'react-native-keyboard-controller';
import {measure, scrollTo, useAnimatedRef, useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type UseCenterFocusedField from './types';

type MeasurableNode = Pick<ComponentRef<typeof View>, 'measureInWindow'>;

function isMeasurable(node: unknown): node is MeasurableNode {
    return typeof node === 'object' && node !== null && 'measureInWindow' in node && typeof node.measureInWindow === 'function';
}

function isScrollView(node: unknown): node is Reanimated.ScrollView & MeasurableNode {
    return isMeasurable(node) && 'scrollTo' in node && typeof node.scrollTo === 'function';
}

/**
 * Only one field is focused at a time, so a field that starts centering stops the one focused before it. That one would
 * otherwise keep scrolling the list to itself while the keyboard opens.
 */
let stopCenteringPreviousField: (() => void) | undefined;

const useCenterFocusedField: UseCenterFocusedField = () => {
    const {getListRef, scrollOffsetRef} = useActionListContext();
    const isKeyboardShownRef = useKeyboardShownRef();
    const fieldRef = useRef<ComponentRef<typeof View>>(null);
    const scrollerRef = useAnimatedRef<Reanimated.ScrollView>();
    const isFollowingKeyboard = useSharedValue(false);
    // The JS thread reads this instead of the shared value, as a shared value set on the JS thread only reaches the UI thread later, and reading it back before then returns the old value
    const isFollowingKeyboardRef = useRef(false);
    const focusSnapshot = useSharedValue<FocusSnapshot | null>(null);
    // How far the keyboard had opened on the first frame the list followed it, as iOS can start the keyboard before the focus reaches JS
    const followStartProgress = useSharedValue<number | null>(null);
    // The native tag of the field's input once it has focus, which is how the keyboard's events name the input they open for
    const fieldInputTag = useSharedValue<number | null>(null);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    const getScrollTargets = () => {
        const list = getListRef()?.current;
        const scroller = list?.getNativeScrollRef?.();
        const field = fieldRef.current;
        // A field outside a report's list, like on the duplicate review page, has no list to scroll
        if (!list || !field || !isScrollView(scroller)) {
            return null;
        }
        return {list, scroller, field};
    };

    const clearStopTimeout = () => {
        if (!timeoutRef.current) {
            return;
        }
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
    };

    const stopFollowingKeyboard = () => {
        isFollowingKeyboard.set(false);
        isFollowingKeyboardRef.current = false;
        focusSnapshot.set(null);
        followStartProgress.set(null);
        fieldInputTag.set(null);
        clearStopTimeout();
    };

    useEffect(
        () => () => {
            stopFollowingKeyboard();
            // Otherwise the module keeps this field's callback, and the shared values it holds, after the field is gone
            if (stopCenteringPreviousField === stopFollowingKeyboard) {
                stopCenteringPreviousField = undefined;
            }
        },
        [stopFollowingKeyboard],
    );

    const scrollFieldToCenter = () => {
        const targets = getScrollTargets();
        if (!targets) {
            return;
        }
        const {list, scroller, field} = targets;
        scroller.measureInWindow((scrollerX, scrollerY, scrollerWidth, scrollerHeight) => {
            field.measureInWindow((fieldX, fieldY, fieldWidth, fieldHeight) => {
                const distanceBelowTarget = fieldY + fieldHeight / 2 - getFieldTargetCenter(scrollerY, scrollerHeight, fieldHeight);
                if (Math.abs(distanceBelowTarget) < 1) {
                    return;
                }
                const offset = list.getAbsoluteLastScrollOffset?.() ?? scrollOffsetRef.current;
                list.scrollToOffset({offset: Math.max(0, offset - distanceBelowTarget), animated: true});
            });
        });
    };

    const finishFollowingKeyboard = (isKeyboardOpen: boolean) => {
        stopFollowingKeyboard();
        if (!isKeyboardOpen) {
            return;
        }
        // The field is measured once more in case the list changed size after the keyboard stopped, like when the header
        // in landscape finishes collapsing a moment later. The wait lets the list's own offset catch up with the scroll
        // made on the UI thread.
        timeoutRef.current = setTimeout(scrollFieldToCenter, CONST.ANIMATION_IN_TIMING);
    };

    // Each frame reads the list's current height, which is what its layout has actually applied by then, so the scroll
    // never runs ahead of or behind the list shrinking
    const scrollListTowardCenter = (snapshot: FocusSnapshot, share: number) => {
        'worklet';

        const list = measure(scrollerRef);
        if (!list) {
            return;
        }
        scrollTo(scrollerRef, 0, getOffsetFollowingKeyboard(snapshot, list.height, share), false);
    };

    // The list scrolls on the UI thread in step with the keyboard, rather than once the keyboard has opened, so the field
    // moves once, straight to the middle, instead of first sliding under the header. Scrolling before the list has
    // shrunk would be cut short, as the list can't scroll past its oldest end.
    useKeyboardHandler(
        {
            onStart: (event) => {
                'worklet';

                // The start event already carries where the keyboard will end up, so 1 means it opens or stays open
                if (event.progress !== 1 || !isFollowingKeyboard.get()) {
                    return;
                }
                // The keyboard opened for another input, like for the composer after a tap on the amount's currency button
                const inputTag = fieldInputTag.get();
                if (isSyncedComposerTag(event.target) || (inputTag !== null && event.target !== inputTag)) {
                    isFollowingKeyboard.set(false);
                    scheduleOnRN(stopFollowingKeyboard);
                    return;
                }
                // The keyboard is opening for the field, so the list follows it to the end even when it opens slowly
                scheduleOnRN(clearStopTimeout);
            },
            onMove: (event) => {
                'worklet';

                const snapshot = focusSnapshot.get();
                if (!isFollowingKeyboard.get() || !snapshot) {
                    return;
                }
                const startProgress = followStartProgress.get() ?? event.progress;
                followStartProgress.set(startProgress);
                // Measured late, the list follows the keyboard over what is left of its movement, starting from where it is
                const share = startProgress < 1 ? (event.progress - startProgress) / (1 - startProgress) : 1;
                scrollListTowardCenter(snapshot, share);
            },
            onEnd: (event) => {
                'worklet';

                if (!isFollowingKeyboard.get()) {
                    return;
                }
                const isKeyboardOpen = event.height > 0;
                const snapshot = focusSnapshot.get();
                if (isKeyboardOpen && snapshot) {
                    scrollListTowardCenter(snapshot, 1);
                }
                scheduleOnRN(finishFollowingKeyboard, isKeyboardOpen);
            },
        },
        [finishFollowingKeyboard, clearStopTimeout, stopFollowingKeyboard, scrollListTowardCenter],
    );

    const takeOverCentering = () => {
        stopCenteringPreviousField?.();
        stopFollowingKeyboard();
        stopCenteringPreviousField = stopFollowingKeyboard;
    };

    const followKeyboard = () => {
        takeOverCentering();

        const targets = getScrollTargets();
        if (!targets) {
            return;
        }
        const {list, scroller, field} = targets;
        scrollerRef(scroller);
        isFollowingKeyboard.set(true);
        isFollowingKeyboardRef.current = true;
        scroller.measureInWindow((scrollerX, scrollerY, scrollerWidth, scrollerHeight) => {
            field.measureInWindow((fieldX, fieldY, fieldWidth, fieldHeight) => {
                if (!isFollowingKeyboardRef.current) {
                    return;
                }
                const offset = list.getAbsoluteLastScrollOffset?.() ?? scrollOffsetRef.current;
                focusSnapshot.set({distanceFromListBottom: scrollerY + scrollerHeight - (fieldY + fieldHeight / 2) + offset, fieldHeight, offset});
            });
        });

        // With a hardware keyboard no software one shows and the field stays in sight, and a touch may not focus the field
        // at all, so stop waiting. Otherwise the next keyboard, opened for another input, would move the list to this field.
        timeoutRef.current = setTimeout(stopFollowingKeyboard, CONST.MAX_TRANSITION_DURATION_MS);
    };

    // iOS starts the keyboard before the focus reaches JS, and a busy JS thread can delay the focus by most of the keyboard's
    // movement, so the field is measured as soon as it's touched, while the keyboard is still closed
    const prepareCentering = () => {
        if (isKeyboardShownRef.current) {
            return;
        }
        followKeyboard();
    };

    const centerField = (event: FocusEvent) => {
        // The keyboard is already up when focus moves here from another input. If that was the composer, it collapses as
        // soon as the keyboard moves to this field, which is before the focus reaches JS, so the list has its final size.
        if (isKeyboardShownRef.current) {
            takeOverCentering();
            timeoutRef.current = setTimeout(scrollFieldToCenter, CONST.ANIMATION_IN_TIMING);
            return;
        }

        // The touch that focused the field already measured it, and the list may be following the keyboard by now
        if (!isFollowingKeyboardRef.current) {
            followKeyboard();
        }
        // With the field focused, the keyboard's events tell whether the keyboard opens for it. The wait for the keyboard
        // still ends on its own, as a hardware keyboard never opens one, and the list would otherwise go back to where the
        // field was focused once the on-screen keyboard is brought up later. A field with no list to scroll isn't
        // following the keyboard, and the tag is only read while it is.
        fieldInputTag.set(event.nativeEvent.target);
    };

    return {fieldRef, centerField, prepareCentering, stopCentering: stopFollowingKeyboard};
};

export default useCenterFocusedField;
