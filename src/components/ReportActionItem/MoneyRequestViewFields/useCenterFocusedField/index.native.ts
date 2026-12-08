/**
 * Scrolls the report's list so a field of the expense view the user focuses sits in the middle of the space the
 * keyboard leaves between the header and the composer. The list is inverted and keeps its newest end in place when the
 * keyboard shrinks it, so a field near the top of the expense, like the amount, would otherwise slide under the header.
 */
import useKeyboardShownRef from '@hooks/useKeyboardShownRef';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import {EXTRA_SCROLL_PADDING} from '@libs/getScrollDeltaToReveal';

import {useActionListContext} from '@pages/inbox/ActionListContext';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';
import type Reanimated from 'react-native-reanimated';

import {useEffect, useRef} from 'react';
import {useKeyboardHandler} from 'react-native-keyboard-controller';
import {scrollTo, useAnimatedRef, useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type UseCenterFocusedField from './types';

type MeasurableNode = Pick<ComponentRef<typeof View>, 'measureInWindow'>;

/** Where the list and the field were when the field was focused, in window coordinates */
type FocusSnapshot = {
    listTop: number;
    listHeight: number;
    fieldCenter: number;
    fieldHeight: number;
    offset: number;

    /** How far the keyboard had opened, from 0 for closed to 1 for open */
    keyboardProgress: number;
};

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

/**
 * Where the field's middle goes: the list's middle, unless the field is too tall to fit there with the hint or error
 * below its input. Its top then goes to the list's top instead, which keeps the input in sight.
 */
function getFieldTargetCenter(listTop: number, listHeight: number, fieldHeight: number): number {
    'worklet';

    return Math.max(listTop + listHeight / 2, listTop + EXTRA_SCROLL_PADDING + fieldHeight / 2);
}

/** The list offset that, once the keyboard has opened by `keyboardProgress`, has moved the field that far toward the middle of the list */
function getOffsetFollowingKeyboard(snapshot: FocusSnapshot, keyboardProgress: number, keyboardHeight: number, bottomSafeAreaPadding: number): number {
    'worklet';

    // The keyboard also covers the bottom safe area padding below the composer, so the list loses the rest of its height
    const listShrinkLeft = (keyboardHeight - bottomSafeAreaPadding) * (1 - snapshot.keyboardProgress);
    // The inverted list keeps its offset while it shrinks, so the field rises along with the list's bottom edge
    const finalFieldCenter = snapshot.fieldCenter - listShrinkLeft;
    const finalTargetCenter = getFieldTargetCenter(snapshot.listTop, snapshot.listHeight - listShrinkLeft, snapshot.fieldHeight);
    const share = snapshot.keyboardProgress < 1 ? Math.min(1, Math.max(0, (keyboardProgress - snapshot.keyboardProgress) / (1 - snapshot.keyboardProgress))) : 1;
    // The list is inverted, so its offset grows toward the top of the expense: a higher offset moves the field down
    return Math.max(0, snapshot.offset + (finalTargetCenter - finalFieldCenter) * share);
}

const useCenterFocusedField: UseCenterFocusedField = () => {
    const {getListRef, scrollOffsetRef} = useActionListContext();
    const isKeyboardShownRef = useKeyboardShownRef();
    const {paddingBottom: bottomSafeAreaPadding} = useSafeAreaPaddings(true);
    const fieldRef = useRef<ComponentRef<typeof View>>(null);
    const scrollerRef = useAnimatedRef<Reanimated.ScrollView>();
    const isFollowingKeyboard = useSharedValue(false);
    // The JS thread reads this instead of the shared value, as a shared value set on the JS thread only reaches the UI thread later, and reading it back before then returns the old value
    const isFollowingKeyboardRef = useRef(false);
    const focusSnapshot = useSharedValue<FocusSnapshot | null>(null);
    const keyboardHeight = useSharedValue(0);
    const keyboardProgress = useSharedValue(0);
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

    const stopFollowingKeyboard = () => {
        isFollowingKeyboard.set(false);
        isFollowingKeyboardRef.current = false;
        focusSnapshot.set(null);
        if (!timeoutRef.current) {
            return;
        }
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
    };

    useEffect(() => stopFollowingKeyboard, [stopFollowingKeyboard]);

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

    const finishFollowingKeyboard = (shouldCenterField: boolean) => {
        stopFollowingKeyboard();
        if (shouldCenterField) {
            scrollFieldToCenter();
        }
    };

    // The list scrolls on the UI thread in step with the keyboard, rather than once the keyboard has opened, so the field
    // moves once, straight to the middle, instead of first sliding under the header. Scrolling before the list has
    // shrunk would be cut short, as the list can't scroll past its oldest end.
    useKeyboardHandler(
        {
            onStart: (event) => {
                'worklet';

                if (event.height > 0) {
                    keyboardHeight.set(event.height);
                }
            },
            onMove: (event) => {
                'worklet';

                keyboardProgress.set(event.progress);
                const snapshot = focusSnapshot.get();
                if (!isFollowingKeyboard.get() || !snapshot) {
                    return;
                }
                scrollTo(scrollerRef, 0, getOffsetFollowingKeyboard(snapshot, event.progress, keyboardHeight.get(), bottomSafeAreaPadding), false);
            },
            onEnd: (event) => {
                'worklet';

                keyboardProgress.set(event.progress);
                if (!isFollowingKeyboard.get()) {
                    return;
                }
                const snapshot = focusSnapshot.get();
                const isKeyboardOpen = event.height > 0;
                if (isKeyboardOpen && snapshot) {
                    scrollTo(scrollerRef, 0, getOffsetFollowingKeyboard(snapshot, 1, keyboardHeight.get(), bottomSafeAreaPadding), false);
                }
                // Without a snapshot the keyboard opened before the field was measured, so the field is centered now that the list has its final size
                scheduleOnRN(finishFollowingKeyboard, isKeyboardOpen && !snapshot);
            },
        },
        [bottomSafeAreaPadding, finishFollowingKeyboard],
    );

    const centerField = () => {
        stopCenteringPreviousField?.();
        stopFollowingKeyboard();
        stopCenteringPreviousField = stopFollowingKeyboard;

        // The keyboard is already up when focus moves between fields, so the list has its final size
        if (isKeyboardShownRef.current) {
            timeoutRef.current = setTimeout(scrollFieldToCenter, CONST.ANIMATION_IN_TIMING);
            return;
        }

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
                focusSnapshot.set({
                    listTop: scrollerY,
                    listHeight: scrollerHeight,
                    fieldCenter: fieldY + fieldHeight / 2,
                    fieldHeight,
                    offset: list.getAbsoluteLastScrollOffset?.() ?? scrollOffsetRef.current,
                    keyboardProgress: keyboardProgress.get(),
                });
            });
        });

        // With a hardware keyboard no software one shows and the field stays in sight, so stop waiting. Otherwise the next
        // keyboard, opened for another input like the composer, would move the list to this field.
        timeoutRef.current = setTimeout(stopFollowingKeyboard, CONST.MAX_TRANSITION_DURATION_MS);
    };

    return {fieldRef, centerField};
};

export default useCenterFocusedField;
