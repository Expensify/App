import {render} from '@testing-library/react-native';

import SwipeableView from '@components/SwipeableView';

import type {GestureResponderEvent, PanResponderGestureState} from 'react-native';

import React from 'react';
import {PanResponder, View} from 'react-native';

import createMock from '../utils/createMock';

describe('SwipeableView', () => {
    it('answers a swipe down before the finger is lifted', () => {
        const onSwipeDown = jest.fn();
        const createPanResponder = jest.spyOn(PanResponder, 'create');
        render(
            <SwipeableView onSwipeDown={onSwipeDown}>
                <View />
            </SwipeableView>,
        );

        createPanResponder.mock.lastCall?.[0].onPanResponderGrant?.(createMock<GestureResponderEvent>({}), createMock<PanResponderGestureState>({}));

        expect(onSwipeDown).toHaveBeenCalledTimes(1);
    });
});
