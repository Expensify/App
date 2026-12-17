import type {GestureHandlerProps, SwipeDirection} from '@components/Modal/ReanimatedModal/types';

import CONST from '@src/CONST';

import type {PropsWithChildren} from 'react';
import type {PanGestureActiveEvent} from 'react-native-gesture-handler';

import React from 'react';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import {useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

const {RIGHT: SWIPE_DIRECTION_RIGHT, LEFT: SWIPE_DIRECTION_LEFT, UP: SWIPE_DIRECTION_UP, DOWN: SWIPE_DIRECTION_DOWN} = CONST.SWIPE_DIRECTION;

function hasSwipeEnded(
    e: PanGestureActiveEvent,
    initialPosition: {x: number; y: number},
    swipeThreshold: number,
    swipeDirection?: SwipeDirection | SwipeDirection[],
    onSwipeComplete?: () => void,
) {
    'worklet';

    if (!swipeDirection || !swipeDirection?.length || !onSwipeComplete) {
        return;
    }
    const directions = Array.isArray(swipeDirection) ? swipeDirection : [swipeDirection];

    for (const direction of directions) {
        switch (direction) {
            case SWIPE_DIRECTION_RIGHT:
                if (e.translationX - initialPosition.x > swipeThreshold) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            case SWIPE_DIRECTION_LEFT:
                if (initialPosition.x - e.translationX > swipeThreshold) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            case SWIPE_DIRECTION_UP:
                if (initialPosition.y - e.translationY > swipeThreshold) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            case SWIPE_DIRECTION_DOWN:
                if (e.translationY - initialPosition.y > swipeThreshold) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            default:
                throw new Error('Unknown swipe direction');
        }
    }
}

function GestureHandler({swipeDirection, onSwipeComplete, swipeThreshold = 100, children}: PropsWithChildren<GestureHandlerProps>) {
    const initialTranslationX = useSharedValue(0);
    const initialTranslationY = useSharedValue(0);
    const panGesture = usePanGesture({
        onActivate: (e) => {
            initialTranslationX.set(e.translationX);
            initialTranslationY.set(e.translationY);
        },
        onDeactivate: (e) => {
            hasSwipeEnded(e, {x: initialTranslationX.get(), y: initialTranslationY.get()}, swipeThreshold, swipeDirection, onSwipeComplete);
        },
    });

    if (!swipeDirection || !swipeDirection?.length || !onSwipeComplete) {
        return children;
    }

    return <GestureDetector gesture={panGesture}>{children}</GestureDetector>;
}

export default GestureHandler;
