import {act, render} from '@testing-library/react-native';

import SwipeableCardStack from '@components/SwipeableCardStack';

import React from 'react';
import {View} from 'react-native';
import {createGestureController} from 'react-native-gesture-handler/jest-utils';

// Farther than the swipe threshold, which is a share of the stack's width
const DRAG_DISTANCE = 400;

function renderStack() {
    const onSwipeRight = jest.fn(() => Promise.resolve(true));
    const onSwipeLeft = jest.fn();
    render(
        <SwipeableCardStack
            topCard={{id: 'top', content: <View testID="topCard" />}}
            nextCard={{id: 'next', content: <View testID="nextCard" />}}
            topCardIndex={0}
            cardsBehindCount={1}
            canSwipeRight
            onSwipeRight={onSwipeRight}
            onSwipeLeft={onSwipeLeft}
            onTopCardLeave={() => {}}
        />,
    );
    return {onSwipeRight, onSwipeLeft};
}

describe('SwipeableCardStack', () => {
    it.each([
        {name: 'saves a card dragged right past the threshold', translationX: DRAG_DISTANCE, isCanceled: false, expectedSwipeRightCalls: 1, expectedSwipeLeftCalls: 0},
        {name: 'ignores a card dragged left past the threshold', translationX: -DRAG_DISTANCE, isCanceled: false, expectedSwipeRightCalls: 0, expectedSwipeLeftCalls: 1},
        {name: "doesn't save a card when its drag right is canceled", translationX: DRAG_DISTANCE, isCanceled: true, expectedSwipeRightCalls: 0, expectedSwipeLeftCalls: 0},
        {name: "doesn't ignore a card when its drag left is canceled", translationX: -DRAG_DISTANCE, isCanceled: true, expectedSwipeRightCalls: 0, expectedSwipeLeftCalls: 0},
    ])('$name', async ({translationX, isCanceled, expectedSwipeRightCalls, expectedSwipeLeftCalls}) => {
        // Given a stack with a card on top
        const {onSwipeRight, onSwipeLeft} = renderStack();
        const pan = createGestureController('swipeableCardStack');

        // When the top card is dragged past the threshold, and the drag is either let go or canceled by the system, for example
        // when the app goes to the background
        await act(async () => {
            pan.begin();
            pan.activate({translationX});
            if (isCanceled) {
                pan.cancel({translationX});
            } else {
                pan.end({translationX});
            }
        });

        // Then only a drag the user let go of saves or ignores the card. A canceled one springs back, so no expense changes
        // without the user's say.
        expect(onSwipeRight).toHaveBeenCalledTimes(expectedSwipeRightCalls);
        expect(onSwipeLeft).toHaveBeenCalledTimes(expectedSwipeLeftCalls);
    });
});
