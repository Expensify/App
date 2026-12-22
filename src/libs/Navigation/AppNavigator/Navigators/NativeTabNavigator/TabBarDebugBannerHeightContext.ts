import {createContext} from 'react';

/**
 * The height of the debug mode banner that iOS lays over the bottom of a tab root screen above the tab bar, so the
 * screen leaves room for it.
 */
const TabBarDebugBannerHeightContext = createContext(0);

export default TabBarDebugBannerHeightContext;
