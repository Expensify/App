import {render, screen} from '@testing-library/react-native';

import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import ScrollView from '@components/ScrollView';

import React from 'react';

const SCROLL_VIEW_TEST_ID = 'scroll-view';

// The side inset of a foldable iPhone's vertical bar on the right edge.
const RIGHT_INSET = 84;

jest.mock('@hooks/useSafeAreaInsets', () => () => ({top: 0, right: RIGHT_INSET, bottom: 0, left: 0}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));
jest.mock(
    '@hooks/useBottomSafeSafeAreaPaddingStyle',
    () =>
        ({style}: {style: unknown}) =>
            style,
);

function renderScreenScrollView(scrollView: React.ReactElement) {
    return render(<HorizontalSafeAreaContext.Provider value={HORIZONTAL_SAFE_AREA_PLACEMENT.SCREEN}>{scrollView}</HorizontalSafeAreaContext.Provider>);
}

describe('ScrollView scroll indicator insets', () => {
    it('leaves the indicators of a screen scroll view at its own edge, where UIKit puts them', () => {
        // Given a screen with nothing in the safe area its scroll view reaches into

        // When the scroll view renders
        renderScreenScrollView(<ScrollView testID={SCROLL_VIEW_TEST_ID} />);

        // Then it gets no indicator insets, so its indicators stay at the screen edge as they do in any iOS app
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toBeUndefined();
    });

    it('keeps the indicators out of the safe area the scroll view reaches into when the screen asks for it', () => {
        // Given a screen scroll view with a margin of 20 beside a safe area of 84, so it reaches 64 into the safe area

        // When its screen asks for the indicators to stay in the safe area
        renderScreenScrollView(
            <ScrollView
                testID={SCROLL_VIEW_TEST_ID}
                style={{marginHorizontal: 20}}
                shouldKeepScrollIndicatorsInSafeArea
            />,
        );

        // Then its indicators are inset by those 64, so they end at the safe area rather than over what is there, like
        // the back button in the vertical bar
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toEqual({left: 0, right: RIGHT_INSET - 20});
    });

    it('adds the insets to the ones the caller gives', () => {
        // Given a screen scroll view with its own indicator insets

        // When its screen asks for the indicators to stay in the safe area
        renderScreenScrollView(
            <ScrollView
                testID={SCROLL_VIEW_TEST_ID}
                scrollIndicatorInsets={{top: 8, right: 4}}
                shouldKeepScrollIndicatorsInSafeArea
            />,
        );

        // Then the caller's insets are kept and the safe area is added on its side
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toEqual({top: 8, left: 0, right: RIGHT_INSET + 4});
    });
});
