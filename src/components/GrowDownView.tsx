/**
 * Grows from no height to the content's height while fading in, so the content below slides down instead of jumping.
 * Later size changes animate too.
 */
import type {ReactNode} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';

const HEIGHT_ANIMATION_CONFIG = {duration: 300, easing: Easing.bezier(0.45, 0, 0.1, 1)};
const OPACITY_ANIMATION_CONFIG = {duration: 300, easing: Easing.bezier(0.25, 0.8, 0.25, 1)};

type GrowDownViewProps = {
    /** Whether the content grows in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    /** Called when the content first lays out. Returns how many milliseconds to wait before growing in. */
    getDelay?: () => number;

    children: ReactNode;
};

type AnimatedGrowDownViewProps = Omit<GrowDownViewProps, 'shouldAnimate'>;

function AnimatedGrowDownView({getDelay, children}: AnimatedGrowDownViewProps) {
    const hasLaidOutRef = useRef(false);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);

    const animatedStyle = useAnimatedStyle(() => ({
        height: height.get(),
        opacity: opacity.get(),
        overflow: 'hidden',
    }));

    return (
        <Animated.View style={animatedStyle}>
            <View
                onLayout={(event) => {
                    const delay = hasLaidOutRef.current ? 0 : (getDelay?.() ?? 0);
                    hasLaidOutRef.current = true;
                    height.set(withDelay(delay, withTiming(event.nativeEvent.layout.height, HEIGHT_ANIMATION_CONFIG)));
                    opacity.set(withDelay(delay, withTiming(1, OPACITY_ANIMATION_CONFIG)));
                }}
            >
                {children}
            </View>
        </Animated.View>
    );
}

function GrowDownView({shouldAnimate, getDelay, children}: GrowDownViewProps) {
    const [isAnimated] = useState(shouldAnimate);

    // Most content never animates, so it skips the animation's shared values.
    if (!isAnimated) {
        return children;
    }

    return <AnimatedGrowDownView getDelay={getDelay}>{children}</AnimatedGrowDownView>;
}

export default GrowDownView;
