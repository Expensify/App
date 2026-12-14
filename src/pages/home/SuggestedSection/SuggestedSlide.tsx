import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';

type SuggestedSlideProps = {
    index: number;

    /** The other slides only show while they move past the current one */
    isCurrent: boolean;

    /** The index in view, fractional while the slides move */
    position: SharedValue<number>;

    width: SharedValue<number>;

    children: ReactNode;
};

function SuggestedSlide({index, isCurrent, position, width, children}: SuggestedSlideProps) {
    const styles = useThemeStyles();
    const animatedStyle = useAnimatedStyle(() => ({transform: [{translateX: (index - position.get()) * width.get()}]}));

    return (
        <Animated.View
            // The current slide sets the height of the section
            style={[styles.w100, !isCurrent && [styles.pAbsolute, styles.t0, styles.l0], animatedStyle]}
            aria-hidden={!isCurrent}
            pointerEvents={isCurrent ? 'auto' : 'none'}
        >
            {children}
        </Animated.View>
    );
}

export default SuggestedSlide;
