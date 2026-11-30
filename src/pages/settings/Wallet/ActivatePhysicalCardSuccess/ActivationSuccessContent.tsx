/** Reuses the design POC's two-face spin and reveals the success text after landing. */
import ConfirmationPage from '@components/ConfirmationPage';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';

import React, {useEffect} from 'react';
import Animated, {cancelAnimation, Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming} from 'react-native-reanimated';

import CardFace from './CardFace';

const START_DELAY_MS = 500;
const SPIN_DURATION_MS = 1400;
const FADE_DURATION_MS = 350;
const TEXT_DELAY_MS = 250;
const TEXT_FADE_MS = 450;
const TEXT_OFFSET_PX = 12;
const HORIZONTAL_TURNS = 2;
const START_ROTATE_Z_DEG = -20;
const START_SCALE = 0.5;
const FLOAT_DISTANCE_PX = 6;
const FLOAT_HALF_CYCLE_MS = 1600;
const SWAY_ROTATE_Y_DEG = 6;
const SWAY_ROTATE_X_DEG = 3;
const SWAY_HALF_CYCLE_MS = 2200;
const PERSPECTIVE = 900;
const DEGREES_PER_TURN = 360;

function getFaceStyle(rotation: number, rotateX: number, tilt: number, isBack: boolean) {
    'worklet';

    // Explicit face visibility avoids relying on inconsistent native backface handling.
    const isFrontFacing = Math.cos((rotation * Math.PI) / (DEGREES_PER_TURN / 2)) >= 0;
    return {
        opacity: isFrontFacing !== isBack ? 1 : 0,
        transform: [{perspective: PERSPECTIVE}, {rotateY: `${rotation + (isBack ? DEGREES_PER_TURN / 2 : 0)}deg`}, {rotateX: `${rotateX}deg`}, {rotateZ: `${tilt * (isBack ? -1 : 1)}deg`}],
    };
}

function ActivationSuccessContent() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isReduceMotionEnabled = Accessibility.useReducedMotion();
    const entry = useSharedValue(isReduceMotionEnabled ? 1 : 0);
    const opacity = useSharedValue(isReduceMotionEnabled ? 1 : 0);
    const textProgress = useSharedValue(isReduceMotionEnabled ? 1 : 0);
    const floatY = useSharedValue(0);
    const sway = useSharedValue(0);

    useEffect(() => {
        if (isReduceMotionEnabled) {
            entry.set(1);
            opacity.set(1);
            textProgress.set(1);
            floatY.set(0);
            sway.set(0);
        } else {
            entry.set(0);
            opacity.set(0);
            textProgress.set(0);
            opacity.set(withDelay(START_DELAY_MS, withTiming(1, {duration: FADE_DURATION_MS})));
            entry.set(
                withDelay(
                    START_DELAY_MS,
                    withTiming(1, {duration: SPIN_DURATION_MS, easing: Easing.out(Easing.cubic)}, (finished) => {
                        if (!finished) {
                            return;
                        }
                        // Start from the actual landing, not a separate mount-time estimate.
                        textProgress.set(withDelay(TEXT_DELAY_MS, withTiming(1, {duration: TEXT_FADE_MS})));
                        floatY.set(
                            withRepeat(
                                withSequence(
                                    withTiming(-FLOAT_DISTANCE_PX, {duration: FLOAT_HALF_CYCLE_MS, easing: Easing.inOut(Easing.sin)}),
                                    withTiming(0, {duration: FLOAT_HALF_CYCLE_MS, easing: Easing.inOut(Easing.sin)}),
                                ),
                                -1,
                            ),
                        );
                        sway.set(
                            withSequence(
                                withTiming(1, {duration: SWAY_HALF_CYCLE_MS / 2, easing: Easing.inOut(Easing.sin)}),
                                withRepeat(withTiming(-1, {duration: SWAY_HALF_CYCLE_MS, easing: Easing.inOut(Easing.sin)}), -1, true),
                            ),
                        );
                    }),
                ),
            );
        }

        return () => {
            cancelAnimation(entry);
            cancelAnimation(opacity);
            cancelAnimation(textProgress);
            cancelAnimation(floatY);
            cancelAnimation(sway);
        };
    }, [isReduceMotionEnabled, entry, opacity, textProgress, floatY, sway]);

    const cardStyle = useAnimatedStyle(() => ({
        opacity: opacity.get(),
        transform: [{translateY: floatY.get()}, {scale: interpolate(entry.get(), [0, 1], [START_SCALE, 1])}],
    }));
    const frontStyle = useAnimatedStyle(() =>
        getFaceStyle(
            interpolate(entry.get(), [0, 1], [-DEGREES_PER_TURN * HORIZONTAL_TURNS, 0]) + sway.get() * SWAY_ROTATE_Y_DEG,
            sway.get() * SWAY_ROTATE_X_DEG,
            interpolate(entry.get(), [0, 1], [START_ROTATE_Z_DEG, 0]),
            false,
        ),
    );
    const backStyle = useAnimatedStyle(() =>
        getFaceStyle(
            interpolate(entry.get(), [0, 1], [-DEGREES_PER_TURN * HORIZONTAL_TURNS, 0]) + sway.get() * SWAY_ROTATE_Y_DEG,
            sway.get() * SWAY_ROTATE_X_DEG,
            interpolate(entry.get(), [0, 1], [START_ROTATE_Z_DEG, 0]),
            true,
        ),
    );
    const textStyle = useAnimatedStyle(() => ({
        opacity: textProgress.get(),
        transform: [{translateY: interpolate(textProgress.get(), [0, 1], [TEXT_OFFSET_PX, 0])}],
    }));

    return (
        <>
            <Animated.View
                style={[styles.mb5, cardStyle]}
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <Animated.View style={frontStyle}>
                    <CardFace side="front" />
                </Animated.View>
                <Animated.View style={[styles.pAbsolute, styles.t0, styles.l0, backStyle]}>
                    <CardFace side="back" />
                </Animated.View>
            </Animated.View>
            <Animated.View style={[styles.w100, styles.alignItemsCenter, textStyle]}>
                <ConfirmationPage.Heading>{translate('activateCardPage.success.title')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('activateCardPage.success.description')}</ConfirmationPage.Description>
            </Animated.View>
        </>
    );
}

export default ActivationSuccessContent;
