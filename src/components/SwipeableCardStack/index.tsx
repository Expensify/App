/**
 * A swipeable stack of cards: the current card on top and the edges of the next ones peeking below it. Swiping the top
 * card right or left runs the handler for that direction. The screen's buttons call `swipe`, so a button press flies the
 * card off the same way. While the user drags, only the top card moves; once it is let go
 * past the threshold, it flies off and fades out while the cards behind move up a place, all on the modal easing curve.
 *
 * The stack stays mounted from card to card, and each card stays mounted from the moment it shows behind the top one until it
 * leaves. Where a card sits comes from its place in the queue and from `progress`, the queue place the stack has reached, so
 * nothing moves or redraws when the page makes the next card the current one.
 */
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';

import type {ReactNode, Ref} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import type {SharedValue} from 'react-native-reanimated';

import React, {useImperativeHandle, useState} from 'react';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import Animated, {Easing, Extrapolation, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withTiming} from 'react-native-reanimated';
import {scheduleOnRN, scheduleOnUI} from 'react-native-worklets';

import type {SwipeableCard, SwipeableCardStackHandle, SwipeDirection} from './types';

import useBlockPressAfterSwipe from './useBlockPressAfterSwipe';

// The app's modal easing curve, so the stack moves like the app's sheets and pop-ups.
const easing = Easing.bezier(0.76, 0, 0.24, 1);
const STACK_TIMING = {duration: CONST.SWIPEABLE_CARD_STACK.FLY_OFF_DURATION, easing};

/** Measured content height of each card, by its place in the queue */
type CardHeights = Record<number, number>;

type SwipeableCardStackProps = {
    /** The card the user is working on */
    topCard: SwipeableCard;

    /** The card after it, shown behind the top card. Undefined on the last card. */
    nextCard?: SwipeableCard;

    /** Place of the top card in the queue. The card behind it is at the next place. */
    topCardIndex: number;

    /** How many cards follow the top one, which sets how many edges peek below it */
    cardsBehindCount: number;

    /** Whether the top card may be swiped right */
    canSwipeRight: boolean;

    /** Called on a swipe right. Resolves to whether the card left the stack; when it stays, the card springs back. */
    onSwipeRight: () => Promise<boolean>;

    /** Called on a swipe left, after which the card always leaves */
    onSwipeLeft: () => Promise<void>;

    /** A worklet called on the UI thread as the top card starts to fly off, so what it starts moves in the same frames */
    onTopCardLeave: () => void;

    ref?: Ref<SwipeableCardStackHandle>;
};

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

type StackLayout = {
    /** The queue place the stack has reached: the top card's place at rest, one more once the top card has left */
    progress: SharedValue<number>;

    cardHeights: SharedValue<CardHeights>;
};

type BlankStackedCardProps = StackLayout & {
    /** The card's place in the queue, two or more places after the top card */
    index: number;
};

/** One of the blank edges behind the next card, which moves up a place as the top card leaves */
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

/** The top card or the card behind it. It keeps the same views in both places, so moving up doesn't redraw its content. */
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
            height: cardHeights.get()[index],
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
                {children}
            </Animated.View>
        </Animated.View>
    );
}

