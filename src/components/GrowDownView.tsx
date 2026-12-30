/**
 * Grows from no height to the content's height while fading in, so the content below slides down instead of jumping.
 * Later size changes animate too.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';

import type {ReactNode} from 'react';

import {useLayoutState} from '@shopify/flash-list';
import React, {useEffect, useRef, useState} from 'react';
import {Easing as LayoutEasing, View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';

const GROW_DURATION_MS = 300;
const HEIGHT_EASING = LayoutEasing.bezier(0.45, 0, 0.1, 1);
const OPACITY_ANIMATION_CONFIG = {duration: GROW_DURATION_MS, easing: Easing.bezier(0.25, 0.8, 0.25, 1)};

// Hides the content until its first layout, taller than any block in a message.
const UNMEASURED_CONTENT_HEIGHT = 100000;

type GrowDownViewProps = {
    /** Whether the content grows in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    /** Called when the content first lays out. Returns how many milliseconds to wait before growing in. */
    getDelay?: () => number;

    children: ReactNode;
};

type AnimatedGrowDownViewProps = Omit<GrowDownViewProps, 'shouldAnimate'>;

function AnimatedGrowDownView({getDelay, children}: AnimatedGrowDownViewProps) {
    const styles = useThemeStyles();
    const isReduceMotionEnabled = Accessibility.useReducedMotion();

    // FlashList only moves rows in time for React state changes, a Reanimated height made the rows overlap.
    const [height, setHeight] = useLayoutState(0);
    const [contentHeight, setContentHeight] = useState(UNMEASURED_CONTENT_HEIGHT);
    const heightRef = useRef(0);
    const animationFrameRef = useRef<number | null>(null);
    const hasLaidOutRef = useRef(false);
    const opacity = useSharedValue(0);

    const opacityStyle = useAnimatedStyle(() => ({
        opacity: opacity.get(),
    }));

    useEffect(
        () => () => {
            if (animationFrameRef.current === null) {
                return;
            }
            cancelAnimationFrame(animationFrameRef.current);
        },
        [],
    );

    const animateHeightTo = (targetHeight: number, delay: number) => {
        if (animationFrameRef.current !== null) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
        }

        // Width changes also fire onLayout, and every height update makes the whole list lay out again.
        if (targetHeight === heightRef.current) {
            return;
        }

        if (isReduceMotionEnabled) {
            heightRef.current = targetHeight;
            setHeight(targetHeight);
            return;
        }

        const startHeight = heightRef.current;
        let startTime: number | undefined;
        const step = (timestamp: number) => {
            startTime ??= timestamp + delay;
            const elapsed = timestamp - startTime;
            if (elapsed >= 0) {
                const progress = Math.min(1, elapsed / GROW_DURATION_MS);
                heightRef.current = startHeight + (targetHeight - startHeight) * HEIGHT_EASING(progress);
                setHeight(heightRef.current);
            }
            animationFrameRef.current = elapsed < GROW_DURATION_MS ? requestAnimationFrame(step) : null;
        };
        animationFrameRef.current = requestAnimationFrame(step);
    };

    return (
        <View style={styles.overflowHidden}>
            {/* On iOS and Android a child is measured no taller than a fixed-height parent, so the content keeps its full size and a negative margin hides what hasn't grown in yet */}
            <Animated.View
                style={[{marginBottom: height - contentHeight}, opacityStyle]}
                onLayout={(event) => {
                    const delay = hasLaidOutRef.current ? 0 : (getDelay?.() ?? 0);
                    hasLaidOutRef.current = true;
                    setContentHeight(event.nativeEvent.layout.height);
                    animateHeightTo(event.nativeEvent.layout.height, delay);
                    opacity.set(withDelay(delay, withTiming(1, OPACITY_ANIMATION_CONFIG)));
                }}
            >
                {children}
            </Animated.View>
        </View>
    );
}

function GrowDownView({shouldAnimate, getDelay, children}: GrowDownViewProps) {
    const [isAnimated] = useState(shouldAnimate);

    // Most content never animates, so it skips the animation's state and shared values.
    if (!isAnimated) {
        return children;
    }

    return <AnimatedGrowDownView getDelay={getDelay}>{children}</AnimatedGrowDownView>;
}

export default GrowDownView;
