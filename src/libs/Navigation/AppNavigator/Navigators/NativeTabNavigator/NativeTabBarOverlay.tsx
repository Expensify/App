import FloatingCameraButton from '@components/FloatingCameraButton';
import FloatingGPSButton from '@components/FloatingGPSButton';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import ROUTE_TO_NAVIGATION_TAB from '@components/Navigation/NavigationTabBar/ROUTE_TO_NAVIGATION_TAB';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';

import isTabRouteAtRoot from '@libs/Navigation/helpers/isTabRouteAtRoot';
import cancelTabNavigationSpans, {NAVIGATION_TAB_TO_SPANS} from '@libs/telemetry/cancelTabNavigationSpans';

import NavigationTabBarFloatingActionButton from '@pages/inbox/sidebar/NavigationTabBarFloatingActionButton';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import React, {useContext, useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {FadeIn, FadeOut} from 'react-native-reanimated';

import type {NativeTabLayoutProps} from './NativeTabLayout';

import doesTabBarJoinStackTransitions from './doesTabBarJoinStackTransitions';
import isTabHostFullWidth from './isTabHostFullWidth';
import NativeTabBarDebugBanner from './NativeTabBarDebugBanner';
import NativeTabBarShadow from './NativeTabBarShadow';
import TabBarDebugBannerHeightContext from './TabBarDebugBannerHeightContext';
import {getFloatingButtonsBottom, getTabBarTop} from './useNativeTabBarOptions';
import VerticalBarActionItems from './VerticalBarActionItems';

/** What a narrow layout draws over the tabs along with the native bar, kept apart so wide layouts skip its hooks. */
function NativeTabBarOverlay({state, descriptors}: Pick<NativeTabLayoutProps, 'state' | 'descriptors'>) {
    const styles = useThemeStyles();
    const {bottom: bottomInset, left: leftInset, right: rightInset} = useSafeAreaInsets();
    const isTabBarVertical = useHasVerticalBar();
    // A full-width tab host doesn't keep the buttons out of the horizontal safe area, so they do it themselves.
    const floatingButtonsLeft = isTabHostFullWidth ? leftInset : 0;
    const floatingButtonsRight = isTabHostFullWidth ? rightInset : 0;
    const debugBannerHeight = useContext(TabBarDebugBannerHeightContext);
    const activeRoute = state.routes[state.index];
    const selectedTab = ROUTE_TO_NAVIGATION_TAB[activeRoute?.name ?? SCREENS.HOME] ?? NAVIGATION_TABS.HOME;

    // Cancel any in-flight tab-navigation span that doesn't match the new focused tab. The new tab's span is started at
    // the tap, before navigation, so it is kept. On wide layouts the JS side bar does this.
    useEffect(() => {
        cancelTabNavigationSpans(NAVIGATION_TAB_TO_SPANS[selectedTab]);
    }, [selectedTab]);

    // The buttons sit on the debug banner while it is there. A banner under a bar laid out as a column sits on the home
    // indicator inset, which can be lower than the buttons sit without it, so they never go lower.
    const floatingButtonsBottom =
        debugBannerHeight > 0 ? Math.max(getTabBarTop(bottomInset, isTabBarVertical) + debugBannerHeight, getFloatingButtonsBottom(bottomInset)) : getFloatingButtonsBottom(bottomInset);

    const shouldShowNativeTabBar = !!activeRoute && descriptors[activeRoute.key]?.options.tabBarStyle?.display !== 'none';
    // A bar that joins the stack transitions comes back under the screen leaving in a swipe back, while the buttons and
    // the debug banner laid over the screens sit above every screen, so they wait for the navigation state to reach the
    // root. Otherwise they follow the bar. On Android, Material's banner takes a row of the layout that changes with the
    // bar, so the bar never moves on its own.
    const shouldShowFloatingButtons = shouldShowNativeTabBar && (!doesTabBarJoinStackTransitions || isTabRouteAtRoot(activeRoute));

    return (
        <>
            {shouldShowFloatingButtons && <NativeTabBarDebugBanner selectedTab={selectedTab} />}
            {shouldShowFloatingButtons && (
                // The shadow and the buttons belong to the bar, so they fade with it rather than appearing in place.
                // They leave faster than they come in, so they stop covering a bar that is still sliding out.
                <Animated.View
                    entering={FadeIn.duration(CONST.MODAL.ANIMATION_TIMING.FAB_IN)}
                    exiting={FadeOut.duration(CONST.MODAL.ANIMATION_TIMING.FAB_OUT)}
                    style={[StyleSheet.absoluteFill, styles.zIndex10]}
                    pointerEvents="box-none"
                >
                    <NativeTabBarShadow />
                    {/* The GPS button keeps this height beside a vertical tab bar too, so it stays clear of a footer at the bottom of the screen. */}
                    <View
                        style={styles.nativeTabBarFloatingButtons(floatingButtonsBottom, floatingButtonsLeft, floatingButtonsRight)}
                        pointerEvents="box-none"
                    >
                        <FloatingGPSButton />
                        {/* UIKit draws the create and scan buttons in the vertical bar, where they cover none of the content. */}
                        {isTabBarVertical ? (
                            <VerticalBarActionItems />
                        ) : (
                            <>
                                <View style={[styles.navigationTabBarFABItem, styles.ph0, styles.floatingActionButtonPosition]}>
                                    <NavigationTabBarFloatingActionButton />
                                </View>
                                <FloatingCameraButton />
                            </>
                        )}
                    </View>
                </Animated.View>
            )}
        </>
    );
}

export default NativeTabBarOverlay;
