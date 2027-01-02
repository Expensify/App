import {isMobile} from '@libs/Browser';

import type {PanGesture, PanGestureConfig} from 'react-native-gesture-handler';

import {Dimensions} from 'react-native';
import {usePanGesture} from 'react-native-gesture-handler';
import {useDerivedValue, useSharedValue, withDecay, withSpring} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {MultiGestureCanvasVariables} from './types';

import {SPRING_CONFIG} from './constants';
import * as MultiGestureCanvasUtils from './utils';

// This value determines how fast the pan animation should phase out
// We're using a "withDecay" animation to smoothly phase out the pan animation
// https://docs.swmansion.com/react-native-reanimated/docs/animations/withDecay/
const PAN_DECAY_DECLARATION = 0.9915;
const SCREEN_HEIGHT = Dimensions.get('screen').height;
const SNAP_POINT = SCREEN_HEIGHT / 4;
const SNAP_POINT_HIDDEN = SCREEN_HEIGHT / 1.2;

const SWIPE_DOWN_ACTIVATION_DISTANCE = 20;
const SIDEWAYS_FAIL_DISTANCE = 10;

// Larger than any screen, so the finger never reaches it
const UNREACHABLE_DISTANCE = 100000;

type UseCanvasPanGestureProps = Pick<
    MultiGestureCanvasVariables,
    | 'canvasSize'
    | 'contentSize'
    | 'zoomScale'
    | 'totalScale'
    | 'offsetX'
    | 'offsetY'
    | 'panTranslateX'
    | 'panTranslateY'
    | 'shouldDisableTransformationGestures'
    | 'stopAnimation'
    | 'shouldDisableSwipeDownToClose'
    | 'onSwipeDown'
    | 'isSwipingDownToClose'
> & {
    /** Gestures outside of the canvas (e.g. the pager) that can run simultaneously with the pan */
    simultaneousWith: PanGestureConfig['simultaneousWith'];
};

