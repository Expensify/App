import {useSyncExternalStore} from 'react';

import type {TabIcons} from './tabIconRasterizer';

import {getTabIconsSnapshot, subscribeToTabIcons} from './tabIconRasterizer';

/** The tab icons drawn so far. The component renders again once the icons it asked for are ready. */
function useTabIcons(): TabIcons {
    return useSyncExternalStore(subscribeToTabIcons, getTabIconsSnapshot, getTabIconsSnapshot);
}

export default useTabIcons;
