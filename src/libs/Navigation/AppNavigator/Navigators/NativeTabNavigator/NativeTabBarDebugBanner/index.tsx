import DebugTabView from '@components/Navigation/DebugTabView';

import useOnyx from '@hooks/useOnyx';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import type NativeTabBarDebugBannerProps from './types';

/** Material's bar hides and shows in place, so the debug mode banner can take its own row in the layout under the tab screens. */
function NativeTabBarDebugBanner({selectedTab}: NativeTabBarDebugBannerProps) {
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);

    if (!isDebugModeEnabled) {
        return null;
    }

    return <DebugTabView selectedTab={selectedTab} />;
}

export default NativeTabBarDebugBanner;
