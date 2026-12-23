/**
 * Lists the first path segments of every URL New Expensify opens, so the host it shares with Expensify Classic can tell its paths apart.
 * The app reads them at runtime, and the web build runs this file in Node to give them to the service worker.
 */
import CONST from '@src/CONST';
import type {DynamicRouteConfig} from '@src/ROUTES';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import createNormalizedConfigs from './Navigation/helpers/createNormalizedConfigs';
import {config, dynamicTabScreensByHost} from './Navigation/linkingConfig/config';
import oldRoutes from './Navigation/linkingConfig/OldRoutes';

// The segments go into regular expressions, so anything else, such as a parameter or a wildcard, is left out
const LITERAL_SEGMENT = /^[A-Za-z0-9_-]+$/;

const dynamicRoutes = Object.values<DynamicRouteConfig>(DYNAMIC_ROUTES).map(({path, entryScreens}) => ({path, opensFromRoot: entryScreens.includes('*')}));

const MONEY_REQUEST_ACTIONS = Object.values(CONST.IOU.ACTION);

function addFirstSegment(segments: Set<string>, pattern: string): void {
    const segment = /[^/]+/.exec(pattern)?.[0] ?? '';
    if (LITERAL_SEGMENT.test(segment)) {
        segments.add(segment);
        return;
    }

    // Money request routes start with the action (`/:action/:iouType/...`), so each action can start a URL.
    if (segment !== ':action') {
        return;
    }

    for (const action of MONEY_REQUEST_ACTIONS) {
        if (LITERAL_SEGMENT.test(action)) {
            segments.add(action);
        }
    }
}

/**
 * Returns the paths of the dynamic routes that can open from any screen, including the root.
 */
function getRootDynamicRoutePaths(): string[] {
    return dynamicRoutes.filter(({opensFromRoot}) => opensFromRoot).map(({path}) => path);
}

/**
 * Returns the linking config's route patterns that can start a URL.
 */
function getRoutePatterns(): string[] {
    const screens = config?.screens;
    if (!screens) {
        return [];
    }

    const nestedDynamicPaths = new Set(dynamicRoutes.filter(({opensFromRoot}) => !opensFromRoot).map(({path}) => path));

    return Object.keys(screens)
        .flatMap((screen) => createNormalizedConfigs(screen, screens, [], [], []))
        .filter(({pattern, routeNames}) => {
            // Tabs of a dynamic route can keep only their own path in the config, but they only open inside that route
            const parentScreen = routeNames.at(-2);
            if (parentScreen && dynamicTabScreensByHost.has(parentScreen)) {
                return false;
            }

            // Dynamic routes that need a parent screen only exist appended to it, so they don't start a URL
            return !nestedDynamicPaths.has(pattern);
        })
        .map(({pattern}) => pattern);
}

/**
 * Returns every pattern a New Expensify URL can match: the linking config's routes, the dynamic routes that open from the root and the old links
 * New Expensify redirects.
 */
function getURLPatterns(): string[] {
    return [...getRoutePatterns(), ...getRootDynamicRoutePaths(), ...Object.keys(oldRoutes)];
}

/**
 * Returns the first path segments of the linking config's routes, the dynamic routes that open from the root, the old links New Expensify
 * redirects and every money request action.
 */
function getRouteFirstSegments(): ReadonlySet<string> {
    const segments = new Set<string>();
    for (const pattern of getURLPatterns()) {
        addFirstSegment(segments, pattern);
    }
    return segments;
}

/**
 * Returns the first path segments that are also a whole route path, such as `settings`, and not the ones that only start longer routes,
 * such as `policy`. A deploy sends them to Expensify Classic's repository, which needs them to tell a page both products serve from
 * a Classic page that New Expensify only has routes under.
 */
function getTopLevelRoutes(): ReadonlySet<string> {
    const topLevelRoutes = new Set<string>();
    for (const pattern of getURLPatterns()) {
        const [, ...laterSegments] = pattern.split('/').filter(Boolean);

        // A URL can leave out optional parameters, so the first segment alone matches the pattern
        if (laterSegments.every((segment) => segment.endsWith('?'))) {
            addFirstSegment(topLevelRoutes, pattern);
        }
    }
    return topLevelRoutes;
}

export default getRouteFirstSegments;
export {getRoutePatterns, getRootDynamicRoutePaths, getTopLevelRoutes};
