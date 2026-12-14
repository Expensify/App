import useIsScreenVisible from '@hooks/useIsScreenVisible';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React, {useEffect} from 'react';
import Animated, {cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming} from 'react-native-reanimated';

type LoadingBarProps = {
    shouldShow: boolean;
};

function LoadingBar({shouldShow}: LoadingBarProps) {
    const left = useSharedValue(0);
    const width = useSharedValue(0);
    const opacity = useSharedValue(0);
    const styles = useThemeStyles();
    const isScreenVisible = useIsScreenVisible();

    useEffect(() => {
        if (!isScreenVisible) {
            cancelAnimation(left);
            cancelAnimation(width);
            cancelAnimation(opacity);
            opacity.set(0);
            return;
        }

        if (shouldShow) {
            left.set(0);
            width.set(0);
            opacity.set(withTiming(1, {duration: CONST.ANIMATED_PROGRESS_BAR_OPACITY_DURATION}));

            left.set(
                withDelay(
                    CONST.ANIMATED_PROGRESS_BAR_DELAY,
                    withRepeat(
                        withSequence(
                            withTiming(0, {duration: 0}),
                            withTiming(0, {duration: CONST.ANIMATED_PROGRESS_BAR_DURATION, easing: Easing.bezier(0.65, 0, 0.35, 1)}),
                            withTiming(100, {duration: CONST.ANIMATED_PROGRESS_BAR_DURATION, easing: Easing.bezier(0.65, 0, 0.35, 1)}),
                        ),
                        -1,
                        false,
                    ),
                ),
            );

            width.set(
                withDelay(
                    CONST.ANIMATED_PROGRESS_BAR_DELAY,
                    withRepeat(
                        withSequence(
                            withTiming(0, {duration: 0}),
                            withTiming(100, {duration: CONST.ANIMATED_PROGRESS_BAR_DURATION, easing: Easing.bezier(0.65, 0, 0.35, 1)}),
                            withTiming(0, {duration: CONST.ANIMATED_PROGRESS_BAR_DURATION, easing: Easing.bezier(0.65, 0, 0.35, 1)}),
                        ),
                        -1,
                        false,
                    ),
                ),
            );
        } else {
            opacity.set(
                withTiming(0, {duration: CONST.ANIMATED_PROGRESS_BAR_OPACITY_DURATION}, () => {
                    cancelAnimation(left);
                    cancelAnimation(width);
                }),
            );
        }
    }, [shouldShow, isScreenVisible, left, width, opacity]);

    useEffect(
        () => () => {
            cancelAnimation(left);
            cancelAnimation(width);
            cancelAnimation(opacity);
        },
        // Shared values keep their identity for the component lifetime; this cleanup is only for unmount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );

    const animatedIndicatorStyle = useAnimatedStyle(() => ({
        left: `${left.get()}%`,
        width: `${width.get()}%`,
    }));

    const animatedContainerStyle = useAnimatedStyle(() => ({
        opacity: opacity.get(),
    }));

    return (
        <Animated.View style={[styles.progressBarWrapper, styles.userSelectNone, animatedContainerStyle]}>
            <Animated.View style={[styles.progressBar, animatedIndicatorStyle]} />
        </Animated.View>
    );
}

export default LoadingBar;
