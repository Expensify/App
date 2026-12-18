/**
 * The violation fixer's swipeable stack: the current card on top and the edges of the next ones peeking below it. Swiping the top
 * card right runs Next and swiping it left runs Ignore, through the same handlers as the footer buttons, which call
 * `swipe` so a button press flies the card off the same way.
 */
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ReactNode, Ref} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import type {SharedValue} from 'react-native-reanimated';

import React, {useImperativeHandle} from 'react';
import {View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import Animated, {Extrapolation, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import useBlockPressAfterSwipe from './useBlockPressAfterSwipe';

type SwipeDirection = 'left' | 'right';

type ViolationFixerCardStackHandle = {
    /** Flies the top card off in the given direction, then runs that direction's handler */
    swipe: (direction: SwipeDirection) => void;
};

type ViolationFixerCardStackProps = {
    /** The card the user is working on */
    topCard: ReactNode;

    /** The card after it, shown behind the top card. Undefined on the last card. */
    nextCard?: ReactNode;

    /** How many cards follow the top one, which sets how many edges peek below it */
    cardsBehindCount: number;

    /** Whether a swipe right may run Next. A card with nothing to save can only be ignored. */
    canSwipeRight: boolean;

    /** Runs Next. Resolves to whether the card left the stack; when it stays, for a new violation, the card springs back. */
    onSwipeRight: () => Promise<boolean>;

    /** Runs Ignore */
    onSwipeLeft: () => void;

    ref?: Ref<ViolationFixerCardStackHandle>;
};

/** How far the top card has gone, from 0 at rest to 1 when it has moved a full stack width */
function getSwipeProgress(translationX: number, stackWidth: number) {
    'worklet';

    return Math.min(1, Math.abs(translationX) / stackWidth);
}

/**
 * At rest the cards behind are blank edges sized to the top card, each a step lower and narrower. As the top card moves,
 * the next card takes its place: it grows to its own size and its content fades in, and the card after it moves up to
 * the next card's resting place.
 */
function getStackedCardStyle(depth: number, progress: number, topCardHeight: number, nextCardHeight: number, stackWidth: number) {
    'worklet';

    const restingDepth = interpolate(progress, [0, 1], [depth, depth - 1]);
    return {
        // Every card behind grows with the next one, so they all match the new top card's height when it takes over.
        height: interpolate(progress, [0, 1], [topCardHeight, nextCardHeight || topCardHeight]),
        // Hidden until the top card has laid out, so the edges don't show at zero height for a frame.
        opacity: topCardHeight ? 1 : 0,
        transform: [
            {translateY: restingDepth * CONST.VIOLATION_FIXER.STACKED_CARD_OFFSET},
            {scaleX: (stackWidth - 2 * restingDepth * CONST.VIOLATION_FIXER.STACKED_CARD_INSET) / stackWidth},
        ],
    };
}

type BlankStackedCardProps = {
    /** The card's place behind the top card, from 2 for the card after the next one */
    depth: number;

    translateX: SharedValue<number>;
    stackWidth: SharedValue<number>;
    topCardHeight: SharedValue<number>;
    nextCardHeight: SharedValue<number>;
};

/** One of the blank edges behind the next card, which moves up a place as the top card leaves */
function BlankStackedCard({depth, translateX, stackWidth, topCardHeight, nextCardHeight}: BlankStackedCardProps) {
    const styles = useThemeStyles();
    const animatedStyle = useAnimatedStyle(() => {
        const width = stackWidth.get() || 1;
        return getStackedCardStyle(depth, getSwipeProgress(translateX.get(), width), topCardHeight.get(), nextCardHeight.get(), width);
    });

    return (
        <Animated.View
            style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.border, styles.widgetContainer, animatedStyle]}
            pointerEvents="none"
        />
    );
}

