import useTabBarCoveredHeight from '@components/Navigation/TabBarBottomContent/useTabBarCoveredHeight';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import TabBarDebugBannerHeightContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/TabBarDebugBannerHeightContext';

import type {StyleProp, ViewStyle} from 'react-native';

import {useContext} from 'react';

import type TabRootScrollProps from './types';
import type {TabRootScrollOptions} from './types';

/**
 * UIKit insets the end of a list past the translucent UITabBar that the content runs under, but not past the offline
 * indicator laid over the content above the bar, so the list ends with room for it. UIKit's inset leaves the layout of
 * the content alone, so content that fills the list and is laid out in it, like a centered empty state, would sit
 * partly under the bar; it pads past the bar itself instead. The debug mode banner laid over the content above the bar
 * is not part of UIKit's inset either, so the list ends with room for it too, and its scroll indicator stops above it.
 */
function useTabRootScrollProps(
    style?: StyleProp<ViewStyle>,
    {hasBottomSafeAreaPadding = false, hasOfflineIndicatorPadding = false, fillsVisibleArea = false}: TabRootScrollOptions = {},
): TabRootScrollProps {
    const tabBarCoveredHeight = useTabBarCoveredHeight();
    const debugBannerHeight = useContext(TabBarDebugBannerHeightContext);
    const {paddingBottom: safeAreaPaddingBottom} = useSafeAreaPaddings(true);
    const isCoveredByTabBar = tabBarCoveredHeight > 0;
    const coveredHeightPadding = hasBottomSafeAreaPadding ? tabBarCoveredHeight - safeAreaPaddingBottom : tabBarCoveredHeight;
    let additionalPaddingBottom = 0;
    if (isCoveredByTabBar) {
        additionalPaddingBottom = fillsVisibleArea ? coveredHeightPadding : debugBannerHeight;
    }

    const contentContainerStyle = useBottomSafeSafeAreaPaddingStyle({
        style,
        addOfflineIndicatorBottomSafeAreaPadding: isCoveredByTabBar && !hasOfflineIndicatorPadding,
        additionalPaddingBottom,
    });

    return {
        contentContainerStyle,
        contentInsetAdjustmentBehavior: fillsVisibleArea ? 'never' : 'automatic',
        scrollIndicatorInsets: isCoveredByTabBar && debugBannerHeight > 0 ? {bottom: debugBannerHeight} : undefined,
    };
}

export default useTabRootScrollProps;
