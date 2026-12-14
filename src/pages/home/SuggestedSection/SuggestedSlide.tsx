import AlwaysPaintedView from '@components/AlwaysPaintedView';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';

type SuggestedSlideProps = {
    /** Only the current slide can be focused or pressed */
    isCurrent: boolean;

    /** The index in view, fractional while the slides move */
    position: SharedValue<number>;

    width: SharedValue<number>;

    children: ReactNode;
};

function SuggestedSlide({isCurrent, position, width, children}: SuggestedSlideProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    // The slides sit side by side, so all of them move by the same offset
    const animatedStyle = useAnimatedStyle(() => ({transform: [{translateX: -position.get() * width.get()}]}));

    return (
        <Animated.View style={[styles.w100, styles.getWidgetContainerBottomPaddingStyle(shouldUseNarrowLayout), animatedStyle]}>
            {/* aria-hidden alone would leave the hidden slides' buttons in the tab order */}
            <AlwaysPaintedView inert={!isCurrent}>{children}</AlwaysPaintedView>
        </Animated.View>
    );
}

export default SuggestedSlide;
