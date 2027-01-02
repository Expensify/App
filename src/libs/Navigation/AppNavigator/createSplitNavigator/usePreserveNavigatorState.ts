import type {State} from '@libs/Navigation/types';

import type {NavigationState, ParamListBase, RouteProp, StackNavigationState} from '@react-navigation/native';

import {useEffect} from 'react';

// A tab route's nested state is copied in as it is, so it can still be partial when its navigator has not mounted yet.
const preservedNavigatorStates: Record<string, State> = {};

// Collects every route key at every level of the navigation tree so that
// cleanPreservedNavigatorStates doesn't accidentally remove states for navigators
// that are nested inside TAB_NAVIGATOR (not at root level).
function collectAllRouteKeys(navState: NavigationState, keys: Set<string> = new Set<string>()): Set<string> {
    for (const route of navState.routes) {
        keys.add(route.key);
        if (route.state && route.state.stale === false) {
            collectAllRouteKeys(route.state as NavigationState, keys);
        }
    }
    return keys;
}

const cleanPreservedNavigatorStates = (state: NavigationState) => {
    const allRouteKeys = collectAllRouteKeys(state);

    for (const key of Object.keys(preservedNavigatorStates)) {
        if (!allRouteKeys.has(key)) {
            delete preservedNavigatorStates[key];
        }
    }
};

// Preserved states belong to the authenticated session. They must be dropped on logout and on copilot
// account switches so the next session can't restore them — e.g. restoreTabNavigatorRoutes reattaching a previous user's tab
// subtree to the public sign-in route (which shares the TAB_NAVIGATOR name).
const clearPreservedNavigatorStates = () => {
    for (const key of Object.keys(preservedNavigatorStates)) {
        delete preservedNavigatorStates[key];
    }
};

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- preservedNavigatorStates stores heterogeneous navigator states by route key, so lookup cannot statically recover the caller's NavigationState subtype T
const getPreservedNavigatorState = <T extends NavigationState = StackNavigationState<ParamListBase>>(key: string): T | undefined => preservedNavigatorStates[key] as T | undefined;

const setPreservedNavigatorState = (key: string, state: State) => {
    preservedNavigatorStates[key] = state;
};

function usePreserveNavigatorState(state: StackNavigationState<ParamListBase>, route: RouteProp<ParamListBase> | undefined) {
    useEffect(() => {
        if (!route) {
            return;
        }
        preservedNavigatorStates[route.key] = state;
    }, [route, state]);
}

export default usePreserveNavigatorState;

export {getPreservedNavigatorState, setPreservedNavigatorState, cleanPreservedNavigatorStates, clearPreservedNavigatorStates};
