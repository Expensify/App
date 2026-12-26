import {isLiveWideTabPreMountRouteKey} from '@libs/Navigation/helpers/wideTabPreMountRouteKey';
import type {CustomStateHookProps} from '@libs/Navigation/PlatformStackNavigation/types';

/**
 * Limits the rendered routes to the sidebar, the last two central screens and a live wide pre-mount.
 * Narrow layouts keep the covered sidebar mounted too: rebuilding it on the way back delays the screen the user returns to.
 */
function getCustomSplitNavigatorState({state}: Pick<CustomStateHookProps, 'state'>) {
    const sidebarScreenRoute = state.routes.at(0);

    if (!sidebarScreenRoute) {
        return state;
    }

    const centralScreenRoutes = state.routes.slice(1);

    // A hidden wide submit pre-mount does not take one of the two central slots, so the screens rendered before it stay mounted.
    const keptCentralRouteKeys = new Set(
        centralScreenRoutes
            .filter((route) => !isLiveWideTabPreMountRouteKey(route.key))
            .slice(-2)
            .map((route) => route.key),
    );
    const routesToRender = [sidebarScreenRoute, ...centralScreenRoutes.filter((route) => keptCentralRouteKeys.has(route.key) || isLiveWideTabPreMountRouteKey(route.key))];

    return {...state, routes: routesToRender, index: routesToRender.length - 1};
}

export default getCustomSplitNavigatorState;
