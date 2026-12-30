import NAVIGATORS from '@src/NAVIGATORS';

import type {NavigationState} from '@react-navigation/native';

/** Counts the RHP screens to close, from the top wide or super wide one down to the nearest narrow or wider RHP screen. */
function countRHPScreensToClose(state: NavigationState | undefined, widthRouteKeys: Set<string>, superWideRouteKeys: Set<string>): number {
    // The RHP must be on top and its top screen registered as wide or super wide.
    const rhpRoute = state?.routes.at(-1);
    const rhpScreens = rhpRoute?.state?.routes ?? [];
    const topScreenKey = rhpScreens.at(-1)?.key;
    if (rhpRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR || !topScreenKey || !widthRouteKeys.has(topScreenKey)) {
        return 0;
    }

    const isTopScreenSuperWide = superWideRouteKeys.has(topScreenKey);
    const screenToRevealIndex = rhpScreens.findLastIndex(({key = ''}) => !widthRouteKeys.has(key) || (!isTopScreenSuperWide && superWideRouteKeys.has(key)));
    if (screenToRevealIndex === -1) {
        return 0;
    }

    return rhpScreens.length - 1 - screenToRevealIndex;
}

export default countRHPScreensToClose;
