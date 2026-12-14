/**
 * When another input has the keyboard, like an expense's inline amount, the composer isn't needed, so the keyboard covers
 * it instead of pushing it up and the report list keeps that space for the input. The composer slides down out of the list's
 * way on the UI thread, in step with the keyboard, so the list's bottom edge moves only one way. Hiding it from JS instead
 * would land a few frames into the keyboard animation and make the list jump back down while it follows the keyboard.
 */
import type {ComposerRef} from '@components/Composer/types';

import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

// The keyboard names the input it opens for only by its native tag, and this file only runs on native, where findNodeHandle works
// eslint-disable-next-line no-restricted-imports
import findNodeHandle from '@src/utils/findNodeHandle';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent, TextInput} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useRef, useState} from 'react';
import {PixelRatio} from 'react-native';
import {KeyboardEvents, useKeyboardHandler} from 'react-native-keyboard-controller';
import {makeMutable, useAnimatedReaction, useAnimatedStyle, useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type UseCollapseComposerBehindKeyboard from './types';

/**
 * The native tags of the report composers, so code running on the UI thread can tell from a keyboard event's target that
 * the keyboard opened for the composer
 */
const composerTags = makeMutable<number[]>([]);

function getComposerTag(composer: ComposerRef | ComponentRef<typeof TextInput> | null): number | null {
    return findNodeHandle(composer && 'measure' in composer ? composer : null);
}

function getComposerTags(): number[] {
    return [getComposerTag(ReportActionComposeFocusManager.composerRef.current), getComposerTag(ReportActionComposeFocusManager.sidePanelComposerRef.current)].filter(
        (tag): tag is number => tag !== null,
    );
}

const useCollapseComposerBehindKeyboard: UseCollapseComposerBehindKeyboard = () => {
    const footerHeight = useSharedValue(0);
    // The JS thread compares against this rather than the shared value, which it would have to read back from the UI thread
    const storedFooterHeightRef = useRef(0);
    const isCollapsing = useSharedValue(false);
    // How far the keyboard has opened. It's kept apart from `isCollapsing`, so a decision that is corrected later, even
    // after the keyboard has stopped, still moves the composer.
    const keyboardProgress = useSharedValue(0);
    const isKeyboardMovingBetweenInputs = useSharedValue(false);
    const [isCollapsed, setIsCollapsed] = useState(false);

    // Coming back to a report gives the focus manager that report's composer without rendering this footer. Reading the
    // screen's focus renders it, so the effect below picks that composer up.
    useIsFocused();

    // The composer can mount or change on any render, and the keyboard handler has to know it before the keyboard opens
    useEffect(() => {
        composerTags.set(getComposerTags());
    });

    // The tags above can still be stale, like when the composer mounted after the footer last rendered. The keyboard event
    // reaches JS a frame or two after the handler below decided, so it corrects a wrong decision before it shows much.
    useEffect(() => {
        const subscription = KeyboardEvents.addListener('keyboardWillShow', (event) => {
            const tags = getComposerTags();
            composerTags.set(tags);
            isCollapsing.set(!tags.includes(event.target));
        });
        return () => subscription.remove();
    }, [isCollapsing]);

    useKeyboardHandler(
        {
            onStart: (event) => {
                'worklet';

                // The keyboard opens, or moves to another input, when it will end up open
                const willKeyboardBeOpen = event.progress === 1;
                // An open keyboard that moves to another input only changes its height, if it moves at all. Its progress
                // then isn't how far it has opened: iOS reports its position against the new height, which starts below
                // or above 1. The keyboard stays fully open instead, so the composer moves at once rather than when the
                // keyboard stops.
                isKeyboardMovingBetweenInputs.set(willKeyboardBeOpen && keyboardProgress.get() === 1);
                if (willKeyboardBeOpen) {
                    isCollapsing.set(!composerTags.get().includes(event.target));
                }
            },
            onMove: (event) => {
                'worklet';

                if (isKeyboardMovingBetweenInputs.get()) {
                    return;
                }
                keyboardProgress.set(Math.min(1, Math.max(0, event.progress)));
            },
            onEnd: (event) => {
                'worklet';

                isKeyboardMovingBetweenInputs.set(false);
                keyboardProgress.set(Math.min(1, Math.max(0, event.progress)));
                if (event.progress === 0) {
                    isCollapsing.set(false);
                }
            },
        },
        [],
    );

    // Screen readers skip the composer while the keyboard covers it
    useAnimatedReaction(
        () => isCollapsing.get() && keyboardProgress.get() === 1,
        (isCovered, wasCovered) => {
            if (isCovered === (wasCovered ?? false)) {
                return;
            }
            scheduleOnRN(setIsCollapsed, isCovered);
        },
    );

    // The parent clips its overflow, so the composer slides out of sight below it, behind the keyboard
    const collapseStyle = useAnimatedStyle(() => ({
        marginBottom: isCollapsing.get() ? -footerHeight.get() * keyboardProgress.get() : 0,
    }));

    // The negative margin doesn't change the footer's own size, so this always reads the composer's full height
    const storeFooterHeight = (event: LayoutChangeEvent) => {
        const measuredHeight = event.nativeEvent.layout.height;
        // The margin moves the footer, and for the same content Yoga reports one of two pixel heights next to each other
        // depending on where the footer sits, so a change of one pixel is not a real change and must not move it again
        if (Math.abs(PixelRatio.getPixelSizeForLayoutSize(measuredHeight) - PixelRatio.getPixelSizeForLayoutSize(storedFooterHeightRef.current)) <= 1) {
            return;
        }
        storedFooterHeightRef.current = measuredHeight;
        footerHeight.set(measuredHeight);
    };

    return {collapseStyle, storeFooterHeight, isCollapsed};
};

export default useCollapseComposerBehindKeyboard;
export {composerTags, getComposerTags};
