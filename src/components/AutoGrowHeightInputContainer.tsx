/**
 * Measures the vertical space available to a right-hand-panel text input and reports it to the child so the input can auto-grow while keeping submit controls visible.
 */
import useKeyboardState from '@hooks/useKeyboardState';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import captureInputScrolledToEnd from '@libs/captureInputScrolledToEnd';
import getKeyboardHeight from '@libs/getKeyboardHeight';
import measureAutoGrowContent from '@libs/measureAutoGrowContent';
import measureAutoGrowSlot from '@libs/measureAutoGrowSlot';

import variables from '@styles/variables';

import type {ComponentRef, ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useLayoutEffect, useRef, useState} from 'react';
import {Platform, View} from 'react-native';

import ScrollView from './ScrollView';

type AutoGrowHeightInputContainerProps = {
    /** Render prop that receives the measured maximum height available to the auto-growing input. */
    children: (maxAutoGrowHeight: number) => ReactNode;

    /** Style applied to the outer scroll container. */
    style?: StyleProp<ViewStyle>;

    /** Preserves a one-line web input slot inside a constrained form when the viewport is very short. */
    shouldKeepMinimumHeight?: boolean;

    /** Uses web viewport deltas when a panel's resized allocation has not emitted onLayout yet. Disable for fixed-height popovers. */
    shouldUseWebViewportHeightFallback?: boolean;
};

type MeasurementPhase = 'normal' | 'clamp' | 'probe' | 'floor';
type PendingNativeLayout = {
    baseHeight: number;
    layoutHeight: number;
};
type SettledNativeLayoutChange = PendingNativeLayout & {
    time: number;
};

function areHeightsEqual(firstHeight: number, secondHeight: number) {
    return Math.abs(firstHeight - secondHeight) < 1;
}

function isLayoutEmpty(width: number, height: number) {
    return width === 0 && height === 0;
}

// Content below the input never squeezes it under the fixed cap these inputs had before they could grow.
// On a short screen with the keyboard open, a long approver list left one row for the rejection reason. Content that does not fit scrolls in the slot instead.
// A slot that keeps a minimum height grows to hold the input at that cap, so the form scrolls as it did before. Any other slot can only hold what it is given.
function getMinimumAutoGrowHeight(availableHeight: number, shouldKeepMinimumHeight: boolean) {
    return shouldKeepMinimumHeight ? variables.textInputAutoGrowMaxHeight : Math.min(variables.textInputAutoGrowMaxHeight, availableHeight);
}

// The probe renders the input at its one-row height to measure the content around it. Markdown inputs never get shorter than variables.inputHeight,
// which grows above componentSizeLarge with a large font. Probing below it measured too much content around the input, so the cap settled short of
// the slot and the next layout clamped and probed again, forever.
function getProbeAutoGrowHeight() {
    return Math.max(variables.componentSizeLarge, variables.inputHeight);
}

// On iOS a screen opened with its input focused can lay the slot out at its keyboard-open size just before the keyboard state updates (about 30ms on an iPhone SE).
// A settled layout change that matches the keyboard this soon before it is that keyboard, not an unrelated resize.
const KEYBOARD_LAYOUT_LEAD_TIME = 500;

