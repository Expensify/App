import {createContext} from 'react';

/** Lets the debug mode banner that iOS lays over the tab root screens report its height to the tab layout. */
const SetTabBarDebugBannerHeightContext = createContext<(height: number) => void>(() => {});

export default SetTabBarDebugBannerHeightContext;
