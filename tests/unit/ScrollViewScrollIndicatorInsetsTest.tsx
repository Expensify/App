import {render, screen} from '@testing-library/react-native';

import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import ScrollView from '@components/ScrollView';

import React from 'react';

const SCROLL_VIEW_TEST_ID = 'scroll-view';

// The side inset of a foldable iPhone's vertical bar on the right edge. A regular iPhone in landscape has a side inset too.
const RIGHT_INSET = 84;

let mockHasVerticalBar = false;

jest.mock('@hooks/useHasVerticalBar', () => () => mockHasVerticalBar);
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
    beforeEach(() => {
        mockHasVerticalBar = false;
    });

    it('leaves the indicators of a screen scroll view at its own edge, where UIKit puts them', () => {
        // Given a window with a side safe area but no vertical bar, like a regular iPhone in landscape

        // When the scroll view renders
        renderScreenScrollView(<ScrollView testID={SCROLL_VIEW_TEST_ID} />);

        // Then it gets no indicator insets, so its indicators stay at the screen edge as they do in any iOS app
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toBeUndefined();
    });

    it('keeps the indicators out of the vertical bar the scroll view reaches into', () => {
        // Given a window with a vertical bar, and a screen scroll view with a margin of 20 beside the bar's safe area
        // of 84, so it reaches 64 into the bar
        mockHasVerticalBar = true;

        // When the scroll view renders without asking for anything, like the one inside a form
        renderScreenScrollView(
            <ScrollView
                testID={SCROLL_VIEW_TEST_ID}
                style={{marginHorizontal: 20}}
            />,
        );

        // Then its indicators are inset by those 64, so they end at the safe area rather than over what the bar
        // holds, like the back button of an onboarding step
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toEqual({left: 0, right: RIGHT_INSET - 20});
    });

    it('leaves the indicators of a screen scroll view that reaches the screen edge there', () => {
        // Given a window with a vertical bar
        mockHasVerticalBar = true;

        // When a screen scroll view with no side margin of its own renders, like the one in the test tools modal or on
        // the Rules page, so it reaches the screen edge past what the bar holds
        renderScreenScrollView(
            <ScrollView
                testID={SCROLL_VIEW_TEST_ID}
                style={{paddingHorizontal: 20}}
            />,
        );

        // Then it gets no indicator insets, so its indicators stay at the screen edge, clear of the bar's buttons and
        // of the content in the middle of the screen
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toBeUndefined();
    });

    it('adds the insets to the ones the caller gives', () => {
        // Given a window with a vertical bar
        mockHasVerticalBar = true;

        // When a screen scroll view with a margin of 20 renders with its own indicator insets
        renderScreenScrollView(
            <ScrollView
                testID={SCROLL_VIEW_TEST_ID}
                style={{marginHorizontal: 20}}
                scrollIndicatorInsets={{top: 8, right: 4}}
            />,
        );

        // Then the caller's insets are kept and the part of the safe area the scroll view reaches into is added on its side
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toEqual({top: 8, left: 0, right: RIGHT_INSET - 20 + 4});
    });

    it('leaves the indicators of a scroll view in a box alone', () => {
        // Given a window with a vertical bar
        mockHasVerticalBar = true;

        // When a scroll view renders in a box within the screen, like a modal, where it doesn't reach into the bar
        render(
            <HorizontalSafeAreaContext.Provider value={HORIZONTAL_SAFE_AREA_PLACEMENT.BOX}>
                <ScrollView testID={SCROLL_VIEW_TEST_ID} />
            </HorizontalSafeAreaContext.Provider>,
        );

        // Then it gets no indicator insets, because its edge is already clear of the bar
        expect(screen.getByTestId(SCROLL_VIEW_TEST_ID).props.scrollIndicatorInsets).toBeUndefined();
    });
});
