/**
 * The violation fixer's swipeable stack: the current card on top and the edges of the next ones peeking below it. Swiping the top
 * card right runs Next and swiping it left runs Ignore, through the same handlers as the footer buttons, which call
 * `swipe` so a button press flies the card off the same way.
 */
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';

import type {ReactNode, Ref} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import type {SharedValue} from 'react-native-reanimated';

import React, {use, useEffect, useImperativeHandle} from 'react';
import {View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import Animated, {Extrapolation, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import useBlockPressAfterSwipe from './useBlockPressAfterSwipe';
import ViolationFixerStackLayoutContext from './ViolationFixerStackLayoutContext';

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
    onSwipeLeft: () => Promise<void>;

    ref?: Ref<ViolationFixerCardStackHandle>;
};

/** How far the top card has gone, from 0 at rest to 1 when it has moved a full stack width */
function getSwipeProgress(translationX: number, stackWidth: number) {
    'worklet';

    return Math.min(1, Math.abs(translationX) / stackWidth);
}

/** The fill of a card at each place in the stack, from the top card's own to the deepest edge's, each a shade darker */
function getStackedCardColors(theme: ThemeColors) {
    return [theme.cardBG, interpolateColor(0.5, [0, 1], [theme.hoverComponentBG, theme.activeComponentBG]), theme.activeComponentBG];
}

/**
 * At rest the cards behind are blank edges sized to the top card, each a step lower, smaller and darker. As the top card
 * moves, the next card takes its place: it grows to its own size, its content fades in, and the card after it moves up to
 * the next card's resting place.
 */
function getStackedCardStyle(depth: number, progress: number, topCardHeight: number, nextCardHeight: number, colors: string[]) {
    'worklet';

    const restingDepth = interpolate(progress, [0, 1], [depth, depth - 1]);
    return {
        // Every card behind grows with the next one, so they all match the new top card's height when it takes over.
        height: interpolate(progress, [0, 1], [topCardHeight, nextCardHeight || topCardHeight]),
        // Hidden until the top card has laid out, so the edges don't show at zero height for a frame.
        opacity: topCardHeight ? 1 : 0,
        backgroundColor: interpolateColor(restingDepth, [0, 1, 2], colors),
        // Scaled from the bottom edge, so each card's bottom shows by the offset below the one in front of it.
        transformOrigin: 'bottom',
        transform: [{translateY: restingDepth * CONST.VIOLATION_FIXER.STACKED_CARD_OFFSET}, {scale: 1 - restingDepth * CONST.VIOLATION_FIXER.STACKED_CARD_SCALE_STEP}],
    };
}

type BlankStackedCardProps = {
    /** The card's place behind the top card, from 2 for the card after the next one */
    depth: number;

    translateX: SharedValue<number>;
    stackWidth: SharedValue<number>;
    topCardHeight: SharedValue<number>;
    nextCardHeight: SharedValue<number>;

    /** How far the card has come in, from 0 one place up and hidden to 1 at its place. Only a card that just joined the back of the stack moves in. */
    entrance?: SharedValue<number>;
};

/** One of the blank edges behind the next card, which moves up a place as the top card leaves */
function BlankStackedCard({depth, translateX, stackWidth, topCardHeight, nextCardHeight, entrance}: BlankStackedCardProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const colors = getStackedCardColors(theme);
    const animatedStyle = useAnimatedStyle(() => {
        const width = stackWidth.get() || 1;
        const entranceProgress = entrance ? entrance.get() : 1;
        const style = getStackedCardStyle(depth - 1 + entranceProgress, getSwipeProgress(translateX.get(), width), topCardHeight.get(), nextCardHeight.get(), colors);
        return {...style, opacity: style.opacity * entranceProgress};
    });

    return (
        <Animated.View
            style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.widgetContainer, animatedStyle]}
            pointerEvents="none"
        />
    );
}

