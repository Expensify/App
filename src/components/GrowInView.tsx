/**
 * Grows from no height to the content's height while fading in, so the content below slides down instead of jumping.
 * Later size changes animate too.
 */
import type {ReactNode} from 'react';

import React, {useState} from 'react';
import {View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

const ANIMATION_CONFIG = {duration: 250, easing: Easing.out(Easing.quad)};

type GrowInViewProps = {
    /** Whether the content grows in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    children: ReactNode;
};

function GrowInView({shouldAnimate, children}: GrowInViewProps) {
    const [isAnimated] = useState(shouldAnimate);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);

    const animatedStyle = useAnimatedStyle(() => ({
        height: height.get(),
        opacity: opacity.get(),
        overflow: 'hidden',
    }));

    if (!isAnimated) {
        return children;
    }

    return (
        <Animated.View style={animatedStyle}>
            <View
                onLayout={(event) => {
                    height.set(withTiming(event.nativeEvent.layout.height, ANIMATION_CONFIG));
                    opacity.set(withTiming(1, ANIMATION_CONFIG));
                }}
            >
                {children}
            </View>
        </Animated.View>
    );
}

export default GrowInView;
