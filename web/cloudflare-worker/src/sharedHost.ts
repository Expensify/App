/**
 * Routes requests on the host that New Expensify shares with Expensify Classic. Only a Worker whose SHARED_HOST_ROLE is `shared` runs it.
 *
 * With SHARED_HOST_ROUTING `enabled`, the path and the experience cookie pick the product. Any other value, or an exception while routing,
 * switches to emergency mode, which treats every browser as one without the cookie. If that fails too, the request goes to the server
 * behind this host, as if the Worker were not there. An exception while routing never removes the installed service worker.
 */
import EXPERIENCE_COOKIE from '../../../src/libs/ExperienceCookie/EXPERIENCE_COOKIE';
import {
    createAppOnlyNavigationPaths,
    createSharedNavigationPaths,
    isNonEmptyPathSegmentArray,
    isSharedRoutes,
    ROUTE_FIRST_SEGMENTS_FILE,
    SHARED_ROUTES_FILE,
} from '../../../src/libs/NavigationPaths';
import {isBuildOnlyPath} from './getCacheControl';
import getLoggedPath from './getLoggedPath';
import isHTMLResponse from './isHTMLResponse';
import buildServiceWorkerKillScript from './serviceWorkerKill';
import SERVICE_WORKER_REMOVAL_SCRIPT from './serviceWorkerRemoval';

/** Serves the request from the build, or another path of the same build when one is given. */
type ServeApp = (path?: string) => Promise<Response>;

type Routed = {rule: string; response: Response};

type NavigationPaths = {appOnly: RegExp[]; shared: RegExp[]};

/**
 * The shared host variables that the types Wrangler generates leave out.
 * SHARED_HOST_ROUTING is set in the Cloudflare dashboard, and a local Worker has the three only when a developer sets them.
 */
type SharedHostVariables = {
    SHARED_HOST_ROLE?: string;
    SHARED_HOST_ROUTING?: string;
    LEGACY_NEW_ORIGIN?: string;
};

type WorkerEnv = (Env & Pick<SharedHostVariables, 'SHARED_HOST_ROUTING'>) | (DevelopmentEnv & SharedHostVariables);

type Experience = (typeof EXPERIENCE_COOKIE.VALUES)[keyof typeof EXPERIENCE_COOKIE.VALUES];

const EXPERIENCE_COOKIE_PATTERN = new RegExp(String.raw`(?:^|;)\s*${EXPERIENCE_COOKIE.NAME}=([^;]*)`);

const SERVICE_WORKER_PATH = '/service-worker.js';

// Classic serves these files on this host too, and the build has its own copies.
// `/docs/` is the Storybook build, which is only published on New Expensify's own host.
const CLASSIC_FILES = /^\/(?:robots\.txt|apple-app-site-association|(?:\.well-known|docs)(?:\/.*)?)$/;

// Sign-in and third-party flows land on these New Expensify paths, possibly before the browser has the experience cookie
const APP_ENTRY_PATHS = /^\/(?:transition|connection-complete|bank-connection-complete|sign-in-with-saml)(?:\/|$)/;

