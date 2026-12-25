import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import TabNavigatorBar from '@libs/Navigation/AppNavigator/Navigators/TabNavigatorBar';
import isTabRouteAtRoot from '@libs/Navigation/helpers/isTabRouteAtRoot';

import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {NativeBottomTabNavigatorProps} from '@react-navigation/bottom-tabs/unstable';

import React, {useState} from 'react';
import {View} from 'react-native';

import FlatNavTabPressListeners from './FlatNavTabPressListeners';
import NativeTabBarOverlay from './NativeTabBarOverlay';
import SetTabBarDebugBannerHeightContext from './SetTabBarDebugBannerHeightContext';
import TabBarDebugBannerHeightContext from './TabBarDebugBannerHeightContext';
import TabPressListeners from './TabPressListeners';

type NativeTabLayoutProps = Parameters<NonNullable<NativeBottomTabNavigatorProps['layout']>>[0];

function NativeTabLayout({children, state, descriptors}: NativeTabLayoutProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const styles = useThemeStyles();
    // On Android the native tab host shows no content for a tab added after the host selected its first tab, and
    // crashes when the selected tab is removed in place. Remounting the host when the set of tabs without a bar item
    // changes gives it only the tabs it should show.
    const tabsWithoutBarItemKey = state.routes
        .filter((route) => descriptors[route.key]?.options.tabBarItemHidden)
        .map((route) => route.name)
        .join();
    // The More placeholder is registered only with the flat nav bar, so the layout does not read the beta itself.
    const isFlatNavTabBarShown = state.routes.some((route) => route.name === SCREENS.NATIVE_TAB_ITEM.MORE);
    const [debugBannerHeight, setDebugBannerHeight] = useState(0);
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    // The banner keeps its last height while a screen is pushed over the tab root, so the root's list keeps its room and
    // does not move when it comes back into view. A tab root that hides the bar, like one behind a blocking view, shows
    // no banner, so it gets no room for one, and neither does any screen once debug mode is turned off on a pushed screen,
    // where the banner can't report it.
    const activeRoute = state.routes.at(state.index);
    const isTabBarHiddenAtTabRoot = !!activeRoute && isTabRouteAtRoot(activeRoute) && descriptors[activeRoute.key]?.options.tabBarStyle?.display === 'none';

    // The tabs stay at the same place in the tree in both layouts, so crossing the breakpoint does not remount them.
    return (
        <TabBarDebugBannerHeightContext.Provider value={isDebugModeEnabled && !isTabBarHiddenAtTabRoot ? debugBannerHeight : 0}>
            <SetTabBarDebugBannerHeightContext.Provider value={setDebugBannerHeight}>
                <View style={[styles.flex1, !shouldUseNarrowLayout && styles.flexRow]}>
                    {!shouldUseNarrowLayout && <TabNavigatorBar state={state} />}
                    <View
                        key={tabsWithoutBarItemKey}
                        style={styles.flex1}
                    >
                        {children}
                    </View>
                    <TabPressListeners
                        state={state}
                        descriptors={descriptors}
                    />
                    {isFlatNavTabBarShown && (
                        <FlatNavTabPressListeners
                            state={state}
                            descriptors={descriptors}
                        />
                    )}
                    {shouldUseNarrowLayout && (
                        <NativeTabBarOverlay
                            state={state}
                            descriptors={descriptors}
                        />
                    )}
                </View>
            </SetTabBarDebugBannerHeightContext.Provider>
        </TabBarDebugBannerHeightContext.Provider>
    );
}

export default NativeTabLayout;
export type {NativeTabLayoutProps};
