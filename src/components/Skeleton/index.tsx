/**
 * Renders children as a static base and a pulsing foreground, so they must be pure geometry
 * without effects, subscriptions, or interactive content.
 */
import useIsScreenVisible from '@hooks/useIsScreenVisible';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';

import React from 'react';
import {StyleSheet, View} from 'react-native';
import Animated from 'react-native-reanimated';

import type {SkeletonProps} from './types';

import {DEFAULT_SPEED_SECONDS, getSkeletonAnimation} from './animations';
import SkeletonContext from './SkeletonContext';
import SkeletonViewCircle from './SkeletonViewCircle';
import SkeletonViewRect from './SkeletonViewRect';

function Skeleton({children, width, height, style, backgroundColor, foregroundColor, shouldAnimate = true, speed = DEFAULT_SPEED_SECONDS, testID}: SkeletonProps) {
    const styles = useThemeStyles();
    const isScreenVisible = useIsScreenVisible();
    const isReducedMotionEnabled = Accessibility.useReducedMotion();
    const isAnimating = shouldAnimate && !isReducedMotionEnabled && speed > 0 && Number.isFinite(speed);
    const context = {backgroundColor, foregroundColor, isForegroundLayer: false};

    return (
        <View
            testID={testID}
            accessible={false}
            aria-hidden
            style={[styles.pRelative, styles.overflowHidden, {width, height}, style, styles.pointerEventsNone]}
        >
            {/* Keep a static base beneath the pulsing copy so fading reveals the base color, not the page behind it. */}
            <SkeletonContext.Provider value={context}>{children}</SkeletonContext.Provider>
            {isAnimating && (
                <Animated.View
                    testID={testID ? `${testID}-pulse` : undefined}
                    style={[StyleSheet.absoluteFill, getSkeletonAnimation(speed), {animationPlayState: isScreenVisible ? 'running' : 'paused'}]}
                >
                    <SkeletonContext.Provider value={{...context, isForegroundLayer: true}}>{children}</SkeletonContext.Provider>
                </Animated.View>
            )}
        </View>
    );
}

Skeleton.displayName = 'Skeleton';
Skeleton.Rect = SkeletonViewRect;
Skeleton.Circle = SkeletonViewCircle;

export default Skeleton;
