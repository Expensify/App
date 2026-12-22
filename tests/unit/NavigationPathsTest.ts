/** Keeps the service worker's path classes in sync with New Expensify's routes and away from Expensify Classic's pages. */
import getRouteFirstSegments, {getRootDynamicRoutePaths, getRoutePatterns, getTopLevelRoutes} from '@libs/getRouteFirstSegments';
import isAppPathOnSharedProductHost from '@libs/isAppPathOnSharedProductHost';
import findFocusedRouteWithOnyxTabGuard from '@libs/Navigation/helpers/findFocusedRouteWithOnyxTabGuard';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';
import oldRoutes from '@libs/Navigation/linkingConfig/OldRoutes';
import {createAppOnlyNavigationPaths, createSharedNavigationPaths, SIGN_OUT_NAVIGATION_PATHS} from '@libs/NavigationPaths';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {readFileSync} from 'fs';
import {resolve} from 'path';

import navigationPathsFixture from './navigationPaths.fixture.json';

type PathClass = 'appOnly' | 'shared' | 'none';

// Owners in the experience router's cases file. The worker leaves Classic paths to the network, so they have no path class.
const PATH_CLASS_BY_OWNER: Record<string, PathClass> = {
    app: 'appOnly',
    shared: 'shared',
    classic: 'none',
};

const EXAMPLE_PARAM = '123';
const SHARED_EXAMPLES = ['/', '/inbox', '/home', '/settings', '/travel', '/statements/202501', '/v/1/abc', '/u/1/abc'];

// Pages Expensify Classic serves at the root of its host that a New Expensify route is most likely to share a name or a first segment with.
// The experience router checks every Classic page against the same patterns.
// `concierge` is left out, because only the directory `/concierge/` is Classic's.
// cspell:disable
const CLASSIC_PAGES = [
    'accessibility',
    'accountants',
    'activate',
    'admin',
    'admin_policies',
    'analytics',
    'api',
    'approve',
    'beta',
    'card',
    'case',
    'chart',
    'chat',
    'connections',
    'customers',
    'dashboard',
    'domain_members',
    'expenses',
    'fees',
    'help',
    'home',
    'inbox',
    'index',
    'invoice',
    'invoices',
    'invoicing',
    'join',
    'mobile',
    'notifications',
    'partners',
    'plans',
    'policy',
    'press',
    'price',
    'pricing',
    'privacy',
    'receipts',
    'report',
    'reports',
    'secure',
    'settings',
    'setup',
    'signin',
    'signout',
    'signup',
    'statement',
    'statements',
    'terms',
    'travel',
    'trips',
    'u',
    'unlimited',
    'upgrade',
    'user',
    'v',
    'xero',
];
// cspell:enable

// jest.config.js sets the shared routes to the development copy
const APP_ONLY_NAVIGATION_PATHS = createAppOnlyNavigationPaths(getRouteFirstSegments(), __SHARED_ROUTES__);
const SHARED_NAVIGATION_PATHS = createSharedNavigationPaths(__SHARED_ROUTES__);

function classify(pathAndSearch: string): PathClass {
    const isAppOnly = APP_ONLY_NAVIGATION_PATHS.some((pattern) => pattern.test(pathAndSearch));
    const isShared = SHARED_NAVIGATION_PATHS.some((pattern) => pattern.test(pathAndSearch));
    if (isAppOnly && isShared) {
        throw new Error(`${pathAndSearch} matches both app-only and shared paths`);
    }
    if (isAppOnly) {
        return 'appOnly';
    }
    return isShared ? 'shared' : 'none';
}

/** Expands a route pattern into example URLs, covering each optional parameter with and without a value and every money request action. */
function getExampleURLs(pattern: string): string[] {
    return pattern
        .split('/')
        .filter(Boolean)
        .reduce<string[][]>(
            (paths, segment, index) => {
                let values: Array<string | undefined> = [segment];
                if (segment === '*') {
                    values = [index === 0 ? CONST.IOU.ACTION.CREATE : EXAMPLE_PARAM];
                }
                if (segment.startsWith(':')) {
                    values = index === 0 && segment === ':action' ? Object.values(CONST.IOU.ACTION) : [EXAMPLE_PARAM];
                }
                if (segment.endsWith('?')) {
                    values = [EXAMPLE_PARAM, undefined];
                }
                return paths.flatMap((path) => values.map((value) => (value === undefined ? path : [...path, value])));
            },
            [[]],
        )
        .map((segments) => `/${segments.join('/')}`);
}