function ViolationFixerCardStack({topCard, nextCard, cardsBehindCount, canSwipeRight, onSwipeRight, onSwipeLeft, ref}: ViolationFixerCardStackProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const translateX = useSharedValue(0);
    const stackWidth = useSharedValue(0);
    const topCardHeight = useSharedValue(0);
    const nextCardHeight = useSharedValue(0);
    const {ref: topCardContentRef, blockNextPress} = useBlockPressAfterSwipe();

    const runSwipeRight = async () => {
        const hasLeft = await onSwipeRight();
        if (hasLeft) {
            return;
        }
        translateX.set(withSpring(0));
    };

    const flyOff = (direction: SwipeDirection) => {
        'worklet';

        const sign = direction === 'right' ? 1 : -1;
        translateX.set(
            withTiming(sign * stackWidth.get() * CONST.VIOLATION_FIXER.FLY_OFF_DISTANCE_RATIO, {duration: CONST.VIOLATION_FIXER.FLY_OFF_DURATION}, (isFinished) => {
                if (!isFinished) {
                    return;
                }
                if (direction === 'right') {
                    scheduleOnRN(runSwipeRight);
                    return;
                }
                scheduleOnRN(onSwipeLeft);
            }),
        );
    };

    useImperativeHandle(ref, () => ({
        swipe: (direction: SwipeDirection) => {
            if (direction === 'right' && !canSwipeRight) {
                return;
            }
            flyOff(direction);
        },
    }));

    // The horizontal offsets let a vertical drag that starts on the card fall through to the page's scroll.
    const panGesture = usePanGesture({
        activeOffsetX: [-CONST.VIOLATION_FIXER.SWIPE_ACTIVATION_OFFSET, CONST.VIOLATION_FIXER.SWIPE_ACTIVATION_OFFSET],
        failOffsetY: [-CONST.VIOLATION_FIXER.SWIPE_ACTIVATION_OFFSET, CONST.VIOLATION_FIXER.SWIPE_ACTIVATION_OFFSET],
        onActivate: () => {
            scheduleOnRN(blockNextPress);
        },
        onUpdate: (event) => {
            translateX.set(canSwipeRight ? event.translationX : Math.min(0, event.translationX));
        },
        onDeactivate: (event) => {
            const threshold = stackWidth.get() * CONST.VIOLATION_FIXER.SWIPE_THRESHOLD_RATIO;
            if (canSwipeRight && event.translationX > threshold) {
                flyOff('right');
                return;
            }
            if (event.translationX < -threshold) {
                flyOff('left');
                return;
            }
            translateX.set(withSpring(0));
        },
    });

    const topCardStyle = useAnimatedStyle(() => {
        const width = stackWidth.get() || 1;
        return {
            transform: [
                {translateX: translateX.get()},
                {
                    rotate: `${interpolate(translateX.get(), [-width, width], [-CONST.VIOLATION_FIXER.MAX_ROTATION_DEG, CONST.VIOLATION_FIXER.MAX_ROTATION_DEG])}deg`,
                },
            ],
        };
    });

    // Each style reads translateX and stackWidth itself: Reanimated reruns a style only for the shared values it reads directly.
    const nextCardStyle = useAnimatedStyle(() => {
        const width = stackWidth.get() || 1;
        const progress = getSwipeProgress(translateX.get(), width);
        return {
            ...getStackedCardStyle(1, progress, topCardHeight.get(), nextCardHeight.get(), width),
            // The edge's outline fades with it, since the card it becomes has none.
            borderColor: interpolateColor(progress, [0, CONST.VIOLATION_FIXER.NEXT_CARD_CONTENT_FADE_IN_END], [theme.border, theme.cardBG]),
        };
    });

    const nextCardContentStyle = useAnimatedStyle(() => ({
        opacity: interpolate(getSwipeProgress(translateX.get(), stackWidth.get() || 1), [0, CONST.VIOLATION_FIXER.NEXT_CARD_CONTENT_FADE_IN_END], [0, 1], Extrapolation.CLAMP),
    }));

    // The blank edges behind the next card, deepest first so each renders below the one in front of it.
    const blankCardDepths = Array.from({length: Math.max(0, Math.min(cardsBehindCount, CONST.VIOLATION_FIXER.MAX_STACKED_CARDS_BEHIND) - 1)}, (_, index) => index + 2).reverse();

    const updateStackWidth = (event: LayoutChangeEvent) => {
        stackWidth.set(event.nativeEvent.layout.width);
    };

    const updateTopCardHeight = (event: LayoutChangeEvent) => {
        topCardHeight.set(event.nativeEvent.layout.height);
    };

    const updateNextCardHeight = (event: LayoutChangeEvent) => {
        nextCardHeight.set(event.nativeEvent.layout.height);
    };

    return (
        // The bottom padding makes room for the edges peeking below the top card, so the page scrolls to them.
        <View
            style={[styles.pRelative, styles.pb6]}
            onLayout={updateStackWidth}
        >
            {!!nextCard &&
                blankCardDepths.map((depth) => (
                    <BlankStackedCard
                        key={depth}
                        depth={depth}
                        translateX={translateX}
                        stackWidth={stackWidth}
                        topCardHeight={topCardHeight}
                        nextCardHeight={nextCardHeight}
                    />
                ))}
            {!!nextCard && (
                <Animated.View
                    style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.border, styles.widgetContainer, nextCardStyle]}
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <Animated.View
                        style={nextCardContentStyle}
                        onLayout={updateNextCardHeight}
                    >
                        {nextCard}
                    </Animated.View>
                </Animated.View>
            )}
            <GestureDetector gesture={panGesture}>
                <Animated.View
                    style={topCardStyle}
                    onLayout={updateTopCardHeight}
                >
                    <View ref={topCardContentRef}>{topCard}</View>
                </Animated.View>
            </GestureDetector>
        </View>
    );
}

export default ViolationFixerCardStack;
export type {ViolationFixerCardStackHandle};
