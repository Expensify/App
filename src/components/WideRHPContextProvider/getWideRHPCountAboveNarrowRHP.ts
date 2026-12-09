import extractNavigationKeys from '@libs/Navigation/helpers/extractNavigationKeys';

import NAVIGATORS from '@src/NAVIGATORS';

import type {NavigationState} from '@react-navigation/native';

type RHPScreen = NonNullable<NavigationState['routes'][number]['state']>['routes'][number];

/** Counts the RHP screens with the focused screen's width stacked on a narrow RHP screen, or returns 0 when there is no narrow RHP screen right under them. */
function getWideRHPCountAboveNarrowRHP(state: NavigationState | undefined, focusedRouteKey: string | undefined, wideRouteKeys: Set<string>, superWideRouteKeys: Set<string>): number {
    // The RHP must be on top and its focused screen registered as wide or super wide.
    const rhpRoute = state?.routes.at(-1);
    if (rhpRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR || !rhpRoute.state || !focusedRouteKey) {
        return 0;
    }
    let focusedWidthKeys: Set<string> | undefined;
    if (wideRouteKeys.has(focusedRouteKey)) {
        focusedWidthKeys = wideRouteKeys;
    } else if (superWideRouteKeys.has(focusedRouteKey)) {
        focusedWidthKeys = superWideRouteKeys;
    }
    if (!focusedWidthKeys) {
        return 0;
    }

    // Each route in the RHP is one RHP screen, and the focused route must be the top one or inside it.
    const rhpScreens = rhpRoute.state.routes;
    if (!extractNavigationKeys(rhpScreens.slice(-1)).has(focusedRouteKey)) {
        return 0;
    }

    // Widths are registered by route key, so an RHP screen has a width when it or a route inside it registered one.
    const hasWidth = (rhpScreen: RHPScreen, widthKeys: Set<string>) => [...extractNavigationKeys([rhpScreen])].some((key) => widthKeys.has(key));
    const otherWidthScreenIndex = rhpScreens.findLastIndex((rhpScreen) => !hasWidth(rhpScreen, focusedWidthKeys));
    const otherWidthScreen = rhpScreens.at(otherWidthScreenIndex);
    if (otherWidthScreenIndex === -1 || !otherWidthScreen || hasWidth(otherWidthScreen, wideRouteKeys) || hasWidth(otherWidthScreen, superWideRouteKeys)) {
        return 0;
    }

    return rhpScreens.length - 1 - otherWidthScreenIndex;
}

export default getWideRHPCountAboveNarrowRHP;
