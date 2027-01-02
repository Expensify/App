import getIsNarrowLayout from '@libs/getIsNarrowLayout';

import NAVIGATORS from '@src/NAVIGATORS';

import type {RootNavigationState} from './tabNavigatorUtils';

import isTabRouteAtRoot from './isTabRouteAtRoot';
import {getTabNavigatorState, isTopTabNavigatorPushed} from './tabNavigatorUtils';

/**
 * Returns the state key of the top tab navigator while its other tabs are worth preloading.
 *
 * Opening a report from another tab pushes a second tab navigator with the report in it. On narrow layouts the report
 * covers the tab bar, and going back usually removes the whole navigator, so a tab preloaded there is rarely seen. The
 * key is undefined until the user can reach the tab bar, which is right away when a workspace's main page is opened that way.
 */
function getTabNavigatorKeyToPreload(rootState: RootNavigationState): string | undefined {
    const tabState = getTabNavigatorState(rootState);
    if (!isTopTabNavigatorPushed(rootState) || !getIsNarrowLayout()) {
        return tabState?.key;
    }

    // An expense link can switch the tab under the expense to one that shows the tab bar, but the expense still covers it.
    const isCoveredByPageOnTop = rootState?.routes.at(-1)?.name !== NAVIGATORS.TAB_NAVIGATOR;
    const isTabBarReachable = !isCoveredByPageOnTop && isTabRouteAtRoot(tabState?.routes.at(tabState.index ?? 0));
    return isTabBarReachable ? tabState?.key : undefined;
}

export default getTabNavigatorKeyToPreload;
