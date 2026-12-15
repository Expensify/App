import {getPreservedNavigatorState, setPreservedNavigatorState} from '@libs/Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState';

import NAVIGATORS from '@src/NAVIGATORS';

import type {NavigationRoute, NavigationState, ParamListBase} from '@react-navigation/native';

type Route = NavigationRoute<ParamListBase, string>;

/**
 * Reattaches preserved TAB_NAVIGATOR state to any tab route that lost it during slicing,
 * and re-seeds preservedNavigatorStates for every nested tab route so SplitRouter.getInitialState()
 * can restore non-focused split navigators when the user later visits those tabs.
 *
 * Note: this has a side effect on preservedNavigatorStates in addition to returning new routes.
 */
export default function restoreTabNavigatorRoutes(routes: Route[]): Route[] {
    return routes.map((route) => {
        if (route.name !== NAVIGATORS.TAB_NAVIGATOR || route.state !== undefined) {
            return route;
        }
        const preservedState = getPreservedNavigatorState<NavigationState>(route.key);
        if (!preservedState) {
            return route;
        }
        for (const tabRoute of preservedState.routes) {
            // Only a realized state (stale === false) is preserved. A partial state stays on the tab route, and its navigator rehydrates it on mount.
            if (tabRoute.state?.stale !== false) {
                continue;
            }
            setPreservedNavigatorState(tabRoute.key, tabRoute.state);
        }
        return {...route, state: preservedState};
    });
}
