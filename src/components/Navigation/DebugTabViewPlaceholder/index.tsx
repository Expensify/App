import DebugTabView from '@components/Navigation/DebugTabView';
import {NavigatorTabBarVisibleContext} from '@components/Navigation/TabBarBottomContent/NavigatorTabBarVisibilityProvider';

import useOnyx from '@hooks/useOnyx';

import ONYXKEYS from '@src/ONYXKEYS';

import React, {useContext} from 'react';

import type DebugTabViewPlaceholderProps from './types';

/**
 * On narrow web the Account and Inbox sidebars are fixed to the viewport, so unlike screens laid out in the tab scene,
 * they don't shrink when the debug banner is drawn above the tab bar. An invisible copy of the banner keeps its space,
 * at its real height and only while the navigator draws the banner, so the end of the list stays above the banner.
 * On wide layouts the banner overlays the bottom of the Inbox and Account sidebars, so they need this space too.
 */
function DebugTabViewPlaceholder({selectedTab}: DebugTabViewPlaceholderProps) {
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    const isNavigatorTabBarVisible = useContext(NavigatorTabBarVisibleContext);

    if (!isDebugModeEnabled || !isNavigatorTabBarVisible) {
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
