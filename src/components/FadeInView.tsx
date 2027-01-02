/**
 * Takes its full size right away and fades its content in.
 * Only opacity animates, so the list lays out once instead of on every frame.
 */
import type {ReactNode} from 'react';

import React, {useEffect, useState} from 'react';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

const FADE_IN_ANIMATION_CONFIG = {duration: 300, easing: Easing.bezier(0.25, 0.8, 0.25, 1)};

type FadeInViewProps = {
    /** Whether the content fades in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    children: ReactNode;
};

function AnimatedFadeInView({children}: {children: ReactNode}) {
    const progress = useSharedValue(0);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: progress.get(),
    }));

    useEffect(() => {
        progress.set(withTiming(1, FADE_IN_ANIMATION_CONFIG));
    }, [progress]);

    return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}

function FadeInView({shouldAnimate, children}: FadeInViewProps) {
    const [isAnimated] = useState(shouldAnimate);

    // Most content never animates, so it skips the animation's shared values.
    if (!isAnimated) {
        return children;
    }

    return <AnimatedFadeInView>{children}</AnimatedFadeInView>;
}

export default FadeInView;
