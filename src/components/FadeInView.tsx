/**
 * Takes its full size right away and fades its content in while sliding it up a little.
 * Only opacity and a transform animate, so the list lays out once instead of on every frame.
 */
import type {ReactNode} from 'react';

import React, {useState} from 'react';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';

const FADE_IN_ANIMATION_CONFIG = {duration: 300, easing: Easing.bezier(0.25, 0.8, 0.25, 1)};
const SLIDE_UP_DISTANCE = 8;

type FadeInViewProps = {
    /** Whether the content fades in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    /** Called when the content first lays out. Returns how many milliseconds to wait before fading in. */
    getDelay?: () => number;

    children: ReactNode;
};

type AnimatedFadeInViewProps = Omit<FadeInViewProps, 'shouldAnimate'>;

function AnimatedFadeInView({getDelay, children}: AnimatedFadeInViewProps) {
    const progress = useSharedValue(0);
    const [hasLaidOut, setHasLaidOut] = useState(false);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: progress.get(),
        transform: [{translateY: (1 - progress.get()) * SLIDE_UP_DISTANCE}],
    }));

    return (
        <Animated.View
            style={animatedStyle}
            onLayout={() => {
                if (hasLaidOut) {
                    return;
                }
                setHasLaidOut(true);
                progress.set(withDelay(getDelay?.() ?? 0, withTiming(1, FADE_IN_ANIMATION_CONFIG)));
            }}
        >
            {children}
        </Animated.View>
    );
}

function FadeInView({shouldAnimate, getDelay, children}: FadeInViewProps) {
    const [isAnimated] = useState(shouldAnimate);

    // Most content never animates, so it skips the animation's shared values.
    if (!isAnimated) {
        return children;
    }

    return <AnimatedFadeInView getDelay={getDelay}>{children}</AnimatedFadeInView>;
}

export default FadeInView;
