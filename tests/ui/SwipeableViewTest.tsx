import {render} from '@testing-library/react-native';

import SwipeableView from '@components/SwipeableView';

import type {GestureResponderEvent, PanResponderGestureState} from 'react-native';

import React from 'react';
import {PanResponder, View} from 'react-native';

import createMock from '../utils/createMock';

describe('SwipeableView', () => {
    it('answers a swipe down before the finger is lifted', () => {
        // Given a view that closes the keyboard when swiped down
        const onSwipeDown = jest.fn();
        const createPanResponder = jest.spyOn(PanResponder, 'create');
        render(
            <SwipeableView onSwipeDown={onSwipeDown}>
                <View />
            </SwipeableView>,
        );

        // When the view takes over the touch, which happens once the finger has moved far enough down
        createPanResponder.mock.lastCall?.[0].onPanResponderGrant?.(createMock<GestureResponderEvent>({}), createMock<PanResponderGestureState>({}));

        // Then the swipe is answered right away, because waiting for the release made the keyboard feel slow
        expect(onSwipeDown).toHaveBeenCalledTimes(1);
    });
});
