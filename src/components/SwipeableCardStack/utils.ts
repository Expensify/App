/**
 * The look of the cards behind the top one, worked out on the UI thread for each frame as the stack moves.
 */
import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';

import {Extrapolation, interpolate, interpolateColor} from 'react-native-reanimated';

import type {CardHeights} from './types';

/** The fill of a card at each place in the stack, from the top card's own to the deepest edge's, each a shade darker */
function getStackedCardColors(theme: ThemeColors) {
    return [theme.cardBG, interpolateColor(0.5, [0, 1], [theme.hoverComponentBG, theme.activeComponentBG]), theme.activeComponentBG];
}

/**
 * The height of every card behind the top one: the top card's own, growing into the next card's as the top card leaves, so
 * the edges all match the new top card when it takes over.
 */
function getStackedCardHeight(progress: number, heights: CardHeights) {
    'worklet';

    const topCardIndex = Math.floor(progress);
    const topCardHeight = heights[topCardIndex] ?? 0;
    return interpolate(progress - topCardIndex, [0, 1], [topCardHeight, heights[topCardIndex + 1] || topCardHeight]);
}

/**
 * A card behind the top one, `depth` places down: a step lower, smaller and darker for each place. A card past the deepest place
 * the stack shows is hidden, and fades in as it moves up to that place. It sets every key the top card's style sets, so a card
 * that becomes the top one keeps the look it had.
 */
function getStackedCardStyle(depth: number, progress: number, heights: CardHeights, colors: string[]) {
    'worklet';

    const height = getStackedCardHeight(progress, heights);
    return {
        height,
        // Hidden until the top card has laid out, so the edges don't show at zero height for a frame.
        opacity: height ? interpolate(depth, [CONST.SWIPEABLE_CARD_STACK.MAX_STACKED_CARDS_BEHIND, CONST.SWIPEABLE_CARD_STACK.MAX_STACKED_CARDS_BEHIND + 1], [1, 0], Extrapolation.CLAMP) : 0,
        backgroundColor: interpolateColor(depth, [0, 1, 2], colors),
        // Scaled from the bottom edge, so each card's bottom shows by the offset below the one in front of it.
        transformOrigin: 'bottom',
        transform: [
            {translateY: depth * CONST.SWIPEABLE_CARD_STACK.STACKED_CARD_OFFSET},
            {scale: 1 - depth * CONST.SWIPEABLE_CARD_STACK.STACKED_CARD_SCALE_STEP},
            {translateX: 0},
            {rotate: '0deg'},
        ],
    };
}

export {getStackedCardColors, getStackedCardStyle};
