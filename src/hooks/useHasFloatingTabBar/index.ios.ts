import isTablet from '@libs/isTablet';

import {HORIZONTAL_SIZE_CLASS, WindowBarsNitroModule} from '@expensify/nitro-utils';
import {useSyncExternalStore} from 'react';

const isTabletDevice = isTablet();

const subscribe = (onChange: () => void) => WindowBarsNitroModule.addChangeListener(onChange);

// A large iPhone in landscape is regular width too, yet keeps its tab bar along the bottom.
const getHasFloatingTabBar = () => isTabletDevice && WindowBarsNitroModule.horizontalSizeClass === HORIZONTAL_SIZE_CLASS.REGULAR;

/**
 * Whether UIKit shows the tab bar as the floating bar iPadOS 18 and later put at the top of a window of regular width.
 * A narrow Stage Manager or Split View window is compact, and gets the same tab bar along the bottom as an iPhone.
 */
function useHasFloatingTabBar(): boolean {
    return useSyncExternalStore(subscribe, getHasFloatingTabBar, getHasFloatingTabBar);
}

export default useHasFloatingTabBar;
