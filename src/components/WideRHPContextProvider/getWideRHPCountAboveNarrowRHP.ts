import extractNavigationKeys from '@libs/Navigation/helpers/extractNavigationKeys';

import NAVIGATORS from '@src/NAVIGATORS';

import type {NavigationState} from '@react-navigation/native';

/** Counts the wide and super wide RHP screens stacked on the topmost narrow RHP screen, or returns 0 when there is no narrow RHP screen under them. */
function getWideRHPCountAboveNarrowRHP(state: NavigationState | undefined, focusedRouteKey: string | undefined, widthRouteKeys: Set<string>): number {
    // The RHP must be on top and its focused screen registered as wide or super wide.
    const rhpRoute = state?.routes.at(-1);
    if (rhpRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR || !rhpRoute.state || !focusedRouteKey || !widthRouteKeys.has(focusedRouteKey)) {
        return 0;
    }

    // Each route in the RHP is one RHP screen, and the focused route must be the top one or inside it.
    const rhpScreens = rhpRoute.state.routes;
    if (!extractNavigationKeys(rhpScreens.slice(-1)).has(focusedRouteKey)) {
        return 0;
    }

    // Widths are registered by route key, so an RHP screen is narrow when neither it nor a route inside it registered one.
    const narrowScreenIndex = rhpScreens.findLastIndex((rhpScreen) => ![...extractNavigationKeys([rhpScreen])].some((key) => widthRouteKeys.has(key)));
    if (narrowScreenIndex === -1) {
        return 0;
    }

    return rhpScreens.length - 1 - narrowScreenIndex;
}

export default getWideRHPCountAboveNarrowRHP;
