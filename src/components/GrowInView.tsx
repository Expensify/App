/**
 * Grows from no height to the content's height while fading in, so the content below slides down instead of jumping.
 * Later size changes animate too. It can instead take the content's full height at once and uncover it from left to right.
 */
import type {ReactNode} from 'react';

import React, {useRef, useState} from 'react';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';

const ANIMATION_CONFIG = {duration: 250, easing: Easing.out(Easing.quad)};
const WIPE_ANIMATION_CONFIG = {duration: 400, easing: Easing.out(Easing.quad)};
const INSTANT_CONFIG = {duration: 0};

type GrowInViewProps = {
    /** Whether the content grows in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    /** Called when the content first lays out. Returns how many milliseconds to wait before growing in. */
    getDelay?: () => number;

    /** Whether the content takes its full height at once and is then uncovered from left to right. */
    shouldWipeFromLeft?: boolean;

    children: ReactNode;
};

function GrowInView({shouldAnimate, getDelay, shouldWipeFromLeft = false, children}: GrowInViewProps) {
    const [isAnimated] = useState(shouldAnimate);
    const hasLaidOutRef = useRef(false);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);
    const hiddenWidth = useSharedValue(0);

    // The outer view slides right while the content slides left by the same amount, so the content stays still and
    // its visible part widens from the left edge.
    const animatedStyle = useAnimatedStyle(() => ({
        height: height.get(),
        opacity: opacity.get(),
        overflow: 'hidden',
        transform: [{translateX: -hiddenWidth.get()}],
    }));
    const contentAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{translateX: hiddenWidth.get()}],
    }));

    if (!isAnimated) {
        return children;
    }

    return (
        <Animated.View style={animatedStyle}>
            <Animated.View
                style={contentAnimatedStyle}
                onLayout={(event) => {
                    const isFirstLayout = !hasLaidOutRef.current;
                    const delay = isFirstLayout ? (getDelay?.() ?? 0) : 0;
                    hasLaidOutRef.current = true;
                    const {width, height: contentHeight} = event.nativeEvent.layout;
                    if (!shouldWipeFromLeft) {
                        height.set(withDelay(delay, withTiming(contentHeight, ANIMATION_CONFIG)));
                        opacity.set(withDelay(delay, withTiming(1, ANIMATION_CONFIG)));
                        return;
                    }
                    height.set(withDelay(delay, withTiming(contentHeight, INSTANT_CONFIG)));
                    if (!isFirstLayout) {
                        return;
                    }
                    hiddenWidth.set(width);
                    opacity.set(withDelay(delay, withTiming(1, INSTANT_CONFIG)));
                    hiddenWidth.set(withDelay(delay, withTiming(0, WIPE_ANIMATION_CONFIG)));
                }}
            >
                {children}
            </Animated.View>
        </Animated.View>
    );
}

export default GrowInView;
