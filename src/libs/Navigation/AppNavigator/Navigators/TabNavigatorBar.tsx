import {useFullScreenBlockingViewState} from '@components/FullScreenBlockingViewContextProvider';
import FlatNavigationBar from '@components/Navigation/FlatNavigationBar';
import useNavigationBarWidth from '@components/Navigation/FlatNavigationBar/useNavigationBarWidth';
import useShouldUseFlatNavigationBar from '@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar';
import NavigationTabBar from '@components/Navigation/NavigationTabBar';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import ROUTE_TO_NAVIGATION_TAB from '@components/Navigation/NavigationTabBar/ROUTE_TO_NAVIGATION_TAB';
import {COLLAPSE_SURFACE, layoutTransitionStyle, useSearchSidebarCollapse} from '@components/Navigation/SearchSidebarCollapseStore';
import {SetNavigatorTabBarVisibleContext} from '@components/Navigation/TabBarBottomContent/NavigatorTabBarVisibilityProvider';

import useIsLandscapeKeyboardOpen from '@hooks/useIsLandscapeKeyboardOpen';
import usePermissions from '@hooks/usePermissions';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import isTabRouteAtRoot from '@libs/Navigation/helpers/isTabRouteAtRoot';
import cancelTabNavigationSpans, {NAVIGATION_TAB_TO_SPANS} from '@libs/telemetry/cancelTabNavigationSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
import KeyboardUtils from '@src/utils/keyboard';

import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';

import {findFocusedRoute} from '@react-navigation/native';
import React, {useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore} from 'react';
import {View} from 'react-native';

import TabNavigatorBarMoreMenu from './TabNavigatorBarMoreMenu';

/**
 * Custom tab bar rendered by the BottomTabNavigator. Only receives `state` (not the
 * full BottomTabBarProps) to avoid `descriptors` thrashing memoization.
 * Wrapped in overflow:'visible' so floating buttons (FAB, GPS, Camera) aren't clipped.
 */
