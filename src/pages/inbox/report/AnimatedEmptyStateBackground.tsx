import ImageSVG from '@components/ImageSVG';

import useIsScreenVisible from '@hooks/useIsScreenVisible';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useWindowDimensions from '@hooks/useWindowDimensions';

import Log from '@libs/Log';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import {ErrorBoundary} from 'react-error-boundary';
import {PixelRatio, View} from 'react-native';
import Animated, {clamp, SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring} from 'react-native-reanimated';

import gyroscopeSettings from './gyroscopeSettings';

// Maximum horizontal and vertical shift in pixels on sensor value change
const IMAGE_OFFSET_X = 30;
const IMAGE_OFFSET_Y = 20;

// This is necessary so we don't send the entire CONST object to the worklet which could lead to performance issues
// https://docs.swmansion.com/react-native-reanimated/docs/guides/worklets/#capturing-closure
const ANIMATION_GYROSCOPE_VALUE = CONST.ANIMATION_GYROSCOPE_VALUE;

// How long one frame of a 60 Hz screen lasts, in milliseconds
const FRAME_DURATION = 1000 / 60;

// A reading counts for at most as many frames as pass between readings at Chrome's default rate of 5 a second,
// so a pause in the readings cannot throw the image to its limit
const MAX_FRAMES_PER_READING = 12;

type GyroscopeOffsetProps = {
    /** Horizontal shift of the background image in points, which the image springs to */
    xOffset: SharedValue<number>;

    /** Vertical shift of the background image in points, which the image springs to */
    yOffset: SharedValue<number>;

    /** The smallest shift of the image that changes what is on screen: one screen pixel, in points */
    minVisibleShift: number;
};

/** Listens to the gyroscope for as long as it is mounted and moves the offsets with the phone. Renders nothing. */
function GyroscopeOffset({xOffset, yOffset, minVisibleShift}: GyroscopeOffsetProps) {
    const animatedSensor = useAnimatedSensor(SensorType.GYROSCOPE, gyroscopeSettings.sensorConfig);

    // Where the phone's movements have taken the image so far, in full precision. Empty until the first sensor reading.
    const preciseXOffset = useSharedValue<number | undefined>(undefined);
    const preciseYOffset = useSharedValue<number | undefined>(undefined);

    // When the previous reading arrived, in milliseconds. Empty until the first reading.
    const previousReadingTime = useSharedValue<number | undefined>(undefined);

    /*
     * We use x and y gyroscope velocity and add it to position offset to move background based on device movements.
     * Position the phone was in while entering the screen is the initial position for background image.
     */
    useAnimatedReaction(
        () => animatedSensor.sensor.get(),
        ({x, y}, previousReading) => {
            // The image used to add the latest reading on every frame. Where readings come less often, each one stands in for the frames since the previous one.
            // Reanimated also runs this once on mount with the sensor's starting value, before any reading, so that run starts no count.
            let frameCount = 1;
            if (gyroscopeSettings.shouldCountElapsedFrames && previousReading !== null) {
                const readingTime = performance.now();
                const previousTime = previousReadingTime.get();
                previousReadingTime.set(readingTime);
                frameCount = previousTime === undefined ? 1 : Math.min((readingTime - previousTime) / FRAME_DURATION, MAX_FRAMES_PER_READING);
            }
            const shiftPerUnit = ANIMATION_GYROSCOPE_VALUE * frameCount;

            // The x vs y here seems wrong but is the way to make it feel right to the user
            const nextXOffset = clamp((preciseXOffset.get() ?? xOffset.get()) + y * shiftPerUnit, -IMAGE_OFFSET_X, IMAGE_OFFSET_X);
            const nextYOffset = clamp((preciseYOffset.get() ?? yOffset.get()) - x * shiftPerUnit, -IMAGE_OFFSET_Y, IMAGE_OFFSET_Y);
            preciseXOffset.set(nextXOffset);
            preciseYOffset.set(nextYOffset);

            // A phone that lies still keeps reporting tiny readings. The image follows only once it would move by a screen pixel,
            // otherwise the whole screen is redrawn on every frame for a shift nobody can see.
            if (Math.abs(nextXOffset - xOffset.get()) >= minVisibleShift) {
                xOffset.set(nextXOffset);
            }
            if (Math.abs(nextYOffset - yOffset.get()) >= minVisibleShift) {
                yOffset.set(nextYOffset);
            }
        },
    );

    return null;
}

function AnimatedEmptyStateBackground() {
    const StyleUtils = useStyleUtils();
    const {windowWidth} = useWindowDimensions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const illustrations = useThemeIllustrations();
    const illustrationWidth = CONST.EMPTY_STATE_BACKGROUND.ASPECT_RATIO * CONST.EMPTY_STATE_BACKGROUND.WIDE_SCREEN.IMAGE_HEIGHT; // or whatever your SVG's natural width is
    const maxBackgroundWidth = variables.sideBarWidth + illustrationWidth;
    // If window width is greater than the max background width, repeat the background image
    const numberOfRepeats = windowWidth > maxBackgroundWidth ? Math.ceil(windowWidth / illustrationWidth) : 1;

    const xOffset = useSharedValue(0);
    const yOffset = useSharedValue(0);
    const isReducedMotionEnabled = useReducedMotion();
    const isScreenVisible = useIsScreenVisible();
    const shouldMoveWithPhone = shouldUseNarrowLayout && !isReducedMotionEnabled;
    // One screen pixel in points. Read on every render, because a new display size changes the pixel ratio without restarting the app.
    const minVisibleShift = 1 / PixelRatio.get();

    // Apply data to create style object
    const animatedStyles = useAnimatedStyle(() => {
        if (!shouldMoveWithPhone) {
            return {};
        }
        return {
            transform: [{translateX: withSpring(xOffset.get())}, {translateY: withSpring(yOffset.get(), {overshootClamping: true})}, {scale: 1.15}],
        };
    }, [shouldMoveWithPhone]);

    return (
        <View style={StyleUtils.getReportWelcomeBackgroundContainerStyle()}>
            {/* Keep the boundary mounted so denied sensor access is not retried when visibility changes. */}
            <ErrorBoundary
                fallbackRender={() => null}
                onError={(error) => Log.warn('[AnimatedEmptyStateBackground] Gyroscope unavailable, decorative motion disabled', {error: error.message})}
            >
                {shouldMoveWithPhone && isScreenVisible && (
                    <GyroscopeOffset
                        xOffset={xOffset}
                        yOffset={yOffset}
                        minVisibleShift={minVisibleShift}
                    />
                )}
            </ErrorBoundary>
            <Animated.View style={[StyleUtils.getReportWelcomeBackgroundImageStyle(shouldUseNarrowLayout), animatedStyles]}>
                {Array.from({length: numberOfRepeats}).map((_, index) => (
                    <ImageSVG
                        // eslint-disable-next-line react/no-array-index-key
                        key={index}
                        src={illustrations.EmptyStateBackgroundImage}
                        width={numberOfRepeats > 1 ? illustrationWidth : undefined}
                        style={{position: 'absolute', left: index * illustrationWidth}}
                        preserveAspectRatio="xMidYMid slice"
                    />
                ))}
            </Animated.View>
        </View>
    );
}

export default AnimatedEmptyStateBackground;
