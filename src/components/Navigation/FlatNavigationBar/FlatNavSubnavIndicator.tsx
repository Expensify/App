/** The highlight and the marker of the active row of the subnav. They slide to the new row together when the active search changes. */
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React, {useEffect} from 'react';
import {StyleSheet} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

type FlatNavSubnavIndicatorProps = {
    /** Distance from the top of the subnav to the top of the active row. Undefined when no row is active, which hides the indicator. */
    top: number | undefined;
};

function FlatNavSubnavIndicator({top}: FlatNavSubnavIndicatorProps) {
    const styles = useThemeStyles();
    const offset = useSharedValue(top ?? 0);
    const opacity = useSharedValue(top === undefined ? 0 : 1);

    useEffect(() => {
        if (top === undefined) {
            opacity.set(0);
            return;
        }

        // Jump rather than slide when the indicator is appearing, so it does not travel from a row it was never on.
        if (opacity.get() === 0) {
            offset.set(top);
        } else {
            offset.set(withTiming(top, {duration: CONST.ANIMATED_TRANSITION, easing: Easing.out(Easing.cubic)}));
        }
        opacity.set(1);
    }, [top, offset, opacity]);

    const animatedStyle = useAnimatedStyle(() => ({opacity: opacity.get(), transform: [{translateY: offset.get()}]}));

    return (
        <Animated.View
            testID="FlatNavSubnavIndicator"
            style={[styles.flatNavigationBarSubnavIndicator, animatedStyle]}
            pointerEvents="none"
        >
            <Animated.View style={[StyleSheet.absoluteFill, styles.borderRadiusComponentNormal, styles.hoveredComponentBG]} />
            <Animated.View style={styles.flatNavigationBarSubnavMarker} />
        </Animated.View>
    );
}

export default FlatNavSubnavIndicator;
