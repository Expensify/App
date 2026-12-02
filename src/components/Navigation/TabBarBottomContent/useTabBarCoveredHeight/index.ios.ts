import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';

import TabBarDebugBannerHeightContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/TabBarDebugBannerHeightContext';
import {getTabBarTop} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions';

import {useContext} from 'react';

// Computed outside the hook, as React Compiler does not cache a sum the hook returns inline.
function getCoveredHeight(bottomInset: number, isTabBarVertical: boolean, debugBannerHeight: number): number {
    return getTabBarTop(bottomInset, isTabBarVertical) + debugBannerHeight;
}

/**
 * The translucent UITabBar and the home indicator inset under it cover the bottom of a narrow tab root screen. A tab bar
 * laid out as a column sits beside the content, so only the home indicator inset covers it then. The debug mode banner
 * is laid over the content right above either of them.
 */
function useTabBarCoveredHeight(): number {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {bottom: bottomInset} = useSafeAreaInsets();
    const isTabBarVertical = useHasVerticalBar();
    const debugBannerHeight = useContext(TabBarDebugBannerHeightContext);

    if (!shouldUseNarrowLayout) {
        return 0;
    }
    return getCoveredHeight(bottomInset, isTabBarVertical, debugBannerHeight);
}

export default useTabBarCoveredHeight;
