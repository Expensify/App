import Logo from '@assets/images/new-expensify-dark.svg';

import ImageSVG from '@components/ImageSVG';

import useThemeStyles from '@hooks/useThemeStyles';

import BootSplash from '@libs/BootSplash';

import type {ViewStyle} from 'react-native';

import {useEffect, useRef} from 'react';
import {StyleSheet} from 'react-native';
import Reanimated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {SplashScreenHiderProps, SplashScreenHiderReturnType} from './types';

function SplashScreenHider({onHide, shouldHideSplash}: SplashScreenHiderProps): SplashScreenHiderReturnType {
    const styles = useThemeStyles();
    const logoSizeRatio = BootSplash.logoSizeRatio || 1;

    const opacity = useSharedValue(1);
    const scale = useSharedValue(1);

    const opacityStyle = useAnimatedStyle<ViewStyle>(() => ({
        opacity: opacity.get(),
    }));
    const scaleStyle = useAnimatedStyle<ViewStyle>(() => ({
        transform: [{scale: scale.get()}],
    }));

    // This view looks the same as the native splash screen, so the native one is hidden as soon as this view is on
    // screen, and the fade below doesn't have to wait for the native splash to be removed.
    const hideNativeSplash = () => {
        BootSplash.hide();
    };

    const hideHasBeenCalled = useRef(false);
    const hide = () => {
        // hide can only be called once
        if (hideHasBeenCalled.current) {
            return;
        }

        hideHasBeenCalled.current = true;

        scale.set(
            withTiming(0, {
                duration: 200,
                easing: Easing.back(2),
            }),
        );

        opacity.set(
            withTiming(
                0,
                {
                    duration: 250,
                    easing: Easing.out(Easing.ease),
                },
                () => scheduleOnRN(onHide),
            ),
        );
    };

    useEffect(() => {
        if (!shouldHideSplash) {
            return;
        }
        hide();
    }, [shouldHideSplash, hide]);

    return (
        <Reanimated.View
            style={[StyleSheet.absoluteFill, styles.splashScreenHider, opacityStyle]}
            onLayout={hideNativeSplash}
        >
            <Reanimated.View style={scaleStyle}>
                <ImageSVG
                    contentFit="fill"
                    style={{width: 100 * logoSizeRatio, height: 100 * logoSizeRatio}}
                    src={Logo}
                />
            </Reanimated.View>
        </Reanimated.View>
    );
}

export default SplashScreenHider;
