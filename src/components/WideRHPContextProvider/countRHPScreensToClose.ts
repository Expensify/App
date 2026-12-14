import extractNavigationKeys from '@libs/Navigation/helpers/extractNavigationKeys';
import type {NavigationRoute} from '@libs/Navigation/types';

import NAVIGATORS from '@src/NAVIGATORS';

import type {NavigationState} from '@react-navigation/native';

import {findFocusedRoute} from '@react-navigation/native';

/** Counts the RHP screens to close, from the focused wide or super wide one down to the nearest narrow or wider RHP screen. */
function countRHPScreensToClose(state: NavigationState | undefined, widthRouteKeys: Set<string>, superWideRouteKeys: Set<string>): number {
    // The RHP must be on top and its focused screen registered as wide or super wide.
    const rhpRoute = state?.routes.at(-1);
    const focusedRouteKey = state ? findFocusedRoute(state)?.key : undefined;
    if (rhpRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR || !rhpRoute.state || !focusedRouteKey || !widthRouteKeys.has(focusedRouteKey)) {
        return 0;
    }

    // The focused route must be in the top RHP screen.
    const rhpScreens = rhpRoute.state.routes;
    if (!extractNavigationKeys(rhpScreens.slice(-1)).has(focusedRouteKey)) {
        return 0;
    }

    // Widths are registered by the routes inside an RHP screen, so all of its keys are checked.
    const isRegisteredAs = (rhpScreen: NavigationRoute, widthKeys: Set<string>) => [...extractNavigationKeys([rhpScreen])].some((key) => widthKeys.has(key));

    const isFocusedSuperWide = superWideRouteKeys.has(focusedRouteKey);
    const screenToRevealIndex = rhpScreens.findLastIndex((rhpScreen) => !isRegisteredAs(rhpScreen, widthRouteKeys) || (!isFocusedSuperWide && isRegisteredAs(rhpScreen, superWideRouteKeys)));
    if (screenToRevealIndex === -1) {
        return 0;
    }

    return rhpScreens.length - 1 - screenToRevealIndex;
}

export default countRHPScreensToClose;