const useCanvasPanGesture = ({
    canvasSize,
    contentSize,
    zoomScale,
    totalScale,
    offsetX,
    offsetY,
    panTranslateX,
    panTranslateY,
    shouldDisableTransformationGestures,
    stopAnimation,
    isSwipingDownToClose,
    shouldDisableSwipeDownToClose,
    onSwipeDown,
    simultaneousWith,
}: UseCanvasPanGestureProps): PanGesture => {
    // The content size after fitting it to the canvas and zooming
    const zoomedContentWidth = useDerivedValue(() => contentSize.width * totalScale.get(), [contentSize.width]);
    const zoomedContentHeight = useDerivedValue(() => contentSize.height * totalScale.get(), [contentSize.height]);

    // Velocity of the pan gesture
    // We need to keep track of the velocity to properly phase out/decay the pan animation
    const panVelocityX = useSharedValue(0);
    const panVelocityY = useSharedValue(0);

    const isMobileBrowser = isMobile();

    // Disable "swipe down to close" gesture when content is bigger than the canvas
    const enableSwipeDownToClose = useDerivedValue(() => canvasSize.height < zoomedContentHeight.get(), [canvasSize.height]);

    // Calculates bounds of the scaled content
    // Can we pan left/right/up/down
    // Can be used to limit gesture or implementing tension effect
    const getBounds = () => {
        'worklet';

        let horizontalBoundary = 0;
        let verticalBoundary = 0;

        if (canvasSize.width < zoomedContentWidth.get()) {
            horizontalBoundary = Math.abs(canvasSize.width - zoomedContentWidth.get()) / 2;
        }

        if (canvasSize.height < zoomedContentHeight.get()) {
            verticalBoundary = Math.abs(zoomedContentHeight.get() - canvasSize.height) / 2;
        }

        const horizontalBoundaries = {min: -horizontalBoundary, max: horizontalBoundary};
        const verticalBoundaries = {min: -verticalBoundary, max: verticalBoundary};

        const clampedOffset = {
            x: MultiGestureCanvasUtils.clamp(offsetX.get(), horizontalBoundaries.min, horizontalBoundaries.max),
            y: MultiGestureCanvasUtils.clamp(offsetY.get(), verticalBoundaries.min, verticalBoundaries.max),
        };

        // If the horizontal/vertical offset is the same after clamping to the min/max boundaries, the content is within the boundaries
        const isInHorizontalBoundary = clampedOffset.x === offsetX.get();
        const isInVerticalBoundary = clampedOffset.y === offsetY.get();

        return {
            horizontalBoundaries,
            verticalBoundaries,
            clampedOffset,
            isInHorizontalBoundary,
            isInVerticalBoundary,
        };
    };

    // We want to smoothly decay/end the gesture by phasing out the pan animation
    // In case the content is outside of the boundaries of the canvas,
    // we need to move the content back into the boundaries
    const finishPanGesture = () => {
        'worklet';

        // If the content is centered within the canvas, we don't need to run any animations
        if (offsetX.get() === 0 && offsetY.get() === 0 && panTranslateX.get() === 0 && panTranslateY.get() === 0) {
            // No animation runs here, so nothing else would end a swipe down that never moved the content.
            // Leaving it set blocks horizontal panning and paging in the carousel until the page is reloaded.
            isSwipingDownToClose.set(false);
            return;
        }

        const {clampedOffset, isInHorizontalBoundary, isInVerticalBoundary, horizontalBoundaries, verticalBoundaries} = getBounds();

        // If the content is within the horizontal/vertical boundaries of the canvas, we can smoothly phase out the animation
        // If not, we need to snap back to the boundaries
        if (isInHorizontalBoundary) {
            // If the (absolute) velocity is 0, we don't need to run an animation
            if (Math.abs(panVelocityX.get()) !== 0) {
                // Phase out the pan animation
                offsetX.set(
                    withDecay({
                        velocity: panVelocityX.get(),
                        clamp: [horizontalBoundaries.min, horizontalBoundaries.max],
                        deceleration: PAN_DECAY_DECLARATION,
                        rubberBandEffect: false,
                    }),
                );
            }
        } else {
            // Animated back to the boundary
            offsetX.set(withSpring(clampedOffset.x, SPRING_CONFIG));
        }

        if (isInVerticalBoundary) {
            // Only the spring animations below end a swipe down, and none of them runs on this path
            isSwipingDownToClose.set(false);

            // If the (absolute) velocity is 0, we don't need to run an animation
            if (Math.abs(panVelocityY.get()) !== 0) {
                // Phase out the pan animation
                offsetY.set(
                    withDecay({
                        velocity: panVelocityY.get(),
                        clamp: [verticalBoundaries.min, verticalBoundaries.max],
                        deceleration: PAN_DECAY_DECLARATION,
                    }),
                );
            }
        } else {
            const finalTranslateY = offsetY.get() + panVelocityY.get() * 0.2;

            if (!shouldDisableSwipeDownToClose && onSwipeDown && finalTranslateY > SNAP_POINT && zoomScale.get() <= 1) {
                offsetY.set(
                    withSpring(SNAP_POINT_HIDDEN, SPRING_CONFIG, () => {
                        isSwipingDownToClose.set(false);

                        if (onSwipeDown) {
                            scheduleOnRN(onSwipeDown);
                        }
                    }),
                );
            } else {
                // Animated back to the boundary
                offsetY.set(
                    withSpring(clampedOffset.y, SPRING_CONFIG, () => {
                        isSwipingDownToClose.set(false);
                    }),
                );
            }
        }

        // Reset velocity variables after we finished the pan gesture
        panVelocityX.set(0);
        panVelocityY.set(0);
    };

    const isZoomedIn = useDerivedValue(() => zoomScale.get() > 1);

    // iOS starts the system swipe back only once this gesture has failed. These limits run natively, because failing it from a worklet comes too late for a fast swipe.
    const activationDistance = useDerivedValue<number>(() => (isZoomedIn.get() ? 0 : UNREACHABLE_DISTANCE));
    const negativeActivationDistance = useDerivedValue(() => -activationDistance.get());
    const downActivationDistance = useDerivedValue<number>(() => (isZoomedIn.get() || shouldDisableSwipeDownToClose ? activationDistance.get() : SWIPE_DOWN_ACTIVATION_DISTANCE));
    const failDistance = useDerivedValue<number>(() => (isZoomedIn.get() ? UNREACHABLE_DISTANCE : SIDEWAYS_FAIL_DISTANCE));
    const negativeFailDistance = useDerivedValue(() => -failDistance.get());

    const panGesture = usePanGesture({
        activeOffsetX: [negativeActivationDistance, activationDistance],
        activeOffsetY: [negativeActivationDistance, downActivationDistance],
        failOffsetX: [negativeFailDistance, failDistance],
        averageTouches: true,
        simultaneousWith,
        onActivate: (evt) => {
            stopAnimation();

            // With two fingers down the user is pinching, and that must not start a swipe down
            if (!isZoomedIn.get() && evt.numberOfPointers === 1 && !shouldDisableTransformationGestures.get()) {
                isSwipingDownToClose.set(true);
            }
        },
        onUpdate: (evt) => {
            // Since we're running both pinch and pan gesture handlers simultaneously,
            // we need to make sure that we don't pan when we pinch since we track it as pinch focal gesture.
            if (evt.numberOfPointers > 1) {
                return;
            }

            panVelocityX.set(evt.velocityX);
            panVelocityY.set(evt.velocityY);

            if (!isSwipingDownToClose.get()) {
                if (!isMobileBrowser || (isMobileBrowser && zoomScale.get() !== 1)) {
                    panTranslateX.set((value) => value + evt.changeX);
                }
            }

            if (enableSwipeDownToClose.get() || isSwipingDownToClose.get()) {
                panTranslateY.set((value) => value + evt.changeY);
            }
        },
        onDeactivate: () => {
            // Add pan translation to total offset and reset gesture variables
            offsetX.set((value) => value + panTranslateX.get());
            offsetY.set((value) => value + panTranslateY.get());

            // Reset pan gesture variables
            panTranslateX.set(0);
            panTranslateY.set(0);

            // If we are swiping (in the pager), we don't want to return to boundaries
            if (shouldDisableTransformationGestures.get()) {
                // finishPanGesture is skipped here, so the swipe down has to be ended explicitly
                isSwipingDownToClose.set(false);
                return;
            }

            finishPanGesture();
        },
    });

    return panGesture;
};

export default useCanvasPanGesture;
