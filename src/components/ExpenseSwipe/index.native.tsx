import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import CONST from '@src/CONST';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import {useNavigation} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import Animated, {clamp, Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {SwipeDirection} from './types';

import ExpensePreview from './ExpensePreview';
import {useExpenseSwipeControls} from './ExpenseSwipeContext';

const {BACK_SWIPE_WIDTH, ACTIVATION_DISTANCE, VERTICAL_TOLERANCE, MIN_DISTANCE_RATIO, MIN_VELOCITY, BOUNDARY_RESISTANCE, SETTLE_DURATION, MAX_OPEN_WAIT} = CONST.EXPENSE_SWIPE;
const SETTLE_CONFIG = {duration: SETTLE_DURATION, easing: Easing.out(Easing.cubic)};

function ExpenseSwipe({children}: ChildrenProps) {
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const navigation = useNavigation();
    const controls = useExpenseSwipeControls();
    const cancelOpen = controls?.cancelOpen;
    const hasPrevious = !!controls?.previousExpense;
    const hasNext = !!controls?.nextExpense;

    // How much of the next expense is in view, from 0 to 1, or of the previous one, from 0 to -1.
    const progress = useSharedValue(0);

    // Where the drag starts from, which is not 0 when the finger catches the content before it has settled.
    const dragStart = useSharedValue(0);

    // The side the swipe shows an expense on, undefined at rest.
    const [direction, setDirection] = useState<SwipeDirection>();
    const [isOpening, setIsOpening] = useState(false);
    const expense = direction === 1 ? controls?.nextExpense : controls?.previousExpense;

    const stopShowingExpense = () => setDirection(undefined);

    const slideBack = () => {
        'worklet';

        progress.set(
            withTiming(0, SETTLE_CONFIG, (isFinished) => {
                if (!isFinished) {
                    return;
                }
                scheduleOnRN(stopShowingExpense);
            }),
        );
    };

    const openExpense = (openedDirection: SwipeDirection) => {
        // Another screen can open while the content settles, and the expense would be written into that screen's params.
        if (!navigation.isFocused()) {
            slideBack();
            return;
        }
        setIsOpening(true);
        (openedDirection === 1 ? controls?.nextExpense : controls?.previousExpense)?.open();
    };

    // Fields save on blur, and opening another expense unmounts them without one.
    const saveFocusedField = () => Keyboard.dismiss();

    // RHPReportScreen remounts the screen for the opened expense, which also resets the swipe. If nothing opens, the
    // current expense has to come back.
    useEffect(() => {
        if (!isOpening) {
            return;
        }
        const timeoutID = setTimeout(() => {
            cancelOpen?.();
            slideBack();
            setIsOpening(false);
        }, MAX_OPEN_WAIT);
        return () => clearTimeout(timeoutID);
    }, [isOpening, slideBack, cancelOpen]);

    const swipe = usePanGesture({
        enabled: !isOpening && (hasPrevious || hasNext),
        hitSlop: {left: -BACK_SWIPE_WIDTH},
        // Before the first expense there is nothing, so a swipe to the right is left to the system's back gesture.
        activeOffsetX: hasPrevious ? [-ACTIVATION_DISTANCE, ACTIVATION_DISTANCE] : -ACTIVATION_DISTANCE,
        failOffsetX: hasPrevious ? undefined : ACTIVATION_DISTANCE,
        // A scroll that drifts sideways has to stay a scroll.
        failOffsetY: [-VERTICAL_TOLERANCE, VERTICAL_TOLERANCE],
        onActivate: () => {
            const isAtBoundary = progress.get() > 0 ? !hasNext : !hasPrevious;
            // Undoes the resistance, or the content would jump when the finger catches it there.
            dragStart.set(isAtBoundary ? progress.get() / BOUNDARY_RESISTANCE : progress.get());
        },
        onUpdate: (event) => {
            const dragged = clamp(dragStart.get() - event.translationX / windowWidth, -1, 1);
            const draggedDirection = dragged > 0 ? 1 : -1;
            const hasExpense = draggedDirection === 1 ? hasNext : hasPrevious;
            const wasShowingSameSide = progress.get() * draggedDirection > 0;
            progress.set(hasExpense ? dragged : dragged * BOUNDARY_RESISTANCE);
            if (dragged !== 0 && !wasShowingSameSide) {
                scheduleOnRN(setDirection, draggedDirection);
            }
        },
        onDeactivate: (event) => {
            const swipedDirection = progress.get() > 0 ? 1 : -1;
            const hasExpense = swipedDirection === 1 ? hasNext : hasPrevious;
            // Positive while the finger keeps pulling the expense in, so a flick back cancels at any distance.
            const velocity = -event.velocityX * swipedDirection;
            const isFlick = Math.abs(velocity) >= MIN_VELOCITY;
            const isFarEnough = isFlick ? velocity > 0 : Math.abs(progress.get()) >= MIN_DISTANCE_RATIO;
            if (event.canceled || !hasExpense || progress.get() === 0 || !isFarEnough) {
                slideBack();
                return;
            }
            scheduleOnRN(saveFocusedField);
            progress.set(
                withTiming(swipedDirection, SETTLE_CONFIG, (isFinished) => {
                    if (!isFinished) {
                        return;
                    }
                    scheduleOnRN(openExpense, swipedDirection);
                }),
            );
        },
    });

    const currentStyle = useAnimatedStyle(() => ({transform: [{translateX: -progress.get() * windowWidth}]}));
    const previewStyle = useAnimatedStyle(() => ({transform: [{translateX: ((direction ?? 1) - progress.get()) * windowWidth}]}));

    return (
        <GestureDetector gesture={swipe}>
            <View
                style={[styles.flex1, styles.overflowHidden]}
                collapsable={false}
            >
                <Animated.View
                    testID="ExpenseSwipeContent"
                    style={[styles.flex1, currentStyle]}
                >
                    {children}
                </Animated.View>
                {!!direction && !!expense && (
                    <Animated.View
                        style={[StyleSheet.absoluteFill, styles.appBG, previewStyle]}
                        // Keeps a tap on the preview from opening one of its fields before the expense itself is open.
                        pointerEvents="box-only"
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                    >
                        {/* As in the list, the height comes from the content, so what does not fit is cut off and not squeezed in. The
                            padding makes up for the negative top margin of the expense. */}
                        <View style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.pt4]}>
                            <ExpensePreview
                                key={expense.transactionID}
                                expense={expense}
                            />
                        </View>
                    </Animated.View>
                )}
            </View>
        </GestureDetector>
    );
}

export default ExpenseSwipe;
