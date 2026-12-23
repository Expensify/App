/**
 * Tells whether a navigation that removes the first screen of an expense flow still keeps the user in the flow, so the "Discard changes?"
 * prompt shouldn't ask. The flow is told apart from other flows by the `transactionID` of the expense it creates. Flows without a
 * transaction pass `isRouteInFlow` to name their own screens.
 */
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';

import type {NavigationAction, NavigationState, PartialState} from '@react-navigation/native';

import isNavigationStateWithRoutes from './isNavigationStateWithRoutes';
import {isNamedActionPayload} from './linkTo/getMinimalAction';

type GuardedRoute = {
    name: string;
    params?: unknown;
};

/** The stack the flow's first screen is in */
type GuardedStack = {
    key: string;
    routeNames: string[];
};

function getTransactionIDFromRouteParams(params: unknown): string | undefined {
    if (!isRecord(params)) {
        return undefined;
    }

    if (typeof params.transactionID === 'string') {
        return params.transactionID;
    }

    // In a RESET, the params of a nested screen are under `params.params`, so look there too.
    return getTransactionIDFromRouteParams(params.params);
}

function doesStateContainRoute(state: PartialState<NavigationState>, isMatchingRoute: (route: GuardedRoute) => boolean): boolean {
    return state.routes.some((route) => isMatchingRoute(route) || (isNavigationStateWithRoutes(route.state) && doesStateContainRoute(route.state, isMatchingRoute)));
}

/**
 * Whether a navigation that removes the flow's first screen keeps the user in the flow, so it shouldn't prompt:
 * - Browser back or forward after a page refresh rebuilds the whole navigation state (RESET) with new keys, so every screen looks
 *   removed, even those that stay. If the new state still has the flow's first screen for the same expense, the user is still in the flow.
 * - `Navigation.goBack(route)` replaces the current screen (REPLACE) when the route it goes back to isn't in the stack yet. Inside the
 *   flow's own stack and for the same expense, the user is still in the flow. For example, the header back on the confirmation of a
 *   dropped receipt opens the Scan step.
 *
 * @param isRouteInFlow - tells which routes of a restored state belong to the flow. By default only the guarded screen for the same expense does.
 */
function isNavigationInsideExpenseFlow(action: NavigationAction, route: GuardedRoute, stack: GuardedStack | undefined, isRouteInFlow?: (route: GuardedRoute) => boolean): boolean {
    if (action.type === CONST.NAVIGATION.ACTION_TYPE.REPLACE) {
        // A screen of the same stack opened for another expense still loses this one
        const guardedTransactionID = getTransactionIDFromRouteParams(route.params);
        const newTransactionID = isRecord(action.payload) ? getTransactionIDFromRouteParams(action.payload.params) : undefined;
        if (guardedTransactionID !== undefined && newTransactionID !== undefined && newTransactionID !== guardedTransactionID) {
            return false;
        }
        if (action.target) {
            return action.target === stack?.key;
        }
        // Without a target, a REPLACE goes up from the focused screen to the first navigator that has the new screen, which can be
        // the root, as when `Navigation.goBack` goes back to a screen outside the RHP. Only the flow's own stack keeps the user in it.
        return isNamedActionPayload(action.payload) && !!stack?.routeNames.includes(action.payload.name);
    }

    if (action.type !== CONST.NAVIGATION.ACTION_TYPE.RESET || !isNavigationStateWithRoutes(action.payload)) {
        return false;
    }

    const transactionID = getTransactionIDFromRouteParams(route.params);
    const isGuardedRoute = (restoredRoute: GuardedRoute) =>
        restoredRoute.name === route.name && (transactionID === undefined || getTransactionIDFromRouteParams(restoredRoute.params) === transactionID);

    return doesStateContainRoute(action.payload, isRouteInFlow ?? isGuardedRoute);
}

export default isNavigationInsideExpenseFlow;
export type {GuardedRoute};
