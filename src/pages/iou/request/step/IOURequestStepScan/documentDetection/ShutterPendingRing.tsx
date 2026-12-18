/**
 * Pales the shutter and spins an arc around it while auto-capture is about to take the photo, so the capture is never a
 * surprise.
 */
import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';

import React, {useEffect, useId} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming} from 'react-native-reanimated';
import Svg, {Circle, Defs, LinearGradient, Stop} from 'react-native-svg';

const STROKE_WIDTH = 4;

const RADIUS = (CONST.RECEIPT.SHUTTER_SIZE - STROKE_WIDTH) / 2;

const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// The arc covers most of the ring and fades toward its tail, so the spin reads as a comet rather than a loading circle.
const ARC_SHARE = 0.75;

const ROTATION_MS = 1000;

const FULL_TURN_DEG = 360;

const PALE_OPACITY = 0.5;

function ShutterPendingRing() {
    const theme = useTheme();
    // useId's colons don't survive the url(#...) reference in every SVG renderer.
    const gradientID = `shutterPendingArc${useId().replaceAll(/\W/g, '')}`;
    const rotation = useSharedValue(0);

    useEffect(() => {
        rotation.set(
            withRepeat(
                withTiming(FULL_TURN_DEG, {
                    duration: ROTATION_MS,
                    easing: Easing.linear,
                }),
                -1,
            ),
        );
        return () => cancelAnimation(rotation);
    }, [rotation]);

    const rotationStyle = useAnimatedStyle(() => ({
        transform: [{rotate: `${rotation.get()}deg`}],
    }));

    return (
        <View
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
        >
            <Svg
                width={CONST.RECEIPT.SHUTTER_SIZE}
                height={CONST.RECEIPT.SHUTTER_SIZE}
            >
                <Circle
                    cx={CONST.RECEIPT.SHUTTER_SIZE / 2}
                    cy={CONST.RECEIPT.SHUTTER_SIZE / 2}
                    r={RADIUS}
                    fill={theme.appBG}
                    fillOpacity={PALE_OPACITY}
                />
            </Svg>
            <Animated.View style={[StyleSheet.absoluteFill, rotationStyle]}>
                <Svg
                    width={CONST.RECEIPT.SHUTTER_SIZE}
                    height={CONST.RECEIPT.SHUTTER_SIZE}
                >
                    <Defs>
                        <LinearGradient
                            id={gradientID}
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="1"
                        >
                            <Stop
                                offset="0"
                                stopColor={theme.success}
                                stopOpacity={1}
                            />
                            <Stop
                                offset="1"
                                stopColor={theme.success}
                                stopOpacity={0}
                            />
                        </LinearGradient>
                    </Defs>
                    <Circle
                        cx={CONST.RECEIPT.SHUTTER_SIZE / 2}
                        cy={CONST.RECEIPT.SHUTTER_SIZE / 2}
                        r={RADIUS}
                        fill="none"
                        stroke={`url(#${gradientID})`}
                        strokeWidth={STROKE_WIDTH}
                        strokeLinecap="round"
                        strokeDasharray={`${CIRCUMFERENCE * ARC_SHARE} ${CIRCUMFERENCE}`}
                    />
                </Svg>
            </Animated.View>
        </View>
    );
}

export default ShutterPendingRing;
