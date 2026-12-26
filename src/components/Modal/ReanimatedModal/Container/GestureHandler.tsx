import type {GestureHandlerProps, SwipeDirection} from '@components/Modal/ReanimatedModal/types';

import CONST from '@src/CONST';

import type {PropsWithChildren} from 'react';
import type {PanGestureActiveEvent} from 'react-native-gesture-handler';

import React from 'react';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import {useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

const SWIPE_THRESHOLD = 100;

function hasSwipeEnded(e: PanGestureActiveEvent, initialPosition: {x: number; y: number}, swipeDirection?: SwipeDirection | SwipeDirection[], onSwipeComplete?: () => void) {
    'worklet';

    if (!swipeDirection || !swipeDirection?.length || !onSwipeComplete) {
        return;
    }
    const directions = Array.isArray(swipeDirection) ? swipeDirection : [swipeDirection];

    for (const direction of directions) {
        switch (direction) {
            case CONST.SWIPE_DIRECTION.RIGHT:
                if (e.translationX - initialPosition.x > SWIPE_THRESHOLD) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            case CONST.SWIPE_DIRECTION.LEFT:
                if (initialPosition.x - e.translationX > SWIPE_THRESHOLD) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            case CONST.SWIPE_DIRECTION.UP:
                if (initialPosition.y - e.translationY > SWIPE_THRESHOLD) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            case CONST.SWIPE_DIRECTION.DOWN:
                if (e.translationY - initialPosition.y > SWIPE_THRESHOLD) {
                    scheduleOnRN(onSwipeComplete);
                }
                break;
            default:
                throw new Error('Unknown swipe direction');
        }
    }
}

function GestureHandler({swipeDirection, onSwipeComplete, children}: PropsWithChildren<GestureHandlerProps>) {
    const initialTranslationX = useSharedValue(0);
    const initialTranslationY = useSharedValue(0);
    const panGesture = usePanGesture({
        onActivate: (e) => {
            initialTranslationX.set(e.translationX);
            initialTranslationY.set(e.translationY);
        },
        onDeactivate: (e) => {
            hasSwipeEnded(e, {x: initialTranslationX.get(), y: initialTranslationY.get()}, swipeDirection, onSwipeComplete);
        },
    });

    if (!swipeDirection || !swipeDirection?.length || !onSwipeComplete) {
        return children;
    }

    return <GestureDetector gesture={panGesture}>{children}</GestureDetector>;
}

export default GestureHandler;
