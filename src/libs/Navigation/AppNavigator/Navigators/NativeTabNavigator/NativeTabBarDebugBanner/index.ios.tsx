import DebugTabView from '@components/Navigation/DebugTabView';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useOnyx from '@hooks/useOnyx';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';

import SetTabBarDebugBannerHeightContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/SetTabBarDebugBannerHeightContext';
import {getTabBarTop} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {LayoutChangeEvent} from 'react-native';

import React, {useContext} from 'react';
import Animated, {FadeIn, FadeOut} from 'react-native-reanimated';

import type NativeTabBarDebugBannerProps from './types';

/**
 * UITabBar travels with the push and pop of a stack inside a tab, so the debug mode banner is laid over the tab screens
 * rather than taking a row of the layout: a row that disappears with a push would resize the tab host while the bar
 * moves and put the bar somewhere else when it comes back. The banner sits right above the bar and fades with the
 * floating buttons, and its height is reported so the tab root screens leave room for it. It reports a height of zero
 * while debug mode is off, so nothing keeps room for a banner that is not there.
 */
function NativeTabBarDebugBanner({selectedTab}: NativeTabBarDebugBannerProps) {
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    const styles = useThemeStyles();
    // The tab host spans the whole window, so the banner keeps out of the side insets itself, which on a foldable iPhone
    // hold the tab bar column.
    const {bottom: bottomInset, left: leftInset, right: rightInset} = useSafeAreaInsets();
    const hasVerticalBar = useHasVerticalBar();
    const setDebugBannerHeight = useContext(SetTabBarDebugBannerHeightContext);

    const reportHeight = (event: LayoutChangeEvent) => setDebugBannerHeight(event.nativeEvent.layout.height);

    return (
        <Animated.View
            entering={FadeIn.duration(CONST.MODAL.ANIMATION_TIMING.FAB_IN)}
            exiting={FadeOut.duration(CONST.MODAL.ANIMATION_TIMING.FAB_OUT)}
            style={styles.nativeTabBarDebugBanner(getTabBarTop(bottomInset, hasVerticalBar), leftInset, rightInset)}
            pointerEvents="box-none"
            onLayout={reportHeight}
        >
            {!!isDebugModeEnabled && <DebugTabView selectedTab={selectedTab} />}
        </Animated.View>
    );
}

export default NativeTabBarDebugBanner;
