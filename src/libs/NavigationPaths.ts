/**
 * Classifies navigations on the host that serves both New Expensify and Expensify Classic. Each pattern is tested against the pathname and query.
 * It does not list routes: the callers pass in the first path segments of New Expensify's routes, which come from the linking config (see `getRouteFirstSegments`).
 * The patterns here only add what the routes can't tell, such as which of them Expensify Classic also serves.
 *
 * The service worker bundles this file and the experience router runs it without the rest of the app, so it must not import anything.
 *
 * - App-only paths are rendered only by New Expensify, so the worker can open its saved app for them.
 * - Shared paths are served by both products, and the experience cookie on the server decides which one, so the worker must ask the network.
 * - Any other path belongs to Expensify Classic or the backend, and the worker leaves it alone.
 *
 * Expensify Classic matches paths case-sensitively and only serves the exact shape of each shared path, so deeper paths under a shared path are app-only.
 * Every pattern ends at a segment boundary, because Classic pages share prefixes with app routes (`/r` and `/reports`, `/a` and `/admin`).
 */
const SEGMENT_END = String.raw`(?:\/|\?|$)`;
const OPTIONAL_TRAILING_SLASH = String.raw`\/?(?:\?|$)`;
const SEGMENT = String.raw`[^/?]+`;

/**
 * First path segments of New Expensify routes that are also Expensify Classic pages. A path under one of them is app-only only when it matches
 * one of the patterns in `createAppOnlyNavigationPaths`, such as `/concierge` without a trailing slash.
 */
const CLASSIC_FIRST_SEGMENTS = new Set(['concierge', 'home', 'inbox', 'policy', 'reports', 'settings', 'statements', 'travel', 'u', 'v']);

// The alias of `/home` that New Expensify parses but no route lists. Classic only serves the lowercase path.
const HOME_ALIAS_SEGMENT = 'Home';

// The file in which the web build publishes the first path segments of its routes, for the Cloudflare Worker that serves the build
const ROUTE_FIRST_SEGMENTS_FILE = 'routeFirstSegments.json';

/**
 * Builds the app-only paths from the first path segments of New Expensify's routes.
 * The app reads the segments from the linking config at runtime, and the service worker gets them from a build define.
 */
function createAppOnlyNavigationPaths(routeFirstSegments: Iterable<string>): RegExp[] {
    const appOnlyFirstSegments: string[] = [];
    for (const segment of routeFirstSegments) {
        if (!CLASSIC_FIRST_SEGMENTS.has(segment)) {
            appOnlyFirstSegments.push(segment);
        }
    }
    appOnlyFirstSegments.push(HOME_ALIAS_SEGMENT);

    return [
        new RegExp(String.raw`^\/(?:${appOnlyFirstSegments.join('|')})${SEGMENT_END}`),

        // The shortcut to the Concierge chat. Classic serves the directory `/concierge/`.
        /^\/concierge(?:\?|$)/,

        // The Concierge page and its conversations. Classic serves the files under the directory `/concierge/`, so only these exact shapes match.
        new RegExp(String.raw`^\/concierge\/(?:chats|\d+(?:\/\d+)?)${OPTIONAL_TRAILING_SLASH}`),

        // The installed app shell, which upgrade navigations load
        /^\/index\.html(?:\?|$)/,

        // Deeper paths under shared paths
        new RegExp(String.raw`^\/(?:settings|home|inbox|travel)\/${SEGMENT}`),
        new RegExp(String.raw`^\/statements\/${SEGMENT}\/${SEGMENT}`),

        // Deeper paths under validation links, except the make-primary link, which Expensify Classic serves
        new RegExp(String.raw`^\/(?!v\/\d+\/\w+\.?\/primary(?:\?|$))[uv]\/${SEGMENT}\/${SEGMENT}\/${SEGMENT}`),

        // Deeper paths under Classic pages
        new RegExp(String.raw`^\/policy\/${SEGMENT}\/copy-settings${SEGMENT_END}`),
        new RegExp(String.raw`^\/reports\/reject\/${SEGMENT}`),
    ];
}

/** A link that validates or unlinks a login. */
const LOGIN_LINK_NAVIGATION_PATH = new RegExp(String.raw`^\/[uv]\/${SEGMENT}\/${SEGMENT}${OPTIONAL_TRAILING_SLASH}`);

const SHARED_NAVIGATION_PATHS: RegExp[] = [
    /^\/(?:\?|$)/,
    new RegExp(String.raw`^\/(?:inbox|home|settings|travel)${OPTIONAL_TRAILING_SLASH}`),
    new RegExp(String.raw`^\/statements\/${SEGMENT}${OPTIONAL_TRAILING_SLASH}`),
    LOGIN_LINK_NAVIGATION_PATH,
];

/**
 * Expensify Classic sign-out pages, including the identity provider's SAML sign-out callback.
 * Matched without case and with any trailing slashes, like the experience router matches them.
 */
const SIGN_OUT_NAVIGATION_PATHS: RegExp[] = [/^\/signout(?:\.php|\/*)(?:\?|$)/i, /^\/authentication\/saml\/logoutCallback(?:\.php)?\/*(?:\?|$)/i];

export {createAppOnlyNavigationPaths, ROUTE_FIRST_SEGMENTS_FILE, SHARED_NAVIGATION_PATHS, SIGN_OUT_NAVIGATION_PATHS, LOGIN_LINK_NAVIGATION_PATH};
