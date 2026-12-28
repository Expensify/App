/**
 * One of the blank edges behind the next card, which moves up a place as the top card leaves.
 */
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';

import type {StackLayout} from './types';

import {getStackedCardColors, getStackedCardStyle} from './utils';

type BlankStackedCardProps = StackLayout & {
    /** The card's place in the queue, two or more places after the top card */
    index: number;
};

function BlankStackedCard({index, progress, cardHeights}: BlankStackedCardProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const colors = getStackedCardColors(theme);
    const animatedStyle = useAnimatedStyle(() => getStackedCardStyle(index - progress.get(), progress.get(), cardHeights.get(), colors));

    return (
        <Animated.View
            style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.widgetContainer, animatedStyle]}
            pointerEvents="none"
        />
    );
}

export default BlankStackedCard;
