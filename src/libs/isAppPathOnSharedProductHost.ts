import EXPERIENCE_COOKIE from './ExperienceCookie/EXPERIENCE_COOKIE';
import getRouteFirstSegments from './getRouteFirstSegments';
import {createAppOnlyNavigationPaths, createSharedNavigationPaths} from './NavigationPaths';

// Built on first use, because reading the routes walks the whole linking config and only the web build defines the shared routes
let appOnlyNavigationPaths: RegExp[] | undefined;
let sharedNavigationPaths: RegExp[] | undefined;

/**
 * Whether the shared product host serves New Expensify on the given path and query.
 * App-only paths always open New Expensify, and the `experience` cookie value picks the product on shared paths.
 */
function isAppPathOnSharedProductHost(pathAndSearch: string, experience: string | undefined): boolean {
    appOnlyNavigationPaths ??= createAppOnlyNavigationPaths(getRouteFirstSegments(), __SHARED_ROUTES__);
    sharedNavigationPaths ??= createSharedNavigationPaths(__SHARED_ROUTES__);
    return (
        appOnlyNavigationPaths.some((pattern) => pattern.test(pathAndSearch)) ||
        (experience === EXPERIENCE_COOKIE.VALUES.NEW && sharedNavigationPaths.some((pattern) => pattern.test(pathAndSearch)))
    );
}

export default isAppPathOnSharedProductHost;
