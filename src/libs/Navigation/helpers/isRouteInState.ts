import type {NavigationState, PartialState} from '@react-navigation/native';

/**
 * Whether a route is anywhere in a navigation state, nested navigators included. A screen can render before the root
 * state carries it, while the navigator around it has not reported its own state yet.
 */
function isRouteInState(state: NavigationState | PartialState<NavigationState> | undefined, key: string): boolean {
    return !!state?.routes.some((route) => route.key === key || isRouteInState(route.state, key));
}

export default isRouteInState;