function AutoGrowHeightInputContainer({children, style, shouldKeepMinimumHeight = false, shouldUseWebViewportHeightFallback = true}: AutoGrowHeightInputContainerProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {windowHeight} = useWindowDimensions();
    const {isKeyboardActive, isKeyboardShown, isKeyboardAnimatingRef, keyboardActiveHeight, keyboardHeight} = useKeyboardState();
    const {bottom} = useSafeAreaInsets();
    // The same bottom padding that forms reserve for the safe area. On iOS it is only part of the inset.
    const {paddingBottom: reservedBottomSafeArea} = useSafeAreaPaddings(true);
    const isNativePlatform = Platform.OS !== 'web';
    // Android resizes the screen for the keyboard, so its exact layout already includes the keyboard. Subtracting it again would double-count it when the layout arrives first.
    const isIOS = Platform.OS === 'ios';
    const isAndroid = Platform.OS === 'android';
    // The form already reserves the bottom safe area padding, and the keyboard covers it, so the slot only loses the part of the keyboard above that padding.
    // Subtracting the full keyboard left the slot that much shorter while the keyboard opened, and that much taller while it closed, until keyboardDidShow or keyboardDidHide measured it.
    // Subtracting the whole inset instead of the reserved padding left the slot too tall by the rest of the inset, so the input shrank again after the keyboard
    // settled. iOS keeps a text view's scroll position when it shrinks, so that hid the line with the caret.
    const nativeKeyboardHeight =
        isIOS && (isKeyboardActive || isKeyboardShown)
            ? Math.max((keyboardActiveHeight > 0 ? getKeyboardHeight(keyboardActiveHeight, bottom) : keyboardHeight) - reservedBottomSafeArea, 0)
            : 0;
    // Android shrinks the screen only after the keyboard has started to open, so the opening keyboard's height is known before the slot shrinks.
    const androidKeyboardHeight = isAndroid && isKeyboardActive && keyboardActiveHeight > 0 ? getKeyboardHeight(keyboardActiveHeight, bottom) : 0;
    const availableHeightRef = useRef<number>(variables.textInputAutoGrowMaxHeight);
    const viewportHeightRef = useRef(windowHeight);
    const keyboardHeightRef = useRef(nativeKeyboardHeight);
    const lastExactContainerHeightRef = useRef<number | null>(null);
    const containerRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const keyboardBaselineHeightRef = useRef<number | null>(null);
    const settledKeyboardHeightRef = useRef(keyboardHeight);
    const pendingNativeLayoutRef = useRef<PendingNativeLayout | null>(null);
    const settledNativeLayoutChangeRef = useRef<SettledNativeLayoutChange | null>(null);
    const androidKeyboardHeightRef = useRef(androidKeyboardHeight);
    const lastAndroidSlotShrinkTimeRef = useRef(0);
    // The slot height the input is sized for while the keyboard opens, until Android shrinks the slot to it or the keyboard is shown.
    const predictedAndroidSlotHeightRef = useRef<number | null>(null);
    // The height of the content around the input, from the last measurement that probed it. Unknown until a probe runs.
    const reservedContentHeightRef = useRef<number | null>(null);
    const nativeKeyboardFallbackRef = useRef(false);
    const contentRef = useRef<ComponentRef<typeof View>>(null);
    const contentLayoutRef = useRef({width: 0, height: 0});
    const containerWidthRef = useRef(0);
    const measurementGenerationRef = useRef(0);
    const measurementPhaseRef = useRef<MeasurementPhase>('normal');
    // The content height, the cap it was measured at and the height of the content around the input, if known, when the last clamp or probe settled.
    // A floor clears it.
    const settledContentRef = useRef<{contentHeight: number; maxAutoGrowHeight: number; reservedContentHeight: number | null} | null>(null);
    const maxAutoGrowHeightRef = useRef<number>(variables.textInputAutoGrowMaxHeight);
    const renderedMaxAutoGrowHeightRef = useRef<number>(variables.textInputAutoGrowMaxHeight);
    const [measurementPhase, setMeasurementPhase] = useState<MeasurementPhase>('normal');
    const [measurementRequestVersion, setMeasurementRequestVersion] = useState(0);
    const [maxAutoGrowHeight, setMaxAutoGrowHeight] = useState<number>(variables.textInputAutoGrowMaxHeight);
    const restoreInputScrollRef = useRef<(() => void) | undefined>(undefined);
    const hasMeasuredInitialSlotRef = useRef(false);
    // When the slot cannot hold its content with the input at the fixed cap, the height these inputs had before they could grow, it grows to hold all of it,
    // and the form scrolls as it did then. Nothing scrolls inside the slot, so the input's label, its error and the content below it are never hidden there.
    const [minimumSlotHeight, setMinimumSlotHeight] = useState(0);
    const minimumSlotHeightRef = useRef(0);
    const floorCapRef = useRef<number>(variables.textInputAutoGrowMaxHeight);
    const updateMinimumSlotHeight = (nextMinimumSlotHeight: number) => {
        // Only forms that keep a minimum slot height let the slot hold its content. In the others the slot follows its parent.
        if (!shouldKeepMinimumHeight || areHeightsEqual(nextMinimumSlotHeight, minimumSlotHeightRef.current)) {
            return;
        }
        minimumSlotHeightRef.current = nextMinimumSlotHeight;
        setMinimumSlotHeight(nextMinimumSlotHeight);
    };

    const startMeasurement = (phase: Exclude<MeasurementPhase, 'normal'>, nextMaxAutoGrowHeight: number, shouldReplaceActiveMeasurement = false) => {
        if (!shouldReplaceActiveMeasurement && measurementPhaseRef.current === phase && maxAutoGrowHeightRef.current === nextMaxAutoGrowHeight) {
            return;
        }

        // Keep the first capture until the measurement settles. A later one runs after the cap already changed, when the input may have scrolled away from its end.
        if (!restoreInputScrollRef.current) {
            // An error can push settled content past the slot after Save has taken focus. On initial layout or a viewport resize, only follow the focused input.
            const shouldIncludeUnfocusedInput = phase === 'probe' && measurementPhaseRef.current === 'normal';
            restoreInputScrollRef.current = captureInputScrolledToEnd(contentRef.current, shouldIncludeUnfocusedInput);
        }
        measurementGenerationRef.current += 1;
        reservedContentHeightRef.current = null;
        measurementPhaseRef.current = phase;
        maxAutoGrowHeightRef.current = nextMaxAutoGrowHeight;
        setMeasurementPhase(phase);
        setMeasurementRequestVersion((currentVersion) => currentVersion + 1);
        setMaxAutoGrowHeight(nextMaxAutoGrowHeight);
    };

    // When only the slot height changes, the content around the input keeps its height, so the new cap is known without measuring it again.
    // A new measurement on Android first grows the input to the whole slot, then shrinks it to one row, and its content is hidden until the last pass.
    const applyAndroidSlotHeight = (nextAvailableHeight: number) => {
        const reservedContentHeight = reservedContentHeightRef.current;
        if (!isAndroid || reservedContentHeight === null || measurementPhaseRef.current !== 'normal' || minimumSlotHeightRef.current > 0) {
            return false;
        }

        const nextMaxAutoGrowHeight = nextAvailableHeight - reservedContentHeight;
        if (nextMaxAutoGrowHeight < getMinimumAutoGrowHeight(nextAvailableHeight, shouldKeepMinimumHeight)) {
            return false;
        }

        availableHeightRef.current = nextAvailableHeight;
        if (areHeightsEqual(nextMaxAutoGrowHeight, maxAutoGrowHeightRef.current)) {
            return true;
        }
        if (!restoreInputScrollRef.current) {
            restoreInputScrollRef.current = captureInputScrolledToEnd(contentRef.current);
        }
        maxAutoGrowHeightRef.current = nextMaxAutoGrowHeight;
        setMaxAutoGrowHeight(nextMaxAutoGrowHeight);
        return true;
    };

    // On web the first onLayout arrives after paint, so a long value painted at the default cap first and then jumped to the slot height.
    // The slot is already laid out here, so measure it before the first paint.
    useLayoutEffect(() => {
        if (hasMeasuredInitialSlotRef.current) {
            return;
        }

        hasMeasuredInitialSlotRef.current = true;
        measureAutoGrowSlot(containerRef.current?.getNativeScrollRef() ?? null, (slotHeight) => {
            const availableHeight = Math.max(slotHeight, variables.componentSizeLarge);
            availableHeightRef.current = availableHeight;
            startMeasurement('clamp', availableHeight);
        });
    }, [startMeasurement]);

    useLayoutEffect(() => {
        renderedMaxAutoGrowHeightRef.current = maxAutoGrowHeight;
    }, [maxAutoGrowHeight]);

    // A cap change can hide the last line, so restore the scroll position once the new cap is applied.
    useLayoutEffect(() => {
        restoreInputScrollRef.current?.();
        if (measurementPhase !== 'normal') {
            return;
        }
        restoreInputScrollRef.current = undefined;
    }, [maxAutoGrowHeight, measurementPhase]);

    useLayoutEffect(() => {
        const previousViewportHeight = viewportHeightRef.current;
        if (isNativePlatform || !shouldUseWebViewportHeightFallback || windowHeight === previousViewportHeight) {
            return;
        }

        viewportHeightRef.current = windowHeight;
        // A slot held at its minimum height does not follow the window and emits no layout, so the estimate stays within that minimum and the slot as laid out now.
        let availableHeight = Math.max(availableHeightRef.current + windowHeight - previousViewportHeight, minimumSlotHeightRef.current, variables.componentSizeLarge);
        if (windowHeight > previousViewportHeight) {
            // On web the slot is read synchronously, so the estimate below already includes it.
            measureAutoGrowSlot(containerRef.current?.getNativeScrollRef() ?? null, (slotHeight) => {
                availableHeight = Math.max(Math.min(availableHeight, slotHeight), variables.componentSizeLarge);
            });
        }
        availableHeightRef.current = availableHeight;
        startMeasurement('clamp', availableHeight);
    }, [isNativePlatform, shouldUseWebViewportHeightFallback, startMeasurement, windowHeight]);

    useLayoutEffect(() => {
        const previousKeyboardHeight = keyboardHeightRef.current;
        if (nativeKeyboardHeight === previousKeyboardHeight) {
            return;
        }

        const keyboardHeightDelta = nativeKeyboardHeight - previousKeyboardHeight;
        keyboardBaselineHeightRef.current = availableHeightRef.current;
        // A native layout can arrive before the keyboard context update. Do not apply the same transition twice when that exact layout already accounts for it.
        const pendingNativeLayout = pendingNativeLayoutRef.current;
        const expectedLayoutHeight = pendingNativeLayout ? Math.max(pendingNativeLayout.baseHeight - keyboardHeightDelta, variables.componentSizeLarge) : 0;
        const settledNativeLayoutChange = settledNativeLayoutChangeRef.current;
        settledNativeLayoutChangeRef.current = null;
        const didSettledLayoutAccountForKeyboard =
            isIOS &&
            !pendingNativeLayout &&
            !!settledNativeLayoutChange &&
            Date.now() - settledNativeLayoutChange.time < KEYBOARD_LAYOUT_LEAD_TIME &&
            areHeightsEqual(settledNativeLayoutChange.layoutHeight, availableHeightRef.current) &&
            areHeightsEqual(settledNativeLayoutChange.baseHeight - settledNativeLayoutChange.layoutHeight, keyboardHeightDelta);
        const didExactLayoutAccountForKeyboard = (!!pendingNativeLayout && areHeightsEqual(pendingNativeLayout.layoutHeight, expectedLayoutHeight)) || didSettledLayoutAccountForKeyboard;
        keyboardHeightRef.current = nativeKeyboardHeight;
        pendingNativeLayoutRef.current = null;
        nativeKeyboardFallbackRef.current = !didExactLayoutAccountForKeyboard;
        const availableHeight = didExactLayoutAccountForKeyboard ? availableHeightRef.current : Math.max(availableHeightRef.current - keyboardHeightDelta, variables.componentSizeLarge);
        availableHeightRef.current = availableHeight;
        startMeasurement('clamp', availableHeight);
    }, [isIOS, nativeKeyboardHeight, startMeasurement]);

    // Android shrinks the slot for the keyboard a few hundred milliseconds after the keyboard starts to open. Sizing the input only then kept it at its
    // old height for a moment, so the slot cut off its label, its last line and the content below it. Size it for the keyboard as soon as it starts to open.
    useLayoutEffect(() => {
        const previousAndroidKeyboardHeight = androidKeyboardHeightRef.current;
        androidKeyboardHeightRef.current = androidKeyboardHeight;
        // A slot that shrank just before this, or that is still shrunk for a keyboard that has not finished hiding, already accounts for the keyboard.
        // Subtracting it again would leave the input too short.
        if (previousAndroidKeyboardHeight !== 0 || androidKeyboardHeight <= 0 || keyboardHeight !== 0 || Date.now() - lastAndroidSlotShrinkTimeRef.current < KEYBOARD_LAYOUT_LEAD_TIME) {
            return;
        }

        const predictedSlotHeight = Math.max(availableHeightRef.current - androidKeyboardHeight, variables.componentSizeLarge);
        if (areHeightsEqual(predictedSlotHeight, availableHeightRef.current) || !applyAndroidSlotHeight(predictedSlotHeight)) {
            return;
        }
        predictedAndroidSlotHeightRef.current = predictedSlotHeight;
    }, [androidKeyboardHeight, applyAndroidSlotHeight, keyboardHeight]);

    // Android emits no layout when the slot keeps its size, as in a form the keyboard does not resize. Once the keyboard is shown, or starts to hide
    // before the slot shrank, measure the slot so the input does not stay sized for a keyboard that did not shrink it.
    useLayoutEffect(() => {
        if (predictedAndroidSlotHeightRef.current === null || (isKeyboardActive && keyboardHeight === 0)) {
            return;
        }

        let isCancelled = false;
        containerRef.current?.getNativeScrollRef()?.measure((_x, _y, _width, measuredHeight) => {
            if (isCancelled || predictedAndroidSlotHeightRef.current === null) {
                return;
            }

            predictedAndroidSlotHeightRef.current = null;
            const slotHeight = Math.max(measuredHeight, variables.componentSizeLarge);
            if (areHeightsEqual(slotHeight, availableHeightRef.current) || applyAndroidSlotHeight(slotHeight)) {
                return;
            }
            availableHeightRef.current = slotHeight;
            startMeasurement('clamp', slotHeight);
        });

        return () => {
            isCancelled = true;
        };
    }, [applyAndroidSlotHeight, isKeyboardActive, keyboardHeight, startMeasurement]);

    // The keyboard-derived slot rarely matches the real allocation, because the form already reserves the bottom safe area that the keyboard covers.
    // While it differs, layouts during the animation are ignored, and none arrives after it ends, so the cap would stay wrong.
    // keyboardHeight changes only on keyboardDidShow and keyboardDidHide, once the keyboard has settled, so measure the real slot then.
    useLayoutEffect(() => {
        if (!isIOS || keyboardHeight === settledKeyboardHeightRef.current) {
            return;
        }

        settledKeyboardHeightRef.current = keyboardHeight;
        let isCancelled = false;
        containerRef.current?.getNativeScrollRef()?.measure((_x, _y, _width, measuredHeight) => {
            if (isCancelled) {
                return;
            }

            const settledHeight = Math.max(measuredHeight, variables.componentSizeLarge);
            const baselineHeight = keyboardBaselineHeightRef.current;
            // A slot that did not move is not resized by the keyboard, so the keyboard estimate stays the only way to keep the input above it.
            if (keyboardHeight !== settledKeyboardHeightRef.current || baselineHeight === null || areHeightsEqual(settledHeight, baselineHeight)) {
                return;
            }

            pendingNativeLayoutRef.current = null;
            nativeKeyboardFallbackRef.current = false;
            lastExactContainerHeightRef.current = settledHeight;
            if (areHeightsEqual(settledHeight, availableHeightRef.current)) {
                return;
            }

            availableHeightRef.current = settledHeight;
            startMeasurement('clamp', settledHeight);
        });

        return () => {
            isCancelled = true;
        };
    }, [isIOS, keyboardHeight, startMeasurement]);

    useLayoutEffect(() => {
        if (measurementPhase === 'normal') {
            return;
        }

        const measurementGeneration = measurementGenerationRef.current;
        let isCancelled = false;
        measureAutoGrowContent(contentRef.current, (contentHeight) => {
            if (isCancelled || measurementGeneration !== measurementGenerationRef.current) {
                return;
            }

            const availableHeight = availableHeightRef.current;
            let reservedContentHeight = Math.max(0, contentHeight - getProbeAutoGrowHeight());
            if (measurementPhase === 'clamp' && contentHeight > availableHeight && maxAutoGrowHeight > variables.componentSizeLarge) {
                // On Android the probe below renders the input at one row, and that frame is shown. While the keyboard opens, the slot shrinks in
                // several steps and each step probed again, so the input flickered. When the cap holds the input, the rest of the content is what
                // the probe would measure. It holds it when the input got shorter as its cap went down, or when the content around it kept its height.
                const settledContent = settledContentRef.current;
                const isInputHeldAtCap =
                    !!settledContent &&
                    (settledContent.reservedContentHeight === null
                        ? maxAutoGrowHeight < settledContent.maxAutoGrowHeight && contentHeight < settledContent.contentHeight - 1
                        : areHeightsEqual(contentHeight - maxAutoGrowHeight, settledContent.reservedContentHeight));
                if (!isAndroid || !isInputHeldAtCap) {
                    startMeasurement('probe', getProbeAutoGrowHeight());
                    return;
                }
                reservedContentHeight = contentHeight - maxAutoGrowHeight;
            } else if (measurementPhase === 'clamp') {
                if (contentHeight > availableHeight) {
                    // Already at one row and the slot still cannot hold it. A slot that keeps a minimum height grows to hold the fixed cap, any other keeps one row.
                    floorCapRef.current = shouldKeepMinimumHeight ? variables.textInputAutoGrowMaxHeight : variables.componentSizeLarge;
                    startMeasurement('floor', variables.textInputAutoGrowMaxHeight);
                    return;
                }
                // The content fits with the input uncapped, so the slot needs no more than this content. A shorter value lowers the minimum.
                if (minimumSlotHeightRef.current > 0) {
                    updateMinimumSlotHeight(Math.min(minimumSlotHeightRef.current, contentHeight));
                }
                // A slot held at its minimum has no room beyond its content. Capping the input at the whole slot let a pasted value fill it for a frame,
                // and the page scrolled after the caret. Keep the fixed cap, and the slot grows with the content instead.
                const isHeldAtMinimum = minimumSlotHeightRef.current > 0 && availableHeight <= minimumSlotHeightRef.current + 1;
                measurementPhaseRef.current = 'normal';
                setMeasurementPhase('normal');
                settledContentRef.current = {contentHeight, maxAutoGrowHeight, reservedContentHeight: null};
                if (shouldKeepMinimumHeight && isHeldAtMinimum && maxAutoGrowHeight > variables.textInputAutoGrowMaxHeight) {
                    settledContentRef.current = null;
                    maxAutoGrowHeightRef.current = variables.textInputAutoGrowMaxHeight;
                    setMaxAutoGrowHeight(variables.textInputAutoGrowMaxHeight);
                }
                return;
            }

            if (measurementPhase === 'floor') {
                // The content with the input at the fixed cap is what the slot must hold.
                settledContentRef.current = null;
                updateMinimumSlotHeight(contentHeight);
                measurementPhaseRef.current = 'normal';
                maxAutoGrowHeightRef.current = floorCapRef.current;
                setMeasurementPhase('normal');
                setMaxAutoGrowHeight(floorCapRef.current);
                return;
            }

            const minimumAutoGrowHeight = getMinimumAutoGrowHeight(availableHeight, shouldKeepMinimumHeight);
            if (availableHeight - reservedContentHeight < minimumAutoGrowHeight) {
                // The content around the input leaves it less than the fixed cap, so the floor holds. Measure the content at the fixed cap first.
                floorCapRef.current = minimumAutoGrowHeight;
                startMeasurement('floor', variables.textInputAutoGrowMaxHeight);
                return;
            }
            reservedContentHeightRef.current = reservedContentHeight;
            measurementPhaseRef.current = 'normal';
            maxAutoGrowHeightRef.current = availableHeight - reservedContentHeight;
            settledContentRef.current = {contentHeight: availableHeight, maxAutoGrowHeight: maxAutoGrowHeightRef.current, reservedContentHeight};
            setMeasurementPhase('normal');
            setMaxAutoGrowHeight(maxAutoGrowHeightRef.current);
        });

        return () => {
            isCancelled = true;
        };
    }, [isAndroid, maxAutoGrowHeight, measurementPhase, measurementRequestVersion, shouldKeepMinimumHeight, startMeasurement, updateMinimumSlotHeight]);

    return (
        <ScrollView
            ref={containerRef}
            // In iOS Safari, a tap on the empty space below the input (this container) moved the caret back into the input. The input blurred and
            // refocused, so the keyboard stayed open and the form then hid Save behind it. With that space not selectable, the tap blurs the input
            // as it does without this container. The content keeps the input and its messages selectable.
            style={[
                StyleUtils.getAutoGrowHeightInputContainerStyles(shouldKeepMinimumHeight),
                styles.userSelectNone,
                style,
                minimumSlotHeight > variables.componentSizeLarge && StyleUtils.getMinimumHeight(minimumSlotHeight),
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            onLayout={(event) => {
                const {height, width} = event.nativeEvent.layout;
                // On web a screen that is hidden behind the next one reports an empty layout. Clamping to it shrank a long value to one row,
                // and it grew back over several frames when the user returned. The slot is never empty while it is shown, so keep the last measurement.
                if (isLayoutEmpty(width, height)) {
                    return;
                }
                const availableHeight = Math.max(height, variables.componentSizeLarge);
                const didWidthChange = width !== containerWidthRef.current;
                const previousAvailableHeight = availableHeightRef.current;
                const isKeyboardTransitioning = isKeyboardAnimatingRef.current;
                containerWidthRef.current = width;

                if (isIOS) {
                    if (isKeyboardShown && !isKeyboardActive && lastExactContainerHeightRef.current !== null) {
                        // On iOS, keyboardWillHide clears the active height before the view finishes animating back to its expanded allocation.
                        // Ignore those intermediate layouts until keyboardDidHide so they cannot become the next keyboard-open baseline.
                        // A page that opens while the previous page's keyboard is hiding has no other layout yet, and an autofocused input can bring the
                        // keyboard back before keyboardDidHide, so nothing would measure the slot again. Its first layout is used instead.
                        viewportHeightRef.current = windowHeight;
                        // The kept slot has not changed, so the settled cap still fits it. Clamping again at the full slot grew a filled input past it,
                        // and the probe that followed shrank it to one row, on every frame of the animation. Only a new width changes how the text wraps.
                        if (didWidthChange) {
                            startMeasurement('clamp', previousAvailableHeight, true);
                        }
                        return;
                    }

                    // The exact parent allocation wins immediately. Keep a changed layout pending so a later keyboard signal can reconcile it with the old allocation.
                    const lastExactContainerHeight = lastExactContainerHeightRef.current;
                    if (lastExactContainerHeight === null) {
                        lastExactContainerHeightRef.current = availableHeight;
                        pendingNativeLayoutRef.current = null;
                        nativeKeyboardFallbackRef.current = false;
                    } else if (nativeKeyboardFallbackRef.current && areHeightsEqual(availableHeight, previousAvailableHeight)) {
                        lastExactContainerHeightRef.current = availableHeight;
                        pendingNativeLayoutRef.current = null;
                        nativeKeyboardFallbackRef.current = false;
                    } else if (nativeKeyboardFallbackRef.current && !didWidthChange) {
                        // Native can emit stale and intermediate allocations throughout the keyboard animation.
                        // Keep the keyboard-derived slot until onLayout reaches that exact allocation instead of adopting an animation frame as the next baseline.
                        // That slot is already measured, so there is nothing to measure again.
                        viewportHeightRef.current = windowHeight;
                        return;
                    } else if (pendingNativeLayoutRef.current) {
                        if (!areHeightsEqual(availableHeight, previousAvailableHeight)) {
                            pendingNativeLayoutRef.current.baseHeight = previousAvailableHeight;
                        }
                        pendingNativeLayoutRef.current.layoutHeight = availableHeight;
                        lastExactContainerHeightRef.current = availableHeight;
                    } else if (!isKeyboardTransitioning && !areHeightsEqual(availableHeight, lastExactContainerHeight)) {
                        // A settled layout change is the new exact baseline, but it must not be treated as a pending keyboard transition.
                        settledNativeLayoutChangeRef.current = {baseHeight: lastExactContainerHeight, layoutHeight: availableHeight, time: Date.now()};
                        lastExactContainerHeightRef.current = availableHeight;
                    } else if (
                        // Only associate a layout delta with the pending keyboard reconciliation while the native keyboard is animating. Settled layout changes such as rotation or an optional approver section must not become a future keyboard baseline.
                        isKeyboardTransitioning &&
                        (!areHeightsEqual(availableHeight, lastExactContainerHeight) || (nativeKeyboardFallbackRef.current && !areHeightsEqual(availableHeight, previousAvailableHeight)))
                    ) {
                        pendingNativeLayoutRef.current = {
                            baseHeight: previousAvailableHeight,
                            layoutHeight: availableHeight,
                        };
                        nativeKeyboardFallbackRef.current = false;
                        lastExactContainerHeightRef.current = availableHeight;
                    }
                }

                if (isAndroid && !didWidthChange) {
                    const predictedSlotHeight = predictedAndroidSlotHeightRef.current;
                    // The input is already sized for the opening keyboard. A taller layout before the slot reaches that size, such as the old height
                    // emitted again or a step of the shrink, would grow it back over the content below it. The slot is measured once the keyboard is shown.
                    if (predictedSlotHeight !== null && availableHeight > predictedSlotHeight + 1) {
                        viewportHeightRef.current = windowHeight;
                        return;
                    }
                    predictedAndroidSlotHeightRef.current = null;
                    if (availableHeight < previousAvailableHeight - 1) {
                        lastAndroidSlotShrinkTimeRef.current = Date.now();
                    }
                    if (!areHeightsEqual(availableHeight, previousAvailableHeight) && applyAndroidSlotHeight(availableHeight)) {
                        viewportHeightRef.current = windowHeight;
                        return;
                    }
                }

                availableHeightRef.current = availableHeight;
                viewportHeightRef.current = windowHeight;
                // Native can re-emit an unchanged allocation after the cap settles, as seen on Android. Restarting the clamp would regrow the input and flicker in a clamp and probe loop.
                if (isNativePlatform && !didWidthChange && areHeightsEqual(availableHeight, previousAvailableHeight)) {
                    return;
                }
                startMeasurement('clamp', availableHeight, didWidthChange);
            }}
        >
            <View
                ref={contentRef}
                style={styles.userSelectText}
                onLayout={(event) => {
                    const {height: contentHeight, width: contentWidth} = event.nativeEvent.layout;
                    // The content always holds the input, so an empty layout only means the screen is hidden. See the container's onLayout.
                    if (isLayoutEmpty(contentWidth, contentHeight)) {
                        return;
                    }
                    const didContentLayoutChange = contentWidth !== contentLayoutRef.current.width || contentHeight !== contentLayoutRef.current.height;
                    contentLayoutRef.current = {
                        width: contentWidth,
                        height: contentHeight,
                    };
                    const availableHeight = availableHeightRef.current;
                    const activeMeasurementPhase = measurementPhaseRef.current;
                    const activeMaxAutoGrowHeight = maxAutoGrowHeightRef.current;
                    if (activeMeasurementPhase !== 'normal') {
                        if (didContentLayoutChange) {
                            startMeasurement(activeMeasurementPhase, activeMaxAutoGrowHeight, true);
                        }
                        return;
                    }

                    // A new slot height was applied directly and its cap has not rendered yet, so this layout is still the old cap's, taller than the new slot.
                    // Probing it dropped the input to one row for a frame. The new cap's layout follows.
                    if (isAndroid && !areHeightsEqual(activeMaxAutoGrowHeight, renderedMaxAutoGrowHeightRef.current)) {
                        return;
                    }

                    // The settled cap can round a fraction of a pixel away from the allocation. Treating that as a change would measure forever.
                    if (areHeightsEqual(contentHeight, availableHeight)) {
                        return;
                    }

                    const minimumAutoGrowHeight = getMinimumAutoGrowHeight(availableHeight, shouldKeepMinimumHeight);
                    const isAtMinimumCap = areHeightsEqual(activeMaxAutoGrowHeight, minimumAutoGrowHeight);
                    if (contentHeight > availableHeight) {
                        // At the minimum cap the content overflows on purpose, or the slot grows to hold it. Probing again would settle on the same cap and
                        // repeat on every layout, and it would drop a filled input to one row for a frame each time a line is deleted. The cap is measured
                        // again once the content fits or the slot changes.
                        if (isAtMinimumCap || (!shouldKeepMinimumHeight && activeMaxAutoGrowHeight < minimumAutoGrowHeight)) {
                            // The content still changes when an error appears or lines are typed. Follow it directly: a new measurement would render the input
                            // at one row for a frame on native.
                            updateMinimumSlotHeight(contentHeight);
                            return;
                        }
                        startMeasurement('probe', getProbeAutoGrowHeight());
                    } else if (isAtMinimumCap && minimumSlotHeightRef.current > 0 && availableHeight <= minimumSlotHeightRef.current + 1) {
                        // The slot is held at its minimum, so it only follows the content as it shrinks, as when an error goes away or lines are deleted.
                        updateMinimumSlotHeight(contentHeight);
                    } else if (contentHeight < availableHeight && activeMaxAutoGrowHeight < availableHeight) {
                        startMeasurement('clamp', availableHeight);
                    }
                }}
            >
                {children(maxAutoGrowHeight)}
            </View>
        </ScrollView>
    );
}

export default AutoGrowHeightInputContainer;
