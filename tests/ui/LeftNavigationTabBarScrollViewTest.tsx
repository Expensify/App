import {fireEvent, render, screen} from '@testing-library/react-native';

import EdgeFade from '@components/EdgeFade';
import LeftNavigationTabBarScrollView from '@components/Navigation/NavigationTabBar/LeftNavigationTabBarScrollView';
import Text from '@components/Text';

import React from 'react';

describe('LeftNavigationTabBarScrollView', () => {
    it('shows fades only where tabs remain hidden, and clears them when a resize removes overflow', () => {
        // Given navigation content that exceeds the visible area
        render(
            <LeftNavigationTabBarScrollView>
                <Text>Account</Text>
            </LeftNavigationTabBarScrollView>,
        );
        const scrollView = screen.getByTestId('LeftNavigationTabBarScrollView');
        fireEvent(scrollView, 'layout', {nativeEvent: {layout: {height: 200, width: 72, x: 0, y: 0}}});
        fireEvent(scrollView, 'contentSizeChange', 72, 432);
        expect(screen.UNSAFE_getAllByType(EdgeFade).map((fade) => String(fade.props.side))).toEqual(['bottom']);

        // When the user scrolls to the middle
        fireEvent.scroll(scrollView, {nativeEvent: {contentOffset: {y: 100, x: 0}, contentSize: {height: 432, width: 72}, layoutMeasurement: {height: 200, width: 72}}});

        // Then both edges hint at hidden tabs
        expect(screen.UNSAFE_getAllByType(EdgeFade).map((fade) => String(fade.props.side))).toEqual(['top', 'bottom']);

        // When the user scrolls to Account at the bottom
        fireEvent.scroll(scrollView, {nativeEvent: {contentOffset: {y: 232, x: 0}, contentSize: {height: 432, width: 72}, layoutMeasurement: {height: 200, width: 72}}});

        // Then the bottom fade disappears so the final tab is unobscured
        expect(screen.UNSAFE_getAllByType(EdgeFade).map((fade) => String(fade.props.side))).toEqual(['top']);

        // When a taller window can fit every tab
        fireEvent(scrollView, 'layout', {nativeEvent: {layout: {height: 600, width: 72, x: 0, y: 0}}});

        // Then neither edge suggests scrolling is necessary
        expect(screen.UNSAFE_queryAllByType(EdgeFade)).toHaveLength(0);
    });
});