function TabNavigatorBar({state}: Pick<BottomTabBarProps, 'state'>) {
    const {shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const {isBlockingViewVisible} = useFullScreenBlockingViewState();
    const {paddingBottom: safeAreaPaddingBottom} = useSafeAreaPaddings(true);
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const shouldUseFlatNavigationBar = useShouldUseFlatNavigationBar();
    const {isBetaEnabled} = usePermissions();
    const isFlatNavEnabled = isBetaEnabled(CONST.BETAS.FLAT_NAV);
    const navigationBarWidth = useNavigationBarWidth();
    const {isPeeking: isNavigationBarPeeking} = useSearchSidebarCollapse(COLLAPSE_SURFACE.NAVIGATION_BAR);
    const activeRoute = state.routes[state.index];
    const selectedTab = ROUTE_TO_NAVIGATION_TAB[activeRoute?.name ?? SCREENS.HOME] ?? NAVIGATION_TABS.HOME;
    const isAtRoot = isTabRouteAtRoot(activeRoute);
    const focusedRouteKey = (activeRoute?.state ? findFocusedRoute(activeRoute.state) : activeRoute)?.key;
    // --- Narrow-only animation logic (hooks must run unconditionally per Rules of Hooks) ---
    // Tab root screens draw their own copy of the tab bar while this one is hidden.
    // Delay showing this navigator's tab bar only when navigating back from a deeper screen
    // (where the tab bar was hidden). Keep it visible during tab switches so it doesn't flash.
    // Guard with shouldUseNarrowLayout so prevShouldHide stays false in wide layout,
    // preventing false shouldApplyDelay triggers on layout transitions (e.g. web resize).
    const shouldHide = shouldUseNarrowLayout && (!isAtRoot || isBlockingViewVisible);
    const prevTabIndex = usePrevious(state.index);
    const prevShouldHide = usePrevious(shouldHide);
    const stateKey = `${state.index}-${isAtRoot}`;
    const [animationDoneKey, setAnimationDoneKey] = useState(stateKey);
    const [narrowBarWidth, setNarrowBarWidth] = useState<number>();

    const tabChanged = prevTabIndex !== state.index;
    const shouldApplyDelay = !tabChanged && prevShouldHide && !shouldHide;

    useEffect(() => {
        const frameId = requestAnimationFrame(() => {
            setAnimationDoneKey(stateKey);
        });
        return () => cancelAnimationFrame(frameId);
    }, [stateKey]);

    // Cancel any in-flight tab-navigation span that doesn't match the new focused tab.
    // The span for the new tab is started by the tab button before navigation, so we keep it via `except`.
    useEffect(() => {
        cancelTabNavigationSpans(NAVIGATION_TAB_TO_SPANS[selectedTab]);
    }, [selectedTab]);

    const isHidden = shouldHide || (shouldApplyDelay && animationDoneKey !== stateKey);

    const setIsNavigatorTabBarVisible = useContext(SetNavigatorTabBarVisibleContext);
    // isHidden depends on this bar's own animation state, so the tab root's copy, which renders in a sibling subtree,
    // can only learn it through context. A layout effect swaps the two bars before paint, so they never show together.
    useLayoutEffect(() => {
        setIsNavigatorTabBarVisible(!isHidden);
    }, [isHidden, setIsNavigatorTabBarVisible]);

    // On browsers that resize the page for the keyboard, the bar docks above it and covers the focused input in
    // landscape. The keyboard check brings the bar back when the keyboard closes while the input keeps focus. A plain
    // height check can't tell the keyboard from the browser toolbar showing. The context isn't updated, so the tab
    // root's copy stays hidden too.
    const isLandscapeInputFocused = useIsLandscapeKeyboardOpen();
    const isKeyboardVisible = useSyncExternalStore(KeyboardUtils.subscribeKeyboardVisibilityChange, KeyboardUtils.isKeyboardVisible);
    const shouldHideNarrowBar = isHidden || (isLandscapeInputFocused && isKeyboardVisible);

    if (shouldUseNarrowLayout) {
        // Negative marginTop overlays the tab bar on content (zero flex space) to prevent layout shifts.
        // box-none lets taps beside the bar, such as next to the shorter landscape bar, reach the content under it.
        return (
            <>
                <View
                    style={[StyleUtils.getTabBarNarrowStyle(safeAreaPaddingBottom, isInLandscapeMode), shouldHideNarrowBar && styles.opacity0]}
                    pointerEvents={shouldHideNarrowBar ? 'none' : 'box-none'}
                >
                    <NavigationTabBar
                        selectedTab={selectedTab}
                        shouldShowFloatingButtons={!shouldHideNarrowBar}
                        onNarrowBarLayout={(event) => setNarrowBarWidth(event.nativeEvent.layout.width)}
                    />
                </View>
                {/* A sibling of the bar rather than its child, so the menu is laid out over the whole tab navigator. */}
                {isFlatNavEnabled && (
                    <TabNavigatorBarMoreMenu
                        focusedRouteKey={focusedRouteKey}
                        isFocusedTabAtRoot={isAtRoot}
                        // The portrait bar spans the window like the card, so only the landscape bar, sized to its items, gives the card its width.
                        tabBarWidth={isInLandscapeMode ? narrowBarWidth : undefined}
                    />
                )}
            </>
        );
    }

    // When the screen is not blocking the view, we need to raise the tab bar above the screen content so the DebugTabView is visible.
    // The container also spans the sidebar next to the bar, so floating content such as the debug view is not clipped.
    // tabNavigatorBarContainer's negative margin gives that width back, leaving only the bar's width as layout space.
    // The width is what holds the central pane off the left edge, so it eases with the bar instead of snapping to the new width.
    // A peeking bar is raised even over a blocking view, since it is drawn over the content.
    return (
        <View
            style={[
                styles.tabNavigatorBarContainer,
                shouldUseFlatNavigationBar && layoutTransitionStyle,
                StyleUtils.getWidthStyle(navigationBarWidth + variables.sideBarWithLHBWidth),
                (!isBlockingViewVisible || isNavigationBarPeeking) && styles.zIndex1,
            ]}
            pointerEvents="box-none"
        >
            {shouldUseFlatNavigationBar ? <FlatNavigationBar selectedTab={selectedTab} /> : <NavigationTabBar selectedTab={selectedTab} />}
        </View>
    );
}

export default TabNavigatorBar;