const rootDynamicSuffixes = getRootDynamicRoutePaths();

// The dynamic routes that open from the root are checked under every shared path in their own test
const routePatterns = getRoutePatterns().filter((pattern) => pattern !== '*' && !rootDynamicSuffixes.includes(pattern));

describe('NavigationPaths', () => {
    it('has no imports', () => {
        // Given the source of the path classes, which the experience router runs on its own
        const source = readFileSync(resolve(__dirname, '../../src/libs/NavigationPaths.ts'), 'utf8');

        // When it is searched for import statements, dynamic imports and requires
        const imports = source.match(/^\s*import\b|^\s*export\b[^;]*\bfrom\b|\bimport\(|\brequire\(/gm);

        // Then there are none, because the file has to run without the rest of the app
        expect(imports).toBeNull();
    });

    it.each([
        '/',
        '/?utm_source=x',
        '/inbox',
        '/inbox/',
        '/inbox?authToken=t&email=e',
        '/settings',
        '/settings/',
        '/settings/?x=1',
        '/home',
        '/travel',
        '/statements/202501',
        '/v/1/abc',
        '/u/1/abc/',
    ])("treats '%s' as a path both products serve", (path) => {
        // Given a path that opens New Expensify or Expensify Classic depending on the user's experience cookie
        // When the service worker classifies it
        const pathClass = classify(path);

        // Then it goes to the network first, so the router can pick the product, and the saved app is only a fallback offline
        expect(pathClass).toBe('shared');
    });

    it.each([
        '/r/123',
        '/settings/profile',
        '/transition?x=1',
        '/index.html',
        '/index.html?appUpdateRequired=true',
        '/Home',
        '/home/verify-account',
        '/inbox/keyboard-shortcuts',
        '/travel/upgrade/workspace/confirmation',
        '/statements/202501/keyboard-shortcuts',
        '/v/1/abc/keyboard-shortcuts',
        '/policy/1',
        '/policy/1/copy-settings',
        '/reports/reject',
        '/reports/reject/1',
        '/flag/1/2',
        '/merge/1',
        '/referral/x',
        '/home-page',
        '/a/1/avatar',
        '/avatar/1',
        '/task-details',
        '/keyboard-shortcuts',
        '/two-factor-auth/verify',
        '/add-payment-card',
        '/auto-submit',
        '/concierge',
        '/concierge?x=1',
    ])("treats '%s' as a New Expensify path", (path) => {
        // Given a path only New Expensify serves
        // When the service worker classifies it
        const pathClass = classify(path);

        // Then the saved app opens it right away, also offline, because no Classic page can be behind it
        expect(pathClass).toBe('appOnly');
    });

    it.each([
        '/reports',
        '/reports/',
        '/reports//',
        '/signin',
        '/signin/',
        '/signout/',
        '/terms',
        '/policy?param=1',
        '/policy/',
        '/policy/?x=1',
        '/index',
        '/index/',
        '/index?x=1',
        '/concierge/',
        '/concierge/js/app.js',
        '/statements',
        '/Inbox',
        '/SETTINGS',
        '/api/OpenApp',
        '/v/1/abc/primary',
        '/v/1/abc./primary',
        '/v/1/abc/primary?x=1',
    ])("leaves '%s' to the browser", (path) => {
        // Given a path served by Expensify Classic or the backend, or a different spelling of a New Expensify path
        // When the service worker classifies it
        const pathClass = classify(path);

        // Then the worker doesn't handle it, so the request reaches the server exactly as without a worker
        expect(pathClass).toBe('none');
    });

    it('gives a shared route without patterns of its own the default shape', () => {
        // Given a New Expensify route that Expensify Classic also serves, and that no pattern describes
        const sharedRoutes = {shared: ['feature'], classicPages: [], classicPrefixes: []};
        const appOnlyPaths = createAppOnlyNavigationPaths(['r', 'feature'], sharedRoutes);
        const sharedPaths = createSharedNavigationPaths(sharedRoutes);

        // When its paths are classified
        const pathClasses = ['/feature', '/feature/', '/feature?x=1', '/feature/x', '/r/1'].map((path) => ({
            isAppOnly: appOnlyPaths.some((pattern) => pattern.test(path)),
            isShared: sharedPaths.some((pattern) => pattern.test(path)),
        }));

        // Then both products serve its exact path, and New Expensify serves the deeper paths under it
        expect(pathClasses).toEqual([
            {isAppOnly: false, isShared: true},
            {isAppOnly: false, isShared: true},
            {isAppOnly: false, isShared: true},
            {isAppOnly: true, isShared: false},
            {isAppOnly: true, isShared: false},
        ]);
    });

    it('leaves the exact path of a Classic page to Classic when New Expensify only has routes under it', () => {
        // Given a Classic page whose name starts New Expensify routes, none of which is the page's own path
        const sharedRoutes = {shared: [], classicPages: ['feature'], classicPrefixes: []};
        const appOnlyPaths = createAppOnlyNavigationPaths(['r', 'feature'], sharedRoutes);
        const sharedPaths = createSharedNavigationPaths(sharedRoutes);

        // When its paths are classified
        const pathClasses = ['/feature', '/feature/', '/feature?x=1', '/feature/x', '/feature/x/y'].map((path) => ({
            isAppOnly: appOnlyPaths.some((pattern) => pattern.test(path)),
            isShared: sharedPaths.some((pattern) => pattern.test(path)),
        }));

        // Then the exact path has no class, so it stays with Classic, and New Expensify serves the deeper paths
        expect(pathClasses).toEqual([
            {isAppOnly: false, isShared: false},
            {isAppOnly: false, isShared: false},
            {isAppOnly: false, isShared: false},
            {isAppOnly: true, isShared: false},
            {isAppOnly: true, isShared: false},
        ]);
    });

    it('leaves every path under a Classic prefix to Classic', () => {
        // Given a name under which Classic serves every path, and which also starts a New Expensify route
        const sharedRoutes = {shared: ['inbox'], classicPages: [], classicPrefixes: ['feature']};
        const appOnlyPaths = createAppOnlyNavigationPaths(['r', 'feature'], sharedRoutes);
        const sharedPaths = createSharedNavigationPaths(sharedRoutes);

        // When its paths are classified
        const classifiedPaths = ['/feature', '/feature/', '/feature/x', '/feature/x/y'].filter((path) => [...appOnlyPaths, ...sharedPaths].some((pattern) => pattern.test(path)));

        // Then none has a class, so each one stays with Classic
        expect(classifiedPaths).toEqual([]);
    });

    it.each(['/concierge/', '/statements/202501', '/u/1/abc', '/v/1/abc'])("keeps '%s' away from New Expensify when the shared routes lack its route", (path) => {
        // Given shared routes without the routes that have patterns of their own
        const appOnlyPaths = createAppOnlyNavigationPaths(['r', 'concierge', 'statements', 'u', 'v'], {shared: ['inbox'], classicPages: [], classicPrefixes: []});

        // When a path that Expensify Classic serves under one of those routes is classified
        const isAppOnly = appOnlyPaths.some((pattern) => pattern.test(path));

        // Then it is not app-only, because the patterns describe those routes whatever the shared routes hold
        expect(isAppOnly).toBe(false);
    });

    it.each(CLASSIC_PAGES)("never opens New Expensify for the Expensify Classic page '/%s'", (page) => {
        // Given an Expensify Classic page, with and without a query and a trailing slash
        // When the service worker classifies it
        const pathClasses = [`/${page}`, `/${page}?x=1`, `/${page}/`].map(classify);

        // Then none is app-only, because an app-only Classic page would be unreachable for every user with the worker
        expect(pathClasses).not.toContain('appOnly');
    });

    it.each(Object.entries(navigationPathsFixture.paths))("classifies '%s' like the experience router's '%s' owner", (path, owner) => {
        // Given a path and its owner from the cases file the experience router also tests
        // When the service worker classifies it
        const pathClass = classify(path);

        // Then both agree on which product serves it
        expect(pathClass).toBe(PATH_CLASS_BY_OWNER[owner]);
    });

    it.each([
        '/signout',
        '/signout/',
        '/signout//',
        '/SignOut',
        '/signout?clean=true',
        '/signout?resetSession=true',
        '/signout?shouldStartSignIn=1&email=a',
        '/signout.php',
        '/signout.PHP',
        '/signout.php?clean=true',
    ])("recognizes '%s' as signing out of Expensify Classic", (path) => {
        // Given a navigation that signs out of Expensify Classic, in any spelling the experience router sends to Classic's sign-out page
        // When the service worker checks it
        const isSignOut = SIGN_OUT_NAVIGATION_PATHS.some((pattern) => pattern.test(path));

        // Then it is recognized, so the previous user's saved media is cleared
        expect(isSignOut).toBe(true);
    });

    it.each([
        '/authentication/saml/logoutCallback',
        '/authentication/saml/logoutCallback?domain=a.com',
        '/authentication/saml/logoutCallback.php',
        '/authentication/saml/logoutCallback.php?x=1',
        '/authentication/saml/logoutCallback/',
        // cspell:disable-next-line
        '/authentication/saml/logoutcallback',
    ])("recognizes the SAML sign-out callback '%s'", (path) => {
        // Given the callback a SAML provider opens after signing the user out, with or without the file extension, in any spelling
        // When the service worker checks it
        const isSignOut = SIGN_OUT_NAVIGATION_PATHS.some((pattern) => pattern.test(path));

        // Then it counts as signing out, like Classic's own sign-out page
        expect(isSignOut).toBe(true);
    });

    // cspell:disable-next-line
    it.each(['/signouts', '/signout-x', '/signout.phpx', '/signout.php/', '/signin', '/authentication/saml/logoutCallbackx'])("does not treat '%s' as signing out", (path) => {
        // Given a path that only resembles a sign-out page
        // When the service worker checks it
        const isSignOut = SIGN_OUT_NAVIGATION_PATHS.some((pattern) => pattern.test(path));

        // Then it doesn't count, so saved media isn't cleared for an unrelated page
        expect(isSignOut).toBe(false);
    });

    it('lists only the routes that can start a URL', () => {
        // Given a route, a dynamic route that needs a parent screen and a tab of a dynamic route
        const nestedDynamicPath = DYNAMIC_ROUTES.VERIFY_ACCOUNT.path;
        const dynamicTabPath = `${DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DISTANCE.path}/${CONST.TAB_REQUEST.DISTANCE_MAP}`;

        // When the route patterns the path classes are built from are read
        const patterns = getRoutePatterns();

        // Then only the route is listed, because the other two never open at the root, and their first segments would wrongly become app-only
        expect(patterns).toContain(ROUTES.REPORT_WITH_ID.route);
        expect(patterns).not.toContain(nestedDynamicPath);
        expect(patterns).not.toContain(dynamicTabPath);

        // And a route stays listed when it only starts like a dynamic route that needs a parent screen, as the profile avatar starts like the agent's avatar
        expect(patterns).toContain(DYNAMIC_ROUTES.PROFILE_AVATAR.path);
    });

    it('lists as top-level routes only the first segments that are a whole route path', () => {
        // Given the routes of New Expensify, where `settings` is a route and `policy` and `reports` only start longer routes

        // When the top-level routes are read
        const topLevelRoutes = getTopLevelRoutes();

        // Then a route that is a single segment is listed, and a segment that only starts longer routes is not
        expect(topLevelRoutes).toContain('settings');
        expect(topLevelRoutes).toContain('inbox');
        expect(topLevelRoutes).not.toContain('policy');
        expect(topLevelRoutes).not.toContain('reports');
    });

    it('classifies every New Expensify route', () => {
        // Given every path New Expensify parses, with example parameter values
        const urls = routePatterns.flatMap(getExampleURLs);

        // When each one is classified
        const unclassified = urls
            .filter((url) => classify(url) === 'none')
            .map((url) => `${url} has no path class. Its first segment is an Expensify Classic page or not a plain name, so add an app-only pattern for it to src/libs/NavigationPaths.ts`);

        // Then each one opens New Expensify offline. A route whose first segment is also a Classic page needs its own app-only pattern, or it only works online.
        expect(unclassified).toEqual([]);
    });

    it('classifies every old route New Expensify redirects', () => {
        // Given every old path New Expensify still redirects, with example parameter values
        const urls = Object.keys(oldRoutes).flatMap(getExampleURLs);

        // When each one is classified
        const unclassified = urls.filter((url) => classify(url) === 'none');

        // Then old links saved by users keep opening New Expensify offline
        expect(unclassified).toEqual([]);
    });

    it.each(rootDynamicSuffixes.flatMap(getExampleURLs))("opens New Expensify for the dynamic route '%s' at the root and under every shared path", (suffixURL) => {
        // Given a dynamic route that New Expensify opens on top of any screen
        const urls = SHARED_EXAMPLES.map((sharedPath) => `${sharedPath === '/' ? '' : sharedPath}${suffixURL}`);

        // When it is classified after the root and after every shared path
        const urlsOutsideApp = urls.filter((url) => classify(url) !== 'appOnly');

        // Then it is app-only wherever it is appended, and New Expensify renders it at the root
        expect(urlsOutsideApp).toEqual([]);
        expect(findFocusedRouteWithOnyxTabGuard(getStateFromPath(suffixURL))?.name).not.toBe(SCREENS.NOT_FOUND);
    });

    describe('isAppPathOnSharedProductHost', () => {
        const EXPERIENCES = [CONST.EXPERIENCE_COOKIE.VALUES.NEW, CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC, undefined, '', 'NEW', 'unknown'];

        it.each(['/r/123', '/settings/profile', '/concierge', '/index.html'])("serves New Expensify on the app-only path '%s' for any experience", (path) => {
            // Given an app-only path
            // When it is checked with every experience cookie value
            const results = EXPERIENCES.map((experience) => isAppPathOnSharedProductHost(path, experience));

            // Then the host serves New Expensify regardless of the cookie
            expect(results.every(Boolean)).toBe(true);
        });

        it.each(SHARED_EXAMPLES)("serves New Expensify on the shared path '%s' only for the new experience", (path) => {
            // Given a shared path
            // When it is checked with every experience cookie value
            const results = EXPERIENCES.map((experience) => isAppPathOnSharedProductHost(path, experience));

            // Then only the `new` value opens New Expensify, and a missing or unknown value opens Expensify Classic
            expect(results).toEqual(EXPERIENCES.map((experience) => experience === CONST.EXPERIENCE_COOKIE.VALUES.NEW));
        });

        it.each(['/reports', '/signin', '/policy/', '/concierge/', '/Inbox'])("never serves New Expensify on the Expensify Classic path '%s'", (path) => {
            // Given a path that belongs to Expensify Classic
            // When it is checked with every experience cookie value
            const results = EXPERIENCES.map((experience) => isAppPathOnSharedProductHost(path, experience));

            // Then the host never serves New Expensify on it
            expect(results.some(Boolean)).toBe(false);
        });
    });

    it.each(['/r', '/e', '/a', '/new', '/domain', '/pay', '/setting', '/travel', '/home'])("ends '%s' at a segment boundary", (prefix) => {
        // Given paths that extend a New Expensify first segment, as some Classic page names do
        // When they are classified
        const pathClasses = [`${prefix}x`, `${prefix}_x`].map(classify);

        // Then they aren't app-only, because a pattern matches whole segments only
        expect(pathClasses).not.toContain('appOnly');
    });
});