function ViolationFixerCardStack({topCard, nextCard, cardsBehindCount, canSwipeRight, onSwipeRight, onSwipeLeft, ref}: ViolationFixerCardStackProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {getLayout, saveLayout} = use(ViolationFixerStackLayoutContext);
    const previousLayout = getLayout();
    const translateX = useSharedValue(0);
    // A stack mounted after a card left starts where the previous one ended: same width, and the card that moved up keeps its height.
    const stackWidth = useSharedValue(previousLayout.stackWidth);
    const topCardHeight = useSharedValue(previousLayout.nextCardHeight);
    const nextCardHeight = useSharedValue(0);
    const {ref: topCardContentRef, blockNextPress} = useBlockPressAfterSwipe();

    // With as many cards behind as the stack shows, the deepest one wasn't shown before the last card left, so it moves in.
    // The first stack the fixer shows appears whole.
    const isFollowingPreviousStack = previousLayout.stackWidth > 0;
    const hasNewDeepestCard = isFollowingPreviousStack && cardsBehindCount >= CONST.VIOLATION_FIXER.MAX_STACKED_CARDS_BEHIND;
    const deepestCardEntrance = useSharedValue(hasNewDeepestCard ? 0 : 1);

    useEffect(() => {
        if (deepestCardEntrance.get() === 1) {
            return;
        }
        deepestCardEntrance.set(withTiming(1, {duration: CONST.VIOLATION_FIXER.STACKED_CARD_ENTER_DURATION}));
    }, [deepestCardEntrance]);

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
    const stackedCardColors = getStackedCardColors(theme);
    const nextCardStyle = useAnimatedStyle(() => {
        const width = stackWidth.get() || 1;
        return getStackedCardStyle(1, getSwipeProgress(translateX.get(), width), topCardHeight.get(), nextCardHeight.get(), stackedCardColors);
    });

    const nextCardContentStyle = useAnimatedStyle(() => ({
        opacity: interpolate(getSwipeProgress(translateX.get(), stackWidth.get() || 1), [0, CONST.VIOLATION_FIXER.NEXT_CARD_CONTENT_FADE_IN_END], [0, 1], Extrapolation.CLAMP),
    }));

    // The blank edges behind the next card, deepest first so each renders below the one in front of it. Every card but the
    // deepest casts a shadow on the card behind it.
    const blankCardDepths = Array.from({length: Math.max(0, Math.min(cardsBehindCount, CONST.VIOLATION_FIXER.MAX_STACKED_CARDS_BEHIND) - 1)}, (_, index) => index + 2).reverse();

    const updateStackWidth = (event: LayoutChangeEvent) => {
        stackWidth.set(event.nativeEvent.layout.width);
        saveLayout({stackWidth: event.nativeEvent.layout.width});
    };

    // The edges follow later changes in the top card's height, like a card that moved up laying out at its own height.
    const updateTopCardHeight = (event: LayoutChangeEvent) => {
        const {height} = event.nativeEvent.layout;
        topCardHeight.set(topCardHeight.get() ? withTiming(height, {duration: CONST.VIOLATION_FIXER.STACKED_CARD_RESIZE_DURATION}) : height);
    };

    const updateNextCardHeight = (event: LayoutChangeEvent) => {
        nextCardHeight.set(event.nativeEvent.layout.height);
        saveLayout({nextCardHeight: event.nativeEvent.layout.height});
    };

    return (
        // The bottom padding makes room for the edges peeking below the top card, so the page scrolls to them.
        <View
            style={[styles.pRelative, styles.pb5]}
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
                        entrance={depth === blankCardDepths.at(0) ? deepestCardEntrance : undefined}
                    />
                ))}
            {!!nextCard && (
                <Animated.View
                    style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.widgetContainer, blankCardDepths.length > 0 && styles.stackedCardShadow, nextCardStyle]}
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
            <GestureDetector
                gesture={panGesture}
                // On web the detector blocks touch scrolling unless told otherwise, so a vertical drag on the card scrolls the page.
                touchAction="pan-y"
            >
                <Animated.View
                    style={[!!nextCard && styles.stackedCardShadow, topCardStyle]}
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
