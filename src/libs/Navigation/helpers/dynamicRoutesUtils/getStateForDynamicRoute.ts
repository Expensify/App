import {dynamicTabScreensByHost, normalizedConfigs, screensWithOnyxTabNavigator} from '@libs/Navigation/linkingConfig/config';

import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {DynamicRouteSuffix} from '@src/ROUTES';

import splitPathAndQuery from './splitPathAndQuery';

type LeafRoute = {
    name: string;
    path: string;
    params?: Record<string, unknown>;
    state?: {routes: Array<{name: string}>; index: 0};
};

type NestedRoute = {
    name: string;
    state: {
        routes: [RouteNode];
        index: 0; // Always 0 since routes array contains exactly one element
    };
};

type RouteNode = LeafRoute | NestedRoute;

const configEntries = Object.entries(normalizedConfigs);

/**
 * Parses a query string into a key-value record.
 *
 * @private - Internal helper. Do not export or use outside this file.
 */
function getParamsFromQuery(query: string | undefined): Record<string, string> | undefined {
    if (!query) {
        return undefined;
    }

    const entries = Array.from(new URLSearchParams(query).entries());
    if (entries.length === 0) {
        return undefined;
    }

    return Object.fromEntries(entries);
}

/**
 * Looks up the navigation screen hierarchy (routeNames) for a given dynamic route suffix.
 *
 * @private - Internal helper. Do not export or use outside this file.
 */
function getRouteNamesForDynamicRoute(dynamicRouteName: DynamicRouteSuffix): string[] | null {
    for (const [, config] of configEntries) {
        if (config.path === dynamicRouteName) {
            return config.routeNames;
        }
    }

    return null;
}

function getStateForDynamicRoute(path: string, dynamicRouteName: keyof typeof DYNAMIC_ROUTES, parentRouteParams?: Record<string, unknown>, activeTabPath?: string) {
    const routeConfig = getRouteNamesForDynamicRoute(DYNAMIC_ROUTES[dynamicRouteName].path);
    const [, query] = splitPathAndQuery(path);
    const params = getParamsFromQuery(query);

    if (!routeConfig) {
        throw new Error(`No route configuration found for dynamic route '${dynamicRouteName}'`);
    }

    // Build navigation state by creating nested structure
    const buildNestedState = (routes: string[], currentIndex: number): RouteNode => {
        const currentRoute = routes.at(currentIndex);

        // If this is the last route, create leaf node with path and merged params.
        // Filter out undefined values so absent optional path params don't surface as
        // explicit `{key: undefined}` entries in the navigation state.
        if (currentIndex === routes.length - 1) {
            const mergedParams = {...(parentRouteParams ?? {}), ...(params ?? {})};
            const cleanedParams = Object.fromEntries(Object.entries(mergedParams).filter(([, v]) => v !== undefined));
            const parseConfig = currentRoute ? normalizedConfigs[currentRoute]?.parse : undefined;

            // Parent params may already be parsed, but URL strings must match the leaf screen's configured types.
            for (const [key, value] of Object.entries(cleanedParams)) {
                const parse = parseConfig && Object.hasOwn(parseConfig, key) ? parseConfig[key] : undefined;
                if (parse && typeof value === 'string') {
                    cleanedParams[key] = parse(value);
                }
            }
            const paramsSpread = cleanedParams && Object.keys(cleanedParams).length > 0 ? {params: cleanedParams} : {};

            // If this leaf hosts a tab navigator and we know which tab was active from the URL,
            // build a partial tab state so TabRouter.getRehydratedState selects the correct tab on
            // mount — without waiting for Onyx to load the stored selection.
            if (activeTabPath && currentRoute && screensWithOnyxTabNavigator.has(currentRoute)) {
                const tabScreenName = dynamicTabScreensByHost.get(currentRoute)?.get(activeTabPath) ?? activeTabPath;
                return {
                    name: currentRoute,
                    path,
                    ...paramsSpread,
                    state: {routes: [{name: tabScreenName}], index: 0 as const},
                };
            }

            return {
                name: currentRoute ?? '',
                path,
                ...paramsSpread,
            };
        }

        // Create intermediate node with nested state
        return {
            name: currentRoute ?? '',
            state: {
                routes: [buildNestedState(routes, currentIndex + 1)],
                index: 0,
            },
        };
    };

    // Start building from the first route
    const rootRoute = {routes: [buildNestedState(routeConfig, 0)]};

    return rootRoute;
}

export default getStateForDynamicRoute;