function SwipeableCardStack({topCard, nextCard, topCardIndex, cardsBehindCount, canSwipeRight, onSwipeRight, onSwipeLeft, onTopCardLeave, ref}: SwipeableCardStackProps) {
    const styles = useThemeStyles();
    const translateX = useSharedValue(0);
    const stackWidth = useSharedValue(0);
    const progress = useSharedValue(topCardIndex);
    const cardHeights = useSharedValue<CardHeights>({});
    const {ref: stackRef, blockNextPress} = useBlockPressAfterSwipe();
    // The place of the card that flew off. It stays on top while its save runs, so a tap there would reach the old card.
    const [leftCardIndex, setLeftCardIndex] = useState<number>();

    // The top card is leaving, or coming back after a save that kept it, until the page moves to the next card.
    const isTopCardMoving = () => {
        'worklet';

        return progress.get() !== topCardIndex;
    };

    // Brings back a card that flew right, from the side it left by.
    const returnTopCard = () => {
        'worklet';

        translateX.set(withSequence(withTiming(stackWidth.get() * CONST.SWIPEABLE_CARD_STACK.FLY_OFF_DISTANCE_RATIO, {duration: 0}), withTiming(0, STACK_TIMING)));
        progress.set(withTiming(topCardIndex, STACK_TIMING));
    };

    const runSwipeRight = async () => {
        const hasLeft = await onSwipeRight();
        if (hasLeft) {
            return;
        }
        setLeftCardIndex(undefined);
        returnTopCard();
    };

    const flyOff = (direction: SwipeDirection) => {
        'worklet';

        const sign = direction === 'right' ? 1 : -1;
        onTopCardLeave();
        scheduleOnRN(setLeftCardIndex, topCardIndex);
        progress.set(withTiming(topCardIndex + 1, STACK_TIMING));
        translateX.set(
            withTiming(sign * stackWidth.get() * CONST.SWIPEABLE_CARD_STACK.FLY_OFF_DISTANCE_RATIO, STACK_TIMING, (isFinished) => {
                if (!isFinished) {
                    return;
                }
                // The card that left is invisible by now, and the card that takes its place starts from the middle.
                translateX.set(0);
                if (direction === 'right') {
                    scheduleOnRN(runSwipeRight);
                    return;
                }
                scheduleOnRN(onSwipeLeft);
            }),
        );
    };

    useImperativeHandle(ref, () => ({
        // The footer buttons stay as they are while a card leaves, so a press then is dropped here instead of by disabling them.
        swipe: (direction: SwipeDirection) => {
            if (isTopCardMoving() || (direction === 'right' && !canSwipeRight)) {
                return;
            }
            // Flown off on the UI thread, like a swipe, so `onTopCardLeave` runs there too.
            scheduleOnUI(flyOff, direction);
        },
    }));

    // The horizontal offsets let a vertical drag that starts on the card fall through to the page's scroll.
    const panGesture = usePanGesture({
        activeOffsetX: [-CONST.SWIPEABLE_CARD_STACK.SWIPE_ACTIVATION_OFFSET, CONST.SWIPEABLE_CARD_STACK.SWIPE_ACTIVATION_OFFSET],
        failOffsetY: [-CONST.SWIPEABLE_CARD_STACK.SWIPE_ACTIVATION_OFFSET, CONST.SWIPEABLE_CARD_STACK.SWIPE_ACTIVATION_OFFSET],
        onActivate: () => {
            scheduleOnRN(blockNextPress);
        },
        // A card that is flying off or coming back can't be grabbed.
        onUpdate: (event) => {
            if (isTopCardMoving()) {
                return;
            }
            translateX.set(canSwipeRight ? event.translationX : Math.min(0, event.translationX));
        },
        onDeactivate: (event) => {
            if (isTopCardMoving()) {
                return;
            }
            const threshold = stackWidth.get() * CONST.SWIPEABLE_CARD_STACK.SWIPE_THRESHOLD_RATIO;
            if (canSwipeRight && event.translationX > threshold) {
                flyOff('right');
                return;
            }
            if (event.translationX < -threshold) {
                flyOff('left');
                return;
            }
            translateX.set(withTiming(0, STACK_TIMING));
        },
    });

    // The blank edges behind the next card, by their place in the queue, deepest first so each renders below the one in front
    // of it. With more cards left than the stack shows, one more waits hidden at the deepest place, to fade in as the top card leaves.
    const blankCardIndexes = Array.from(
        {length: Math.max(0, Math.min(cardsBehindCount, CONST.SWIPEABLE_CARD_STACK.MAX_STACKED_CARDS_BEHIND + 1) - 1)},
        (_, offset) => topCardIndex + 2 + offset,
    ).reverse();

    const updateStackWidth = (event: LayoutChangeEvent) => {
        stackWidth.set(event.nativeEvent.layout.width);
    };

    return (
        <GestureDetector
            gesture={panGesture}
            // On web the detector blocks touch scrolling unless told otherwise, so a vertical drag on the card scrolls the page.
            touchAction="pan-y"
        >
            {/* The bottom padding makes room for the edges peeking below the top card, so the page scrolls to them. The cards are
                keyed by their ID and by queue place, and the card behind comes before the top one, so React keeps each card's views
                as it moves up. */}
            <Animated.View
                ref={stackRef}
                style={[styles.pRelative, styles.pb5]}
                onLayout={updateStackWidth}
            >
                {blankCardIndexes.map((index) => (
                    <BlankStackedCard
                        key={`blank_${index}`}
                        index={index}
                        progress={progress}
                        cardHeights={cardHeights}
                    />
                ))}
                {!!nextCard && (
                    <StackedCard
                        key={nextCard.id}
                        index={topCardIndex + 1}
                        isTop={false}
                        progress={progress}
                        cardHeights={cardHeights}
                        translateX={translateX}
                        stackWidth={stackWidth}
                        hasShadow={blankCardIndexes.length > 0}
                        hasLeft={false}
                    >
                        {nextCard.content}
                    </StackedCard>
                )}
                <StackedCard
                    key={topCard.id}
                    index={topCardIndex}
                    isTop
                    progress={progress}
                    cardHeights={cardHeights}
                    translateX={translateX}
                    stackWidth={stackWidth}
                    hasShadow={!!nextCard}
                    hasLeft={leftCardIndex === topCardIndex}
                >
                    {topCard.content}
                </StackedCard>
            </Animated.View>
        </GestureDetector>
    );
}

export default SwipeableCardStack;
