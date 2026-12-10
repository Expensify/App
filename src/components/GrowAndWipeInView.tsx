import GrowInView from '@components/GrowInView';

/**
 * Grows in like GrowInView while uncovering the content from left to right.
 */
import type {ReactNode} from 'react';

import React, {useRef, useState} from 'react';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';

const WIPE_ANIMATION_CONFIG = {duration: 400, easing: Easing.out(Easing.quad)};

type GrowAndWipeInViewProps = {
    /** Whether the content grows and wipes in when it mounts. Read once, on mount. */
    shouldAnimate: boolean;

    /** Called when the content first lays out. Returns how many milliseconds to wait before growing and wiping in. */
    getDelay?: () => number;

    children: ReactNode;
};

function GrowAndWipeInView({shouldAnimate, getDelay, children}: GrowAndWipeInViewProps) {
    const [isAnimated] = useState(shouldAnimate);
    const widthRef = useRef<number | undefined>(undefined);
    const delayRef = useRef<number | undefined>(undefined);
    const hasStartedWipeRef = useRef(false);
    const hiddenWidth = useSharedValue(0);

    // The outer view slides right while the content slides left by the same amount, so the content stays still and
    // its visible part widens from the left edge.
    const animatedStyle = useAnimatedStyle(() => ({
        overflow: 'hidden',
        transform: [{translateX: -hiddenWidth.get()}],
    }));
    const contentAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{translateX: hiddenWidth.get()}],
    }));

    if (!isAnimated) {
        return children;
    }

    // The wipe needs both the content's width and the grow's delay, which arrive in either order.
    const startWipe = () => {
        if (hasStartedWipeRef.current || widthRef.current === undefined || delayRef.current === undefined) {
            return;
        }
        hasStartedWipeRef.current = true;
        hiddenWidth.set(widthRef.current);
        hiddenWidth.set(withDelay(delayRef.current, withTiming(0, WIPE_ANIMATION_CONFIG)));
    };

    return (
        <GrowInView
            shouldAnimate
            getDelay={() => {
                const delay = getDelay?.() ?? 0;
                delayRef.current = delay;
                startWipe();
                return delay;
            }}
        >
            <Animated.View style={animatedStyle}>
                <Animated.View
                    style={contentAnimatedStyle}
                    onLayout={(event) => {
                        widthRef.current = event.nativeEvent.layout.width;
                        startWipe();
                    }}
                >
                    {children}
                </Animated.View>
            </Animated.View>
        </GrowInView>
    );
}

export default GrowAndWipeInView;
