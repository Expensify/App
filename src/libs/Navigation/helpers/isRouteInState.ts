import type {NavigationState, PartialState} from '@react-navigation/native';

/**
 * Whether a route is anywhere in a navigation state, nested navigators included
 */
function isRouteInState(state: NavigationState | PartialState<NavigationState> | undefined, key: string): boolean {
    return !!state?.routes.some((route) => route.key === key || isRouteInState(route.state, key));
}

export default isRouteInState;
