/**
 * The top card or the card behind it. It keeps the same views in both places, so moving up doesn't redraw its content.
 */
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import Animated, {Extrapolation, interpolate, useAnimatedStyle} from 'react-native-reanimated';

import type {StackLayout} from './types';

import StackedCardContent from './StackedCardContent';
import {getStackedCardColors, getStackedCardStyle} from './utils';

type StackedCardProps = StackLayout & {
    /** The card's place in the queue */
    index: number;

    /** Whether it is the top card, which the user drags. The card behind it shows below it and fades its content in as it moves up. */
    isTop: boolean;

    /** How far the top card is dragged or flown sideways */
    translateX: SharedValue<number>;

    stackWidth: SharedValue<number>;

    /** Whether the card casts a shadow on the card behind it */
    hasShadow: boolean;

    /** Whether the top card has flown off. It stays invisible on top until the page moves on, so it takes no touches. */
    hasLeft: boolean;

    children: ReactNode;
};

function StackedCard({index, isTop, progress, cardHeights, translateX, stackWidth, hasShadow, hasLeft, children}: StackedCardProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const colors = getStackedCardColors(theme);

    const cardStyle = useAnimatedStyle(() => {
        const depth = index - progress.get();
        if (!isTop) {
            return getStackedCardStyle(depth, progress.get(), cardHeights.get(), colors);
        }
        const width = stackWidth.get() || 1;
        return {
            // Sized by its content in the frame the content grows. The measured height lands a few frames later, and the
            // card would clip its bottom until then.
            height: 'auto',
            // The top card fades out as it flies off.
            opacity: interpolate(depth, [-1, 0], [0, 1], Extrapolation.CLAMP),
            backgroundColor: colors.at(0),
            transformOrigin: 'center',
            transform: [
                {translateY: 0},
                {scale: 1},
                {translateX: translateX.get()},
                {
                    rotate: `${interpolate(translateX.get(), [-width, width], [-CONST.SWIPEABLE_CARD_STACK.MAX_ROTATION_DEG, CONST.SWIPEABLE_CARD_STACK.MAX_ROTATION_DEG])}deg`,
                },
            ],
        };
    });

    // The card behind shows only its edge until the top card is on its way off.
    const contentStyle = useAnimatedStyle(() => ({
        opacity: isTop ? 1 : interpolate(index - progress.get(), [1, 1 - CONST.SWIPEABLE_CARD_STACK.NEXT_CARD_CONTENT_SHOWN_PROGRESS], [0, 1], Extrapolation.CLAMP),
    }));

    // The card's height comes from its content, so the card behind can take the top card's height and grow into its own.
    // The top card and the card behind can lay out in the same frame, for example when a saved card drops the card that
    // was behind it, so each height is merged on the UI thread, where one update can't overwrite the other.
    const saveContentHeight = (event: LayoutChangeEvent) => {
        const height = event.nativeEvent.layout.height;
        cardHeights.modify((heights) => {
            'worklet';

            return {...heights, [index]: height};
        });
    };

    return (
        <Animated.View
            style={[!isTop && [styles.pAbsolute, styles.t0, styles.l0, styles.r0], styles.widgetContainer, hasShadow && styles.stackedCardShadow, cardStyle]}
            pointerEvents={isTop && !hasLeft ? 'auto' : 'none'}
            accessibilityElementsHidden={!isTop}
            importantForAccessibility={isTop ? 'auto' : 'no-hide-descendants'}
        >
            <Animated.View
                style={contentStyle}
                onLayout={saveContentHeight}
            >
                <StackedCardContent inert={!isTop}>{children}</StackedCardContent>
            </Animated.View>
        </Animated.View>
    );
}

export default StackedCard;
