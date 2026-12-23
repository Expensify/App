/**
 * Classifies navigations on the host that serves both New Expensify and Expensify Classic. Each pattern is tested against the pathname and query.
 * It does not list routes. The callers pass in the first path segments of New Expensify's routes, which come from the linking config
 * (see `getRouteFirstSegments`), and the shared routes: the ones among them that are also paths of Expensify Classic, which the web build
 * reads from Expensify Classic (see `config/rsbuild/getSharedRoutes.ts`). The patterns here only add what the lists can't tell.
 *
 * The service worker and the shared host router bundle this file without the rest of the app, so it must not import anything.
 *
 * - App-only paths are rendered only by New Expensify, so the worker can open its saved app for them.
 * - Shared paths are served by both products, and the experience cookie on the server decides which one, so the worker must ask the network.
 * - Any other path belongs to Expensify Classic or the backend, and the worker leaves it alone.
 *
 * Expensify Classic matches paths case-sensitively. It serves a page only at its exact path, so deeper paths under a page are app-only.
 * Every pattern ends at a segment boundary, because Classic pages share prefixes with app routes (`/r` and `/reports`, `/a` and `/admin`).
 */
const SEGMENT_END = String.raw`(?:\/|\?|$)`;
const OPTIONAL_TRAILING_SLASH = String.raw`\/?(?:\?|$)`;
const SEGMENT = String.raw`[^/?]+`;

// Each segment goes into a regular expression, so a list may only hold plain names
const PATH_SEGMENT = /^[A-Za-z0-9_-]+$/;

// Routes whose paths have shapes the shared routes can't describe. The patterns below describe them, whatever the shared routes hold.
const ROUTES_WITH_OWN_SHAPES = new Set(['concierge', 'statements', 'u', 'v']);

// The alias of `/home` that New Expensify parses but no route lists. Classic only serves the lowercase path.
const HOME_ALIAS_SEGMENT = 'Home';

// The files in which the web build publishes its route segments and shared routes, for the Cloudflare Worker that serves the build
const ROUTE_FIRST_SEGMENTS_FILE = 'routeFirstSegments.json';
const SHARED_ROUTES_FILE = 'sharedRoutes.json';

/** The first path segments of New Expensify's routes that are also paths of Expensify Classic. */
type SharedRoutes = {
    /** Classic has a page of that name and New Expensify has a route at exactly that path, so both products serve it */
    shared: string[];

    /** Classic has a page of that name and New Expensify only has routes below it, so only the exact path is Classic's */
    classicPages: string[];

    /** Classic serves every path that starts with the name, so New Expensify's routes under it can't open on this host */
    classicPrefixes: string[];
};

function isPathSegmentArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((segment) => typeof segment === 'string' && PATH_SEGMENT.test(segment));
}

/** Whether the value is a non-empty list of plain path segments. */
function isNonEmptyPathSegmentArray(value: unknown): value is string[] {
    return isPathSegmentArray(value) && value.length > 0;
}

/**
 * Whether the value has the three lists of shared routes, with only plain path segments and at least one of them.
 * The deploy checks the same in `.github/scripts/getSharedRoutes.sh` before the build runs.
 */
function isSharedRoutes(value: unknown): value is SharedRoutes {
    if (typeof value !== 'object' || value === null || !('shared' in value) || !('classicPages' in value) || !('classicPrefixes' in value)) {
        return false;
    }
    const {shared, classicPages, classicPrefixes} = value;
    return isPathSegmentArray(shared) && isPathSegmentArray(classicPages) && isPathSegmentArray(classicPrefixes) && shared.length + classicPages.length + classicPrefixes.length > 0;
}

/** Builds a pattern for paths that start with one of the segments, or none without segments, because an empty alternation matches paths without a first segment. */
function createFirstSegmentPaths(segments: readonly string[], rest: string): RegExp[] {
    return segments.length > 0 ? [new RegExp(String.raw`^\/(?:${segments.join('|')})${rest}`)] : [];
}

/** Leaves out the routes that the patterns in this file describe, whatever the shared routes hold. */
function filterOutRoutesWithOwnShapes(segments: readonly string[]): string[] {
    return segments.filter((segment) => !ROUTES_WITH_OWN_SHAPES.has(segment));
}

/**
 * Builds the app-only paths from the first path segments of New Expensify's routes and the shared routes.
 * The app reads the route segments from the linking config at runtime, and the service worker gets both lists from build defines.
 */
function createAppOnlyNavigationPaths(routeFirstSegments: Iterable<string>, {shared, classicPages, classicPrefixes}: SharedRoutes): RegExp[] {
    const classicSegments = new Set([...shared, ...classicPages, ...classicPrefixes, ...ROUTES_WITH_OWN_SHAPES]);
    return [
        ...createFirstSegmentPaths([...[...routeFirstSegments].filter((segment) => !classicSegments.has(segment)), HOME_ALIAS_SEGMENT], SEGMENT_END),

        // The shortcut to the Concierge chat. Classic serves the directory `/concierge/`.
        /^\/concierge(?:\?|$)/,

        // The installed app shell, which upgrade navigations load
        /^\/index\.html(?:\?|$)/,

        // Deeper paths under Classic pages
        ...createFirstSegmentPaths(filterOutRoutesWithOwnShapes([...shared, ...classicPages]), String.raw`\/${SEGMENT}`),
        new RegExp(String.raw`^\/statements\/${SEGMENT}\/${SEGMENT}`),

        // Deeper paths under validation links, except the make-primary link, which Expensify Classic serves
        new RegExp(String.raw`^\/(?!v\/\d+\/\w+\.?\/primary(?:\?|$))[uv]\/${SEGMENT}\/${SEGMENT}\/${SEGMENT}`),
    ];
}

/** A link that validates or unlinks a login. */
const LOGIN_LINK_NAVIGATION_PATH = new RegExp(String.raw`^\/[uv]\/${SEGMENT}\/${SEGMENT}${OPTIONAL_TRAILING_SLASH}`);

/** Builds the paths both products serve, where the experience cookie picks the product, from the shared routes. */
function createSharedNavigationPaths({shared}: SharedRoutes): RegExp[] {
    return [
        /^\/(?:\?|$)/,
        ...createFirstSegmentPaths(filterOutRoutesWithOwnShapes(shared), OPTIONAL_TRAILING_SLASH),
        new RegExp(String.raw`^\/statements\/${SEGMENT}${OPTIONAL_TRAILING_SLASH}`),
        LOGIN_LINK_NAVIGATION_PATH,
    ];
}

/**
 * Expensify Classic sign-out pages, including the identity provider's SAML sign-out callback.
 * Matched without case and with any trailing slashes, like the experience router matches them.
 */
const SIGN_OUT_NAVIGATION_PATHS: RegExp[] = [/^\/signout(?:\.php|\/*)(?:\?|$)/i, /^\/authentication\/saml\/logoutCallback(?:\.php)?\/*(?:\?|$)/i];

export {
    createAppOnlyNavigationPaths,
    createSharedNavigationPaths,
    filterOutRoutesWithOwnShapes,
    isNonEmptyPathSegmentArray,
    isSharedRoutes,
    LOGIN_LINK_NAVIGATION_PATH,
    ROUTE_FIRST_SEGMENTS_FILE,
    SHARED_ROUTES_FILE,
    SIGN_OUT_NAVIGATION_PATHS,
};
export type {SharedRoutes};
