import EXPERIENCE_COOKIE from './ExperienceCookie/EXPERIENCE_COOKIE';
import {APP_ONLY_NAVIGATION_PATHS, SHARED_NAVIGATION_PATHS} from './NavigationPaths';

/**
 * Whether the shared product host serves New Expensify on the given path and query.
 * App-only paths always open New Expensify, and the `experience` cookie value picks the product on shared paths.
 */
function isAppPathOnSharedProductHost(pathAndSearch: string, experience: string | undefined): boolean {
    return (
        APP_ONLY_NAVIGATION_PATHS.some((pattern) => pattern.test(pathAndSearch)) ||
        (experience === EXPERIENCE_COOKIE.VALUES.NEW && SHARED_NAVIGATION_PATHS.some((pattern) => pattern.test(pathAndSearch)))
    );
}

export default isAppPathOnSharedProductHost;
