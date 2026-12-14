// Lets a horizontal swipe over the content below a tab row open the next or previous tab.
// Only the current content slides with the finger. The next tab opens on release through the same handler as a tab press,
// so there is no pager whose animation could overlap a navigation.
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import CONST from '@src/CONST';

import React, {useEffect, useRef, useState} from 'react';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import Animated, {useAnimatedStyle, useSharedValue, withSpring, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {TabSwipeAreaProps, TabSwipeDirection} from './types';

function TabSwipeArea({children, isEnabled, contentKey, hasAdjacentTab, onSwipe}: TabSwipeAreaProps) {
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const translateX = useSharedValue(0);
    const hasPreviousTab = useSharedValue(false);
    const hasNextTab = useSharedValue(false);

    // The state takes a render to reach the gesture, so a second swipe that starts right after the first is stopped by the shared value.
    const isSwitchingOnUI = useSharedValue(false);

    // Rows must not take a tap while the content slides out and the next tab slides in.
    const [isSwitching, setIsSwitching] = useState(false);

    const isMounted = useRef(true);
    const pendingDirection = useRef<TabSwipeDirection | null>(null);
    const slideInTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const readAdjacentTabs = () => {
        hasPreviousTab.set(hasAdjacentTab(-1));
        hasNextTab.set(hasAdjacentTab(1));
    };

    const finishSwitch = () => {
        isSwitchingOnUI.set(false);
        setIsSwitching(false);
    };

    const clearSlideInTimeout = () => {
        if (!slideInTimeout.current) {
            return;
        }
        clearTimeout(slideInTimeout.current);
        slideInTimeout.current = null;
    };

    const slideToRest = () => {
        translateX.set(
            withTiming(0, {duration: CONST.TAB_SWIPE.SLIDE_DURATION}, () => {
                scheduleOnRN(finishSwitch);
            }),
        );
    };

    const slideIn = () => {
        const direction = pendingDirection.current;
        if (!direction) {
            return;
        }
        pendingDirection.current = null;
        clearSlideInTimeout();
        translateX.set(direction * windowWidth * CONST.TAB_SWIPE.ENTER_OFFSET_RATIO);
        slideToRest();
    };

    const openAdjacentTab = (direction: TabSwipeDirection) => {
        if (!isMounted.current) {
            return;
        }

        // The gesture decides on the UI thread from values that can be one tab behind, so the tab is checked again here.
        if (!hasAdjacentTab(direction)) {
            slideToRest();
            return;
        }

        // A page can keep the previous content until the next tab's is ready, so the slide-in waits for it to change.
        pendingDirection.current = direction;
        clearSlideInTimeout();
        slideInTimeout.current = setTimeout(slideIn, CONST.TAB_SWIPE.MAX_CONTENT_WAIT);
        onSwipe(direction);
    };

    useEffect(() => {
        slideIn();
        // Only a change of the shown content starts the slide-in.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [contentKey]);

    // The tabs can change without a touch, so the gesture gets them after every render and not only when a swipe begins.
    useEffect(readAdjacentTabs);

    useEffect(() => {
        isMounted.current = true;
        return () => {
            isMounted.current = false;
            clearSlideInTimeout();
        };
        // The timeout lives in a ref, so the cleanup only has to run on unmount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const edgeZoneWidth = windowWidth * CONST.TAB_SWIPE.EDGE_ZONE_RATIO;

    const swipeGesture = usePanGesture({
        enabled: isEnabled,
        // A scroll that drifts sideways has to stay a scroll, so the swipe gives up on a small vertical move.
        activeOffsetX: [-CONST.TAB_SWIPE.ACTIVATION_DISTANCE, CONST.TAB_SWIPE.ACTIVATION_DISTANCE],
        failOffsetY: [-CONST.TAB_SWIPE.VERTICAL_TOLERANCE, CONST.TAB_SWIPE.VERTICAL_TOLERANCE],
        // The swipe only starts in the middle of the screen. The left edge belongs to the iOS back swipe,
        // and both edges stay free for a swipe on a single row.
        hitSlop: {left: -edgeZoneWidth, right: -edgeZoneWidth},
        onBegin: () => {
            scheduleOnRN(readAdjacentTabs);
        },
        onUpdate: (event) => {
            if (isSwitchingOnUI.get()) {
                return;
            }
            const hasTab = event.translationX < 0 ? hasNextTab.get() : hasPreviousTab.get();
            translateX.set(hasTab ? event.translationX : event.translationX * CONST.TAB_SWIPE.EDGE_RESISTANCE);
        },
        onDeactivate: (event) => {
            if (isSwitchingOnUI.get()) {
                return;
            }
            const direction = event.translationX < 0 ? 1 : -1;
            const hasTab = direction === 1 ? hasNextTab.get() : hasPreviousTab.get();
            const isFarEnough = Math.abs(event.translationX) >= windowWidth * CONST.TAB_SWIPE.MIN_DISTANCE_RATIO;
            const isFastEnough = Math.abs(event.velocityX) >= CONST.TAB_SWIPE.MIN_VELOCITY;
            if (event.canceled || !hasTab || (!isFarEnough && !isFastEnough)) {
                translateX.set(withSpring(0, {overshootClamping: true}));
                return;
            }
            isSwitchingOnUI.set(true);
            scheduleOnRN(setIsSwitching, true);
            translateX.set(
                withTiming(-direction * windowWidth, {duration: CONST.TAB_SWIPE.SLIDE_DURATION}, () => {
                    scheduleOnRN(openAdjacentTab, direction);
                }),
            );
        },
    });

    const slideStyle = useAnimatedStyle(() => ({transform: [{translateX: translateX.get()}]}));

    return (
        <GestureDetector gesture={swipeGesture}>
            <Animated.View
                style={[styles.flex1, slideStyle]}
                pointerEvents={isSwitching ? 'none' : 'auto'}
                collapsable={false}
            >
                {children}
            </Animated.View>
        </GestureDetector>
    );
}

export default TabSwipeArea;
