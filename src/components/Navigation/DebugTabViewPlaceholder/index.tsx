import DebugTabView from '@components/Navigation/DebugTabView';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import {NavigatorTabBarVisibleContext} from '@components/Navigation/TabBarBottomContent/NavigatorTabBarVisibilityProvider';

import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import ONYXKEYS from '@src/ONYXKEYS';

import React, {useContext} from 'react';

import type DebugTabViewPlaceholderProps from './types';

/**
 * On narrow web the Account and Inbox sidebars are fixed to the viewport, so unlike screens laid out in the tab scene,
 * they don't shrink when the debug banner is drawn above the tab bar. An invisible copy of the banner keeps its space,
 * at its real height and only while the navigator draws the banner, so the end of the list stays above the banner.
 * Wide Inbox also needs this space because its banner overlays the bottom of the sidebar. Wide Account is excluded
 * because its banner is anchored at the top, where a bottom placeholder would leave an empty gap.
 */
function DebugTabViewPlaceholder({selectedTab}: DebugTabViewPlaceholderProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    const isNavigatorTabBarVisible = useContext(NavigatorTabBarVisibleContext);

    if (!isDebugModeEnabled || !isNavigatorTabBarVisible || (!shouldUseNarrowLayout && selectedTab !== NAVIGATION_TABS.INBOX)) {
        return null;
    }

    return (
        <DebugTabView
            selectedTab={selectedTab}
            isPlaceholder
        />
    );
}

export default DebugTabViewPlaceholder;
