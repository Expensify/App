import type {KeyboardAvoidingViewProps} from '@components/KeyboardAvoidingView/types';

import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';

import {isMobileSafariOnIos26} from '@libs/Browser';

import KeyboardUtil from '@src/utils/keyboard';

/*
 * The KeyboardAvoidingView stub implementation for web and other platforms where the keyboard is handled automatically.
 */
import React, {useEffect} from 'react';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

const isMobileSafariIos26 = isMobileSafariOnIos26();

const BUBBLE_DOMAIN_HEIGHT_SAFARI_26 = 15;

function BaseKeyboardAvoidingView(props: KeyboardAvoidingViewProps) {
    const {behavior, contentContainerStyle, enabled, keyboardVerticalOffset, style, ...rest} = props;
    const sharedValue = useSharedValue(0);
    const isInLandscapeMode = useIsInLandscapeMode();

    const animatedStyle = useAnimatedStyle(() => {
        return {paddingBottom: sharedValue.get() * BUBBLE_DOMAIN_HEIGHT_SAFARI_26};
    });

    useEffect(() => {
        if (!isMobileSafariIos26) {
            return;
        }

        let isTiming = false;
        let prevIsActive = false;
        const handler = (isActive: boolean) => {
            if (isTiming && prevIsActive === isActive) {
                return;
            }
            isTiming = true;
            prevIsActive = isActive;
            sharedValue.set(
                withTiming(
                    isActive ? 1 : 0,
                    {
                        duration: 100,
                        easing: Easing.inOut(Easing.ease),
                    },
                    () => {
                        isTiming = false;
                    },
                ),
            );
        };

        return KeyboardUtil.subscribeKeyboardVisibilityChange(handler);
    }, [sharedValue]);

    return (
        <Animated.View
            {...rest}
            // In phone landscape Safari keeps its address bar at the top, so nothing floats above the keyboard
            style={[style, isMobileSafariIos26 && !isInLandscapeMode && animatedStyle]}
        />
    );
}

export default BaseKeyboardAvoidingView;
