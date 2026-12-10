/**
 * Takes the content's full height at once, then uncovers it from left to right.
 */
import type {ReactNode} from 'react';

import React, {useRef, useState} from 'react';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';

const WIPE_ANIMATION_CONFIG = {duration: 400, easing: Easing.out(Easing.quad)};
const INSTANT_CONFIG = {duration: 0};

type WipeInViewProps = {
    /** Whether the content wipes in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    /** Called when the content first lays out. Returns how many milliseconds to wait before wiping in. */
    getDelay?: () => number;

    children: ReactNode;
};

function WipeInView({shouldAnimate, getDelay, children}: WipeInViewProps) {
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
                    const {width, height: contentHeight} = event.nativeEvent.layout;
                    if (hasLaidOutRef.current) {
                        height.set(contentHeight);
                        return;
                    }
                    hasLaidOutRef.current = true;
                    const delay = getDelay?.() ?? 0;
                    hiddenWidth.set(width);
                    height.set(withDelay(delay, withTiming(contentHeight, INSTANT_CONFIG)));
                    opacity.set(withDelay(delay, withTiming(1, INSTANT_CONFIG)));
                    hiddenWidth.set(withDelay(delay, withTiming(0, WIPE_ANIMATION_CONFIG)));
                }}
            >
                {children}
            </Animated.View>
        </Animated.View>
    );
}

export default WipeInView;
