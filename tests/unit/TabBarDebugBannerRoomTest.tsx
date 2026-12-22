import {renderHook} from '@testing-library/react-native';

import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import useTabBarCoveredHeight from '@components/Navigation/TabBarBottomContent/useTabBarCoveredHeight/index.ios';
import useAndroidTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps/index.android';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps/index.ios';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';

import TabBarDebugBannerHeightContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/TabBarDebugBannerHeightContext';

import variables from '@styles/variables';

import type {ReactNode} from 'react';
import type {ViewStyle} from 'react-native';

import React, {isValidElement} from 'react';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: true})));
jest.mock('@hooks/useSafeAreaInsets', () => jest.fn(() => ({top: 0, bottom: 34, left: 0, right: 0})));
jest.mock('@hooks/useSafeAreaPaddings', () => jest.fn(() => ({paddingBottom: 34})));
jest.mock('@hooks/useHasVerticalBar', () => jest.fn(() => false));
jest.mock('@hooks/useBottomSafeSafeAreaPaddingStyle', () => jest.fn(() => undefined));

// The bottom inset given by the useSafeAreaInsets mock above.
const BOTTOM_INSET = 34;
const BAR_COVERED_HEIGHT = variables.iosNativeTabBarFloatingButtonsBottom + BOTTOM_INSET;
const DEBUG_BANNER_HEIGHT = 64;

function wrapWithDebugBanner(height: number) {
    return ({children}: {children: ReactNode}) => <TabBarDebugBannerHeightContext.Provider value={height}>{children}</TabBarDebugBannerHeightContext.Provider>;
}

describe('room for the iOS debug mode banner', () => {
    beforeEach(() => {
        jest.mocked(useBottomSafeSafeAreaPaddingStyle).mockClear();
    });

    it('counts the banner laid over a tab root screen as covered, so the offline indicator sits above it', () => {
        // Given the debug mode banner laid over the screen above the tab bar
        // When a tab root screen asks how much of its bottom is covered
        const {result} = renderHook(() => useTabBarCoveredHeight(), {wrapper: wrapWithDebugBanner(DEBUG_BANNER_HEIGHT)});

        // Then the banner is covered along with the bar, as it no longer takes a row of the layout under the screen
        expect(result.current).toBe(BAR_COVERED_HEIGHT + DEBUG_BANNER_HEIGHT);
    });

    it('ends a tab root list with room for the banner, which UIKit leaves out of the inset it adds for the bar', () => {
        // Given the debug mode banner laid over the screen above the tab bar
        // When a tab root list that lets UIKit inset its end asks for its props
        renderHook(() => useTabRootScrollProps(), {wrapper: wrapWithDebugBanner(DEBUG_BANNER_HEIGHT)});

        // Then the list pads only the banner, since UIKit already insets it past the bar
        expect(jest.mocked(useBottomSafeSafeAreaPaddingStyle)).toHaveBeenLastCalledWith(expect.objectContaining({additionalPaddingBottom: DEBUG_BANNER_HEIGHT}));
    });

    it('stops the scroll indicator of a tab root list above the banner', () => {
        // Given the debug mode banner laid over the screen above the tab bar
        // When a tab root list asks for its props
        const {result} = renderHook(() => useTabRootScrollProps(), {wrapper: wrapWithDebugBanner(DEBUG_BANNER_HEIGHT)});

        // Then the indicator is inset by the banner on top of UIKit's inset for the bar, so it does not run behind the banner
        expect(result.current.scrollIndicatorInsets).toEqual({bottom: DEBUG_BANNER_HEIGHT});
    });

    it('pads content that fills the list past both the bar and the banner', () => {
        // Given the debug mode banner laid over the screen above the tab bar
        // When content that fills the visible area of a tab root list asks for its props
        renderHook(() => useTabRootScrollProps(undefined, {fillsVisibleArea: true}), {wrapper: wrapWithDebugBanner(DEBUG_BANNER_HEIGHT)});

        // Then it pads past everything covering the screen, as UIKit's inset is turned off for it
        expect(jest.mocked(useBottomSafeSafeAreaPaddingStyle)).toHaveBeenLastCalledWith(expect.objectContaining({additionalPaddingBottom: BAR_COVERED_HEIGHT + DEBUG_BANNER_HEIGHT}));
    });

    it('adds no room while there is no banner', () => {
        // Given debug mode off, so the banner reports no height
        // When a tab root list asks for its props
        renderHook(() => useTabRootScrollProps(), {wrapper: wrapWithDebugBanner(0)});

        // Then the list relies on UIKit's inset alone, as before the banner was laid over the screen
        expect(jest.mocked(useBottomSafeSafeAreaPaddingStyle)).toHaveBeenLastCalledWith(expect.objectContaining({additionalPaddingBottom: 0}));
    });
});

describe('room for the Android debug mode banner', () => {
    function getSpacerHeight(debugBannerHeight: number) {
        const {result} = renderHook(() => useAndroidTabRootScreenWrapperProps(NAVIGATION_TABS.HOME), {wrapper: wrapWithDebugBanner(debugBannerHeight)});
        const bottomContent = result.current.bottomContent;
        if (!isValidElement<{style: ViewStyle}>(bottomContent)) {
            throw new Error('Expected the wrapper props to render a spacer under the content');
        }
        return bottomContent.props.style.height;
    }

    it('reserves the banner laid over a tab root screen along with the row of the bar', () => {
        // Given the debug mode banner laid over the screen above Material's bar
        // When a tab root screen asks for the room it keeps under its content
        // Then the room covers the banner too, so the banner hides none of the content and the tab host keeps its size
        expect(getSpacerHeight(DEBUG_BANNER_HEIGHT)).toBe(variables.androidNativeTabBarHeight + DEBUG_BANNER_HEIGHT);
    });

    it('reserves only the row of the bar while there is no banner', () => {
        // Given debug mode off, so the banner reports no height
        // When a tab root screen asks for the room it keeps under its content
        // Then it keeps only the row of the bar
        expect(getSpacerHeight(0)).toBe(variables.androidNativeTabBarHeight);
    });
});