// Only a New Expensify user would bounce from the Classic sign-in page to the app and back.
const SIGN_IN_PATH = /^\/signin(?:\.php|\/*)$/i;

// The service worker also saves the font maps’ license, which has no extension.
const FILE_PATH = /(?:\.[^/.]+|^\/cmaps\/LICENSE)$/;

// The build answers a missing file with the app shell, so the shell is only a file at its own path
const APP_SHELL_PATH = '/index.html';

let navigationPaths: NavigationPaths | undefined;

function isSharedHost(env: WorkerEnv): boolean {
    return env.SHARED_HOST_ROLE === 'shared';
}

/** Static Assets decodes file names, so an encoded spelling of a name must keep the same owner. */
function isClassicFile(pathname: string): boolean {
    if (CLASSIC_FILES.test(pathname)) {
        return true;
    }
    try {
        return CLASSIC_FILES.test(decodeURIComponent(pathname));
    } catch {
        // A path with a malformed escape has no decoded spelling
        return false;
    }
}

function isReadMethod(request: Request): boolean {
    return request.method === 'GET' || request.method === 'HEAD';
}

function matchesAny(patterns: RegExp[], pathname: string): boolean {
    return patterns.some((pattern) => pattern.test(pathname));
}

/**
 * Returns the experience cookie's value, or null for a missing or unknown value. The first cookie with the exact name counts.
 */
function getExperience(request: Request): Experience | null {
    const experience = EXPERIENCE_COOKIE_PATTERN.exec(request.headers.get('Cookie') ?? '')?.[1]?.trimEnd();
    return experience === EXPERIENCE_COOKIE.VALUES.NEW || experience === EXPERIENCE_COOKIE.VALUES.CLASSIC ? experience : null;
}

/**
 * Classic pages on this host need `document.domain` for their card and bank frames, so they send `?0`.
 * A browser keeps the first choice it made for an origin while related windows stay open, so New Expensify pages here make the same choice.
 */
function setAppHeaders(response: Response, shouldVaryByCookie = true): Response {
    if (isHTMLResponse(response)) {
        response.headers.set('Origin-Agent-Cluster', '?0');
    }
    if (shouldVaryByCookie) {
        setCookieChoice(response.headers);
    }
    return response;
}

/** The same URL serves the other product after the cookie changes, so the browser must ask again instead of reusing this response. */
function setCookieChoice(headers: Headers) {
    headers.append('Vary', 'Cookie');
    if (!headers.has('Cache-Control')) {
        headers.set('Cache-Control', 'no-cache');
    }
}

/**
 * Serves the request when it is for a file of the current or an earlier build, or returns null.
 * A path with a content hash or a version can only be a build file, so a missing one stays a 404, which makes a tab on an old build reload.
 */
async function serveAppFile(request: Request, url: URL, serveApp: ServeApp): Promise<Response | null> {
    if (!isReadMethod(request) || !FILE_PATH.test(url.pathname)) {
        return null;
    }
    const response = await serveApp();
    const isAppShell = isHTMLResponse(response);
    const isMissing = !response.ok && response.status !== 304;
    if ((isMissing && !isBuildOnlyPath(url.pathname)) || (isAppShell && url.pathname !== APP_SHELL_PATH)) {
        await response.body?.cancel();
        return null;
    }
    return response;
}

/** Reads a JSON file of the build. A missing file is answered with the app shell or a 404, which isn't JSON, so reading it throws. */
async function readBuildJSON(serveApp: ServeApp, file: string): Promise<unknown> {
    return (await serveApp(`/${file}`)).json();
}

/**
 * The app-only and shared paths of the build this Worker serves, read from the build's lists once per isolate.
 * A missing, empty or malformed list throws, so the request moves on to the next mode, and a later request reads the lists again.
 */
async function getNavigationPaths(serveApp: ServeApp): Promise<NavigationPaths> {
    if (!navigationPaths) {
        const routeFirstSegments = await readBuildJSON(serveApp, ROUTE_FIRST_SEGMENTS_FILE);
        const sharedRoutes = await readBuildJSON(serveApp, SHARED_ROUTES_FILE);
        if (!isNonEmptyPathSegmentArray(routeFirstSegments) || !isSharedRoutes(sharedRoutes)) {
            throw new Error(`${ROUTE_FIRST_SEGMENTS_FILE} or ${SHARED_ROUTES_FILE} can't be used`);
        }
        navigationPaths = {appOnly: createAppOnlyNavigationPaths(routeFirstSegments, sharedRoutes), shared: createSharedNavigationPaths(sharedRoutes)};
    }
    return navigationPaths;
}

async function fetchClassic(request: Request, isChosenByCookie = false): Promise<Response> {
    let response: Response;
    try {
        // The browser must follow the server's redirects itself, so the Worker passes them on
        response = await fetch(new Request(request, {redirect: 'manual'}));
    } catch {
        // The server may already have processed a form, so retrying the request could submit it twice.
        return new Response(null, {status: 502, headers: {'Cache-Control': 'no-store'}});
    }

    const isRedirect = response.status >= 300 && response.status < 400 && response.headers.has('Location');
    // A copy of a WebSocket upgrade would drop the socket
    if ((!isChosenByCookie && !isRedirect) || response.status === 101) {
        return response;
    }
    const varied = new Response(response.body, response);
    if (isChosenByCookie) {
        setCookieChoice(varied.headers);
    }
    if (isRedirect) {
        // The same URL can serve the other product after the cookie changes, so the browser must not store the redirect
        varied.headers.set('Cache-Control', 'no-store');
    }
    return varied;
}

/**
 * Sends the browser to the same URL on New Expensify's own host. A missing or malformed LEGACY_NEW_ORIGIN throws, so the request moves on to the next mode.
 */
function redirectToNewExpensify(env: WorkerEnv, url: URL): Response {
    // Built from the variable, never from the request's host, which a proxy in front of the Worker can change
    const origin = new URL(env.LEGACY_NEW_ORIGIN ?? '').origin;

    // Without `no-store` a browser would keep the redirect after it gets the cookie
    return new Response(null, {status: 302, headers: {Location: `${origin}${url.pathname}${url.search}`, 'Cache-Control': 'no-store'}});
}

function buildServiceWorkerResponse(script: string): Response {
    // The script depends on the cookie and the configuration, so it is never stored
    return new Response(script, {headers: {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store'}});
}

async function route(request: Request, url: URL, env: WorkerEnv, serveApp: ServeApp): Promise<Routed> {
    const {pathname} = url;
    const experience = getExperience(request);

    // New Expensify only serves reads, and Classic forms must reach Classic
    if (!isReadMethod(request)) {
        return {rule: 'method', response: await fetchClassic(request)};
    }

    // The browser fetches this script again after each page the worker controls, so a Classic user's worker gets a script that removes it
    if (pathname === SERVICE_WORKER_PATH && experience === EXPERIENCE_COOKIE.VALUES.CLASSIC) {
        return {rule: 'classic-cookie', response: setAppHeaders(buildServiceWorkerResponse(SERVICE_WORKER_REMOVAL_SCRIPT))};
    }
    if (isClassicFile(pathname)) {
        return {rule: 'classic-file', response: await fetchClassic(request)};
    }
    const file = await serveAppFile(request, url, serveApp);
    if (file) {
        return {rule: 'app-file', response: setAppHeaders(file, pathname === SERVICE_WORKER_PATH)};
    }

    const {appOnly, shared} = await getNavigationPaths(serveApp);
    if (matchesAny(appOnly, pathname)) {
        // A browser without the cookie keeps using New Expensify on its own host
        if (experience === null && !APP_ENTRY_PATHS.test(pathname)) {
            return {rule: 'no-cookie', response: setAppHeaders(redirectToNewExpensify(env, url))};
        }
        return {rule: 'app-path', response: setAppHeaders(await serveApp())};
    }
    if (!matchesAny(shared, pathname)) {
        const isSignIn = SIGN_IN_PATH.test(pathname);
        const classicRequest = experience === EXPERIENCE_COOKIE.VALUES.NEW && isSignIn ? new Request(`${url.origin}/${url.search}`, request) : request;
        return {rule: 'not-app-route', response: await fetchClassic(classicRequest, isSignIn)};
    }

    // A short-lived token signs the browser into Classic
    if (url.searchParams.has('authToken')) {
        return {rule: 'auth-token', response: await fetchClassic(request)};
    }
    if (experience === EXPERIENCE_COOKIE.VALUES.NEW) {
        return {rule: 'cookie-new', response: setAppHeaders(await serveApp())};
    }
    return {rule: 'default', response: await fetchClassic(request, true)};
}

/**
 * The paths of the pages that are New Expensify's in a browser with its service worker, which only a New Expensify user keeps.
 * Undefined when the build's lists can't be used.
 */
async function getServiceWorkerPagePaths(serveApp: ServeApp): Promise<RegExp[] | undefined> {
    try {
        const {appOnly, shared} = await getNavigationPaths(serveApp);
        return [...appOnly, ...shared];
    } catch {
        // The worker must be removed even without the lists
        return undefined;
    }
}

async function routeInEmergency(request: Request, url: URL, env: WorkerEnv, serveApp: ServeApp, isRoutingEnabled: boolean): Promise<Response> {
    const {pathname} = url;

    if (isReadMethod(request) && pathname === SERVICE_WORKER_PATH) {
        // Routing is on and failed for this request. A browser keeps its installed worker when it can't fetch the script.
        if (isRoutingEnabled) {
            return new Response(null, {status: 503, headers: {'Cache-Control': 'no-store'}});
        }

        // A redirected service worker script is rejected by the browser, so the installed worker gets a script that removes it
        return buildServiceWorkerResponse(buildServiceWorkerKillScript(APP_ENTRY_PATHS, await getServiceWorkerPagePaths(serveApp)));
    }
    if (!isReadMethod(request) || isClassicFile(pathname)) {
        return fetchClassic(request);
    }
    const file = await serveAppFile(request, url, serveApp);
    await file?.body?.cancel();
    if (file || matchesAny((await getNavigationPaths(serveApp)).appOnly, pathname)) {
        return redirectToNewExpensify(env, url);
    }
    return fetchClassic(request);
}

function getErrorName(error: unknown): string {
    return error instanceof Error ? error.name : 'Error';
}

async function handleSharedHostRequest(request: Request, env: WorkerEnv, ctx: ExecutionContext, serveApp: ServeApp): Promise<Response> {
    // An exception outside the handlers below falls through to the server behind this host instead of failing the request
    ctx.passThroughOnException();
    const url = new URL(request.url);
    let error: unknown;

    // One line per request. The query and cookies can hold credentials, and deeper paths can hold email addresses, so only the first segment is logged.
    const log = (mode: string, rule: string, status: number) => {
        console.log({mode, rule, method: request.method, path: getLoggedPath(url.pathname), status, ...(error === undefined ? {} : {errorName: getErrorName(error)})});
    };

    const isRoutingEnabled = env.SHARED_HOST_ROUTING === 'enabled';
    if (isRoutingEnabled) {
        try {
            const {rule, response} = await route(request, url, env, serveApp);
            log('routing', rule, response.status);
            return response;
        } catch (routingError) {
            error = routingError;
        }
    }

    try {
        const response = await routeInEmergency(request, url, env, serveApp, isRoutingEnabled);
        log('emergency', 'emergency', response.status);
        return response;
    } catch (emergencyError) {
        error ??= emergencyError;
    }

    const response = await fetchClassic(request);
    log('pass-through', 'error', response.status);
    return response;
}

export default handleSharedHostRequest;
export {isSharedHost};
