import extractNavigationKeys from '@libs/Navigation/helpers/extractNavigationKeys';

import NAVIGATORS from '@src/NAVIGATORS';

import type {NavigationState} from '@react-navigation/native';

/** Checks whether the focused RHP card is wide or super wide and the card under it is narrow. */
function getIsWideRHPOnNarrowRHP(state: NavigationState | undefined, focusedRouteKey: string | undefined, wideRouteKeys: Set<string>): boolean {
    // The RHP must be on top and its focused screen registered as wide.
    const rhpRoute = state?.routes.at(-1);
    if (rhpRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR || !rhpRoute.state || !focusedRouteKey || !wideRouteKeys.has(focusedRouteKey)) {
        return false;
    }

    // Each route in the RHP is one card. There must be a card below, and the focused screen must be in the top one.
    const cards = rhpRoute.state.routes;
    if (cards.length < 2 || !extractNavigationKeys(cards.slice(-1)).has(focusedRouteKey)) {
        return false;
    }

    // Widths are registered by screen key, so the card below is narrow when none of its screens registered one.
    const cardBelowKeys = extractNavigationKeys(cards.slice(-2, -1));
    return ![...cardBelowKeys].some((key) => wideRouteKeys.has(key));
}

export default getIsWideRHPOnNarrowRHP;
