/** Animates the AI insight row's height when its content changes, so the charts below slide instead of jumping. */
import useHorizontalSafeAreaReach from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import getSpacing from '@libs/getSpacing';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';

import React, {useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

const HEIGHT_TIMING = {
    duration: CONST.ANIMATED_TRANSITION,
    easing: Easing.out(Easing.cubic),
};

type InsightsAICardRowHeightTransitionProps = {
    /** Identifies what the row shows. A new key animates to the new height, while the same key with a new height (a resize) snaps. Undefined when the row shows nothing. */
    contentKey: string | undefined;

    /** Styles the row, which clips the content to its animated height */
    style?: StyleProp<ViewStyle>;

    children?: ReactNode;
};

function InsightsAICardRowHeightTransition({contentKey, style, children}: InsightsAICardRowHeightTransitionProps) {
    const styles = useThemeStyles();
    const {values} = useLayoutSpacing();
    const isReducedMotionEnabled = Accessibility.useReducedMotion();
    const isInitiallyEmpty = contentKey === undefined;
    const height = useSharedValue<number | undefined>(isInitiallyEmpty ? 0 : undefined);
    // 1 while the row is empty. It cancels the dashboard gap under the row, so an empty row takes no space, like an unmounted one.
    const collapseProgress = useSharedValue(isInitiallyEmpty ? 1 : 0);
    const measuredContentKey = useRef(contentKey);
    const hasMeasured = useRef(false);
    const cardGap = values.cardGap;
    const reach = useHorizontalSafeAreaReach();
    const margins = StyleSheet.flatten(style) ?? {};
    // The row clips its content, so it reaches through the horizontal safe area too, or it would cut off a scroll view's bleed (see useHorizontalSafeAreaBleed).
    const safeAreaReachStyle: ViewStyle | undefined =
        reach.left || reach.right
            ? {
                  marginLeft: getSpacing(margins, ['marginLeft', 'marginHorizontal', 'margin']) - reach.left,
                  marginRight: getSpacing(margins, ['marginRight', 'marginHorizontal', 'margin']) - reach.right,
              }
            : undefined;

    const animatedStyle = useAnimatedStyle(() => ({
        height: height.get(),
        marginBottom: -cardGap * collapseProgress.get(),
    }));

    const updateHeight = (event: LayoutChangeEvent) => {
        const contentHeight = event.nativeEvent.layout.height;
        const nextCollapseProgress = contentHeight === 0 ? 1 : 0;
        const shouldAnimate = hasMeasured.current && measuredContentKey.current !== contentKey && !isReducedMotionEnabled;
        hasMeasured.current = true;
        measuredContentKey.current = contentKey;

        height.set(shouldAnimate ? withTiming(contentHeight, HEIGHT_TIMING) : contentHeight);
        collapseProgress.set(shouldAnimate ? withTiming(nextCollapseProgress, HEIGHT_TIMING) : nextCollapseProgress);
    };

    return (
        <Animated.View style={[style, safeAreaReachStyle, styles.overflowHidden, animatedStyle]}>
            {/* Out of flow, so the content keeps its own height while the row is shorter. In flow, native lays it out at the row's height and never reports it growing. */}
            <View
                style={[styles.pAbsolute, styles.t0, {left: reach.left, right: reach.right}]}
                onLayout={updateHeight}
            >
                {children}
            </View>
        </Animated.View>
    );
}

export default InsightsAICardRowHeightTransition;
