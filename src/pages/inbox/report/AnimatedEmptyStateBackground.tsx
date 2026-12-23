import ImageSVG from '@components/ImageSVG';

import useIsScreenVisible from '@hooks/useIsScreenVisible';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useWindowDimensions from '@hooks/useWindowDimensions';

import Log from '@libs/Log';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {SharedValue, ValueRotation} from 'react-native-reanimated';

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

// The frames of a 60 Hz screen, and how long one lasts in milliseconds
const FRAMES_PER_SECOND = 60;
const FRAME_DURATION = 1000 / FRAMES_PER_SECOND;

// A reading counts for at most as many frames as pass between readings at Chrome's default rate of 5 a second,
// so a pause in the readings cannot throw the image to its limit
const MAX_FRAMES_PER_READING = 12;

// The image springs to its new position, so 10 readings a second look the same as one per frame.
// Reanimated adjusts rotation readings to the screen's orientation only roughly, so getTurn does that instead.
const ROTATION_SENSOR_CONFIG = {interval: 100, adjustToInterfaceOrientation: false};

// After a longer pause in the rotation readings, in milliseconds, the image stays where it is instead of catching up
const MAX_TIME_BETWEEN_ROTATIONS = 1000;

type SensorOffsetProps = {
    /** Horizontal shift of the background image in points, which the image springs to */
    xOffset: SharedValue<number>;

    /** Vertical shift of the background image in points, which the image springs to */
    yOffset: SharedValue<number>;

    /** The smallest shift of the image that changes what is on screen: one screen pixel, in points */
    minVisibleShift: number;
};

type MoveImageParams = SensorOffsetProps & {
    /** How far the phone turned around its x and y axes: radians per second, added up over the frames of a 60 Hz screen */
    turnX: number;
    turnY: number;

    /** Where the phone's movements have taken the image so far, in full precision. Empty until the first sensor reading. */
    preciseXOffset: SharedValue<number | undefined>;
    preciseYOffset: SharedValue<number | undefined>;
};

/** Adds a turn of the phone to the position of the image */
function moveImage({turnX, turnY, preciseXOffset, preciseYOffset, xOffset, yOffset, minVisibleShift}: MoveImageParams) {
    'worklet';

    // The x vs y here seems wrong but is the way to make it feel right to the user
    const nextXOffset = clamp((preciseXOffset.get() ?? xOffset.get()) + turnY * ANIMATION_GYROSCOPE_VALUE, -IMAGE_OFFSET_X, IMAGE_OFFSET_X);
    const nextYOffset = clamp((preciseYOffset.get() ?? yOffset.get()) - turnX * ANIMATION_GYROSCOPE_VALUE, -IMAGE_OFFSET_Y, IMAGE_OFFSET_Y);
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
}

/** How far the phone turned around its x and y axes between two rotation readings, in radians. The gyroscope's readings in between add up to the same. */
function getTurn(from: ValueRotation, to: ValueRotation) {
    'worklet';

    // The same position can come with all four signs flipped, which is not a turn
    const isFlipped = from.qw * to.qw + from.qx * to.qx + from.qy * to.qy + from.qz * to.qz < 0;
    const scale = isFlipped ? -2 : 2;
    // Reanimated reports Android's y axis as -z
    const x = scale * (from.qw * to.qx - from.qx * to.qw - from.qy * to.qz + from.qz * to.qy);
    const y = -scale * (from.qw * to.qz - from.qx * to.qy + from.qy * to.qx - from.qz * to.qw);

    // The phone's axes stay in place when the screen's content rotates
    const angle = (to.interfaceOrientation * Math.PI) / 180;
    return {x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle)};
}

/** Listens to the gyroscope for as long as it is mounted and moves the offsets with the phone. Renders nothing. */
function GyroscopeOffset({xOffset, yOffset, minVisibleShift}: SensorOffsetProps) {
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
            moveImage({turnX: x * frameCount, turnY: y * frameCount, preciseXOffset, preciseYOffset, xOffset, yOffset, minVisibleShift});
        },
    );

    return null;
}

/** Does the same with the rotation sensor, or with the gyroscope on a device without one */
function RotationOffset({xOffset, yOffset, minVisibleShift}: SensorOffsetProps) {
    const {sensor, isAvailable} = useAnimatedSensor(SensorType.ROTATION, ROTATION_SENSOR_CONFIG);
    const preciseXOffset = useSharedValue<number | undefined>(undefined);
    const preciseYOffset = useSharedValue<number | undefined>(undefined);
    const previousReadingTime = useSharedValue<number | undefined>(undefined);

    useAnimatedReaction(
        () => sensor.get(),
        (reading, previousReading) => {
            // The run on mount gets the last reading from before the sensor stopped, which does not say where the phone is now
            if (previousReading === null) {
                return;
            }
            const readingTime = performance.now();
            const previousTime = previousReadingTime.get();
            previousReadingTime.set(readingTime);
            if (previousTime === undefined || readingTime - previousTime > MAX_TIME_BETWEEN_ROTATIONS) {
                return;
            }
            const turn = getTurn(previousReading, reading);
            moveImage({turnX: turn.x * FRAMES_PER_SECOND, turnY: turn.y * FRAMES_PER_SECOND, preciseXOffset, preciseYOffset, xOffset, yOffset, minVisibleShift});
        },
    );

    if (isAvailable) {
        return null;
    }
    return (
        <GyroscopeOffset
            xOffset={xOffset}
            yOffset={yOffset}
            minVisibleShift={minVisibleShift}
        />
    );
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
    const SensorOffset = gyroscopeSettings.shouldPreferRotationSensor ? RotationOffset : GyroscopeOffset;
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
                    <SensorOffset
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
