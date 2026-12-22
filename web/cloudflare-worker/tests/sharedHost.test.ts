/** Runs the Worker with the shared host role against a stand-in for the server behind the host, which answers as Classic. */
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFileSync, writeFileSync} from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {after, before, describe, test} from 'node:test';
import vm from 'node:vm';

import createWorkerHarness, {FAKE_WEB_BUILD} from './createWorkerHarness.ts';

type ClassicEcho = {
    product: 'classic';
    method: string;
    url: string;
    host: string;
    cookie: string | null;
    body: string;
};

type Server = ReturnType<typeof createWorkerHarness>['server'];

const NAVIGATION_HEADERS = {'MF-Sec-Fetch-Mode': 'navigate'};
const HASHED_BUNDLE_PATH = '/main-0123456789abcdef.bundle.js';
const ROUTE_FIRST_SEGMENTS_FILE = 'routeFirstSegments.json';
const SHARED_ROUTES_FILE = 'sharedRoutes.json';
const FIXTURE_PATH = path.resolve(import.meta.dirname, '../../../tests/unit/navigationPaths.fixture.json');
const RSBUILD_CONFIG_PATH = path.resolve(import.meta.dirname, '../../../config/rsbuild/rsbuild.common.ts');

const SHARED_HOST = {SHARED_HOST_ROLE: 'shared', SHARED_HOST_ROUTING: 'enabled', LEGACY_NEW_ORIGIN: 'https://new.expensify.com'};

// The shared host environments in wrangler.jsonc set the role and the origin, and leave routing off
const ROUTING_ENABLED = {SHARED_HOST_ROUTING: 'enabled'};

// Pages a browser can have open on the host: one only New Expensify serves, one both products serve, and one only Classic serves
const OPEN_PAGES = ['https://expensify.com/r/123', 'https://expensify.com/inbox', 'https://expensify.com/reports?param=1', 'https://expensify.com/transition?shortLivedAuthToken=used'];

// The URLs the open pages reload with: a page opened on an entry path drops its query, which can hold a used sign-in token
const RELOADED_PAGES = new Map(OPEN_PAGES.map((url) => [url, url.replace('/transition?shortLivedAuthToken=used', '/transition')]));

const CLASSIC_HEADERS = {'Content-Type': 'application/json', 'X-Classic': '1'};

/** A request with this query parameter is answered with that status and the cookies and headers below, as a Classic sign-in or sign-out would. */
const CLASSIC_STATUS_PARAM = 'classicStatus';
// The date has a comma, which would split the cookie if the two were joined into one header
const CLASSIC_COOKIES = ['authToken=token; Expires=Fri, 01 Jan 2027 00:00:00 GMT; Path=/; Secure; HttpOnly', 'experience=classic; Domain=.expensify.com; Path=/; Max-Age=31536000'];
const CLASSIC_CACHE_CONTROL = 'private, max-age=60';
const EXTERNAL_REDIRECT = 'https://idp.example.com/sso?RelayState=https%3A%2F%2Fexpensify.com%2Finbox';

/** Requests for every rule that sends one to the server behind the host. */
const CLASSIC_REQUESTS = [
    ['POST', '/inbox', 'experience=new'],
    ['GET', '/robots.txt', 'experience=new'],
    ['GET', '/partners/x', 'experience=new'],
    ['GET', '/inbox?authToken=x', 'experience=new'],
    ['GET', '/signin', 'experience=new'],
    ['GET', '/inbox', 'experience=classic'],
    ['GET', '/inbox', ''],
] as const;

/** Answers every request as Classic would, describing what it received. */
const classicServer = http.createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
        chunks.push(chunk as Buffer);
    }
    const echo: ClassicEcho = {
        product: 'classic',
        method: request.method ?? '',
        url: request.url ?? '',
        host: request.headers.host ?? '',
        cookie: request.headers.cookie ?? null,
        body: Buffer.concat(chunks).toString(),
    };
    const status = Number(new URL(echo.url, 'http://classic').searchParams.get(CLASSIC_STATUS_PARAM) ?? 0);
    if (status) {
        response.writeHead(status, {...CLASSIC_HEADERS, 'Set-Cookie': CLASSIC_COOKIES, 'Cache-Control': CLASSIC_CACHE_CONTROL, ...(status === 302 ? {Location: EXTERNAL_REDIRECT} : {})});
    } else {
        response.writeHead(200, CLASSIC_HEADERS);
    }
    response.end(request.method === 'HEAD' ? undefined : JSON.stringify(echo));
});
let classicOrigin: string;

// The harness sends the Worker's requests to the server behind the host through Node's fetch, which follows redirects.
// The Workers runtime follows a redirect itself when the Worker asks for that, so Node hands every redirect back to it.
// The harness passes a Request as the options, whose fields are getters that a spread would drop.
const nodeFetch = globalThis.fetch;
const fetchWithoutFollowing: typeof fetch = (input, init) =>
    nodeFetch(input, init && new Proxy(init, {get: (target, key) => (key === 'redirect' ? 'manual' : (Reflect.get(target, key, target) as unknown))}));

before(async () => {
    globalThis.fetch = fetchWithoutFollowing;
    classicServer.listen(0, '127.0.0.1');
    await once(classicServer, 'listening');
    const address = classicServer.address();
    assert.ok(address && typeof address !== 'string');
    classicOrigin = `http://127.0.0.1:${address.port}`;
});

after(async () => {
    globalThis.fetch = nodeFetch;
    await new Promise<void>((resolve) => classicServer.close(() => resolve()));
});

/**
 * Starts a Worker for the duration of the enclosing suite.
 */
function useWorker(...args: Parameters<typeof createWorkerHarness>) {
    const {server, assetsDir, cleanup, addPreviousBuildFiles} = createWorkerHarness(...args);
    before(async () => {
        await server.listen();
    });
    after(async () => {
        await cleanup();
    });

    // The Worker sees the stand-in's host, so its requests to the server behind the host reach the stand-in
    return {
        assetsDir,
        addPreviousBuildFiles,
        fetch: (pathAndQuery: string, init?: RequestInit) => (server as Server).fetch(`${classicOrigin}${pathAndQuery}`, {redirect: 'manual', ...init} as Parameters<Server['fetch']>[1]),
    };
}

async function readClassicEcho(response: Response): Promise<ClassicEcho> {
    assert.equal(response.headers.get('X-Classic'), '1', 'Expected the response to come from Classic');
    return (await response.json()) as ClassicEcho;
}

function assertFromApp(response: Response, message = 'Expected a successful response from New Expensify') {
    assert.equal(response.headers.get('X-Classic'), null, message);
    assert.equal(response.status, 200, message);
}

function variesOnCookie(response: Response): boolean {
    return (response.headers.get('Vary') ?? '').split(',').some((name) => name.trim().toLowerCase() === 'cookie');
}

/**
 * Installs and activates a service worker script the way a browser does, with stand-ins for the worker's globals.
 *
 * @returns the calls the script made, in order, once activation has finished
 */
async function activateServiceWorker(script: string, cacheError?: Error): Promise<string[]> {
    const calls: string[] = [];
    const listeners: Record<string, (event?: {waitUntil: (work: Promise<unknown>) => void}) => void> = {};
    const callCache = (name: string) => (cacheName: string) => {
        calls.push(`${name} ${cacheName}`);
        return cacheError ? Promise.reject(cacheError) : Promise.resolve(true);
    };
    const workerScope = {
        addEventListener: (type: string, listener: (typeof listeners)[string]) => {
            listeners[type] = listener;
        },
        skipWaiting: () => calls.push('skipWaiting'),
        registration: {
            unregister: () => {
                calls.push('unregister');
                return Promise.resolve(true);
            },
        },
        clients: {
            matchAll: (options: {type: string}) => {
                calls.push(`matchAll ${options.type}`);
                const navigate = (url: string) => {
                    calls.push(`navigate ${url}`);
                    return Promise.resolve(null);
                };
                return Promise.resolve(OPEN_PAGES.map((url) => ({url, navigate})));
            },
        },
    };
    const cacheStorage = {
        open: callCache('open'),
        delete: callCache('delete'),
        keys: () => {
            calls.push('keys');
            return cacheError ? Promise.reject(cacheError) : Promise.resolve(['user-media', 'workbox-precache']);
        },
    };
    vm.runInNewContext(script, {self: workerScope, caches: cacheStorage, URL});
    listeners.install?.();
    const activations: Array<Promise<unknown>> = [];
    listeners.activate?.({waitUntil: (work) => activations.push(work)});
    assert.equal(activations.length, 1);
    await activations.at(0);
    return calls;
}

/** The build's files that the service worker saves when it installs, read with the build's own exclusion list. */
function getPrecachedFiles(): string[] {
    const source = readFileSync(RSBUILD_CONFIG_PATH, 'utf8');
    const excludeList = /new InjectManifest\(\{[\s\S]*?exclude: \[([^\]]+)\]/.exec(source)?.[1];
    assert.ok(excludeList, `Expected the InjectManifest exclude list in ${RSBUILD_CONFIG_PATH}`);
    const exclude = excludeList.split(/,\s*(?=\/)/).map((literal) => {
        const [, pattern, flags] = /^\/(.*)\/([a-z]*)$/.exec(literal.trim()) ?? [];
        return new RegExp(pattern ?? '', flags);
    });

    // The service worker is not in its own manifest, and Storybook is added to the build after the service worker is made
    return Object.keys(FAKE_WEB_BUILD).filter((file) => file !== 'service-worker.js' && !file.startsWith('docs/') && !exclude.some((pattern) => pattern.test(file)));
}

describe('shared host in production', () => {
    const worker = useWorker('shared-production', {vars: ROUTING_ENABLED});

    test('serves a shared page from New Expensify for the new cookie, varying on the cookie', async () => {
        // Given a shared page with the New Expensify cookie
        // When the browser opens its inbox
        const response = await worker.fetch('/inbox', {headers: {...NAVIGATION_HEADERS, Cookie: 'experience=new'}});

        // Then New Expensify serves the page and marks the response as cookie-dependent
        assertFromApp(response);
        assert.match(await response.text(), /New Expensify fixture/);
        assert.ok(variesOnCookie(response));
        assert.equal(response.headers.get('Cache-Control'), 'no-cache');
        assert.equal(response.headers.get('Origin-Agent-Cluster'), '?0');
        assert.match(response.headers.get('Content-Security-Policy') ?? '', /^default-src 'self'/);
    });

    test('serves a New Expensify page for any cookie, varying on the cookie', async () => {
        // Given navigation requests with both supported product cookies
        for (const cookie of ['experience=new', 'experience=classic']) {
            // When the Worker handles the report link
            const response = await worker.fetch('/r/123', {headers: {...NAVIGATION_HEADERS, Cookie: cookie}});

            // Then the report opens in New Expensify for either cookie
            assertFromApp(response, cookie);
            assert.match(await response.text(), /New Expensify fixture/, cookie);
            assert.ok(variesOnCookie(response), cookie);
            assert.equal(response.headers.get('Origin-Agent-Cluster'), '?0', cookie);
        }
    });

    test('uses the first complete experience cookie', async () => {
        // Given extra spaces, similar names and multiple values for the same name
        for (const cookie of ['experience; experience=new', 'experience=new; experience=classic', 'other=1;  experience=new  ; other=2']) {
            // When the user opens a shared page
            const response = await worker.fetch('/inbox', {headers: {Cookie: cookie}});

            // Then the first complete experience cookie selects New Expensify
            assertFromApp(response, cookie);
        }
    });

    test('ignores similar names and treats an unknown first value as missing', async () => {
        // Given cookies without an exact name and supported first value
        for (const cookie of ['other-experience=new', 'experience="new"', 'experience=invalid; experience=new', 'experience= new', 'experience =new']) {
            // When the user opens an app link
            const response = await worker.fetch('/r/123', {headers: {Cookie: cookie}});

            // Then the browser is treated as one without the cookie
            assert.equal(response.status, 302, cookie);
        }
    });

    test('sends a missing file without a content hash to the server behind the host, even when a previous build has it', async () => {
        // Given a file without a content hash that only a previous build has
        const path = 'receipts/previous.jpg';
        await worker.addPreviousBuildFiles([{path, contents: 'previous file', contentType: 'image/jpeg'}]);

        // When a page requests it
        const echo = await readClassicEcho(await worker.fetch(`/${path}`));

        // Then Classic answers, so its files don't wait for the previous builds and can't be replaced by them
        assert.equal(echo.url, `/${path}`);
    });

    test('serves a file named after a version from a previous build', async () => {
        // Given a CanvasKit binary of an earlier version, which only a previous build has
        const path = 'canvaskit-0.40.0.wasm';
        await worker.addPreviousBuildFiles([{path, contents: 'previous binary', contentType: 'application/wasm'}]);

        // When a tab running that build requests it
        const response = await worker.fetch(`/${path}`);

        // Then the previous build answers, because the tab's code only works with its own version of the binary
        assertFromApp(response);
        assert.equal(await response.text(), 'previous binary');
    });

    test('revalidates missing files on cookie-dependent app paths', async () => {
        // Given a file request under a route that depends on the product cookie
        const url = '/r/123/receipt.pdf';

        // When the app has no matching file
        const response = await worker.fetch(url, {headers: {Cookie: 'experience=new'}});

        // Then the browser must not reuse the app error for another product
        assert.equal(response.status, 404);
        assert.ok(variesOnCookie(response));
    });

    test('answers a missing file that has a content hash or a version with 404', async () => {
        // Given a bundle and a CanvasKit binary that no build has
        for (const path of ['/main-fedcba9876543210.bundle.js', '/canvaskit-0.39.0.wasm']) {
            for (const cookie of ['', 'experience=classic', 'experience=new']) {
                // When a tab running an earlier build requests it
                const response = await worker.fetch(path, {headers: cookie ? {Cookie: cookie} : {}});

                // Then the tab gets New Expensify's 404 and not a page from the server behind the host
                assert.equal(response.status, 404, `${path} ${cookie}`);
                assert.equal(response.headers.get('X-Classic'), null, `${path} ${cookie}`);
                assert.equal(response.headers.get('Cache-Control'), 'no-store', `${path} ${cookie}`);
            }
        }
    });

    test('keeps a missing bundle out of the app shell during navigation', async () => {
        // Given a bundle that no build has
        const path = '/main-fedcba9876543210.bundle.js';

        // When a browser opens the bundle directly
        const response = await worker.fetch(path, {headers: NAVIGATION_HEADERS});

        // Then the missing file stays a 404 even when the browser accepts HTML
        assert.equal(response.status, 404);
        assert.equal(response.headers.get('X-Classic'), null);
    });

    test('serves files without varying on the cookie', async () => {
        // Given a bundle with a content hash
        // When the Worker serves the bundle
        const response = await worker.fetch(HASHED_BUNDLE_PATH);

        // Then the file remains cacheable without a cookie-specific response variant
        assertFromApp(response);
        assert.equal(await response.text(), 'window.fixtureBundle = true;');
        assert.equal(variesOnCookie(response), false);
        assert.equal(response.headers.get('Origin-Agent-Cluster'), null);
        assert.equal(response.headers.get('Cache-Control'), 'public, max-age=31536000, immutable');
    });

    test("serves a file's Brotli twin as it is", async () => {
        // Given a bundle request that accepts Brotli and includes the New Expensify cookie
        // When the Worker serves the compressed twin
        const response = await worker.fetch(HASHED_BUNDLE_PATH, {headers: {'Accept-Encoding': 'br', Cookie: 'experience=new'}});

        // Then it preserves the compressed-file response expected by the browser
        assertFromApp(response);
        assert.equal(response.headers.get('mf-content-encoding'), 'br');
        assert.equal(await response.text(), 'window.fixtureBundle = true;');
    });

    test('answers revalidation of a file with 304', async () => {
        // Given a file whose current entity tag was previously observed
        // When the browser revalidates that file with the same tag
        const etag = (await worker.fetch('/version.json', {method: 'HEAD'})).headers.get('ETag') ?? '';
        const response = await worker.fetch('/version.json', {headers: {'If-None-Match': etag}});

        // Then the Worker returns 304 so unchanged content is not transferred again
        assert.equal(response.status, 304);
    });

    test('gives the app shell file the agent cluster header without varying on the cookie', async () => {
        // Given a request for the app shell
        // When the Worker serves the shell without a cookie
        const response = await worker.fetch('/index.html');

        // Then the page supports Classic frames without varying by cookie
        assertFromApp(response);
        assert.equal(response.headers.get('Origin-Agent-Cluster'), '?0');
        assert.equal(variesOnCookie(response), false);
    });

    test('sends a browser without the cookie to New Expensify on its own host, and the redirect is not stored', async () => {
        // Given a browser without the cookie
        for (const method of ['GET', 'HEAD']) {
            // When the browser opens a report
            const response = await worker.fetch('/r/123?x=1', {method});

            // Then it redirects to New Expensify without allowing the redirect to be stored
            assert.ok(variesOnCookie(response), method);
            assert.equal(response.status, 302, method);
            assert.equal(response.headers.get('Location'), 'https://new.expensify.com/r/123?x=1', method);
            assert.equal(response.headers.get('Cache-Control'), 'no-store', method);
            assert.deepEqual(response.headers.getSetCookie(), [], method);
        }
    });

    test('serves an entry page without the cookie', async () => {
        // Given an entry route that carries a short-lived authentication token
        // When the request has no product cookie
        const response = await worker.fetch('/transition?shortLivedAuthToken=x', {headers: NAVIGATION_HEADERS});

        // Then the Worker keeps the entry page on New Expensify
        assertFromApp(response);
        assert.equal(response.headers.get('Origin-Agent-Cluster'), '?0');
    });

    test('fetches a shared page from the server behind the host without the new cookie, varying on the cookie', async () => {
        // Given a shared page request with no New Expensify cookie
        for (const cookie of ['', 'experience=classic', 'experience=invalid']) {
            // When the Worker forwards it to the server behind the host
            const response = await worker.fetch('/settings?x=1', {headers: cookie ? {Cookie: cookie} : {}});
            const echo = await readClassicEcho(response);

            // Then the server receives the original path and cookie while the response varies by cookie
            assert.equal(echo.url, '/settings?x=1', cookie);
            assert.equal(echo.host, new URL(classicOrigin).host, cookie);
            assert.equal(echo.cookie, cookie || null, cookie);
            assert.equal(response.headers.get('Cache-Control'), 'no-cache', cookie);
            assert.ok(variesOnCookie(response), cookie);
        }
    });

    test('fetches a page that is not a New Expensify route from the server behind the host, without varying on the cookie', async () => {
        // Given paths that are owned by the server behind the host
        for (const pathAndQuery of ['/unknown-page', '/api/OpenApp?x=1', '/policy/', '/nope.js']) {
            // When the request carries the New Expensify cookie
            const response = await worker.fetch(pathAndQuery, {headers: {Cookie: 'experience=new'}});
            const echo = await readClassicEcho(response);

            // Then the Worker forwards each path without creating a cookie-specific cache variant
            assert.equal(echo.url, pathAndQuery);
            assert.equal(variesOnCookie(response), false, pathAndQuery);
        }
    });

    test('fetches a page opened with a sign-in token from the server behind the host', async () => {
        // Given a shared page with a Classic sign-in token
        // When the Worker receives it with the New Expensify cookie
        const echo = await readClassicEcho(await worker.fetch('/inbox?authToken=x', {headers: {Cookie: 'experience=new'}}));

        // Then the server behind the host receives the token-bearing path unchanged
        assert.equal(echo.url, '/inbox?authToken=x');
    });

    test('sends every method other than GET and HEAD to the server behind the host with its body', async () => {
        // Given requests using every method that must reach the server behind the host
        for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
            const hasBody = method !== 'OPTIONS';
            // When the Worker forwards each request with its optional body
            const response = await worker.fetch('/r/123?x=1', {method, headers: {Cookie: 'experience=new'}, body: hasBody ? 'payload' : undefined});
            const echo = await readClassicEcho(response);

            // Then method, path, body, and cookie arrive unchanged at the server
            assert.equal(echo.method, method);
            assert.equal(echo.url, '/r/123?x=1', method);
            assert.equal(echo.body, hasBody ? 'payload' : '', method);
            assert.equal(echo.cookie, 'experience=new', method);
        }
    });

    test('passes the cookies and headers of the server behind the host to the browser', async () => {
        // Given a request for every rule that sends one to the server behind the host
        for (const [method, pathAndQuery, cookie] of CLASSIC_REQUESTS) {
            const label = `${method} ${pathAndQuery} ${cookie}`;

            // When the server answers with two cookies and its own caching rule
            const response = await worker.fetch(`${pathAndQuery}${pathAndQuery.includes('?') ? '&' : '?'}${CLASSIC_STATUS_PARAM}=200`, {method, headers: {Cookie: cookie}});

            // Then each cookie arrives as its own header, and the caching rule is the server's
            assert.equal(response.status, 200, label);
            assert.equal(response.headers.get('X-Classic'), '1', label);
            assert.deepEqual(response.headers.getSetCookie(), CLASSIC_COOKIES, label);
            assert.equal(response.headers.get('Cache-Control'), CLASSIC_CACHE_CONTROL, label);
        }
    });

    test('passes a redirect to another site from the server behind the host to the browser, without letting it be stored', async () => {
        // Given a request for every rule that sends one to the server behind the host
        for (const [method, pathAndQuery, cookie] of CLASSIC_REQUESTS) {
            const label = `${method} ${pathAndQuery} ${cookie}`;

            // When the server redirects to another site and sets two cookies
            const response = await worker.fetch(`${pathAndQuery}${pathAndQuery.includes('?') ? '&' : '?'}${CLASSIC_STATUS_PARAM}=302`, {method, headers: {Cookie: cookie}});

            // Then the browser gets the redirect and the cookies instead of the page the redirect leads to
            assert.equal(response.status, 302, label);
            assert.equal(response.headers.get('Location'), EXTERNAL_REDIRECT, label);
            assert.equal(response.headers.get('X-Classic'), '1', label);
            assert.deepEqual(response.headers.getSetCookie(), CLASSIC_COOKIES, label);

            // And the redirect isn't reused after the cookie changes which product answers this URL
            assert.equal(response.headers.get('Cache-Control'), 'no-store', label);
        }
    });

    test('sends HEAD to the server behind the host as HEAD', async () => {
        // Given a HEAD request for a shared page
        // When the Worker forwards it to the server behind the host
        const response = await worker.fetch('/inbox', {method: 'HEAD', headers: {Cookie: 'experience=classic'}});

        // Then the server handles it as HEAD and the response has no body
        assert.equal(response.headers.get('X-Classic'), '1');
        assert.equal(await response.text(), '');
    });

    test('serves the sign-in page from the homepage with the same query', async () => {
        // Given sign-in URLs in their supported spelling and slash forms
        for (const pathAndQuery of ['/signin?exitTo=x', '/signin/?exitTo=x', '/SIGNIN?exitTo=x']) {
            // When the Worker handles those navigation requests
            const echo = await readClassicEcho(await worker.fetch(pathAndQuery, {headers: {Cookie: 'experience=new'}}));

            // Then it forwards the homepage path while preserving the query string
            assert.equal(echo.url, '/?exitTo=x', pathAndQuery);
        }
        const head = await worker.fetch('/signin?exitTo=x', {method: 'HEAD'});
        assert.ok(variesOnCookie(head));
        assert.equal(head.headers.get('Cache-Control'), 'no-cache');
        assert.equal(head.headers.get('X-Classic'), '1');
    });

    test('preserves the sign-in URL when the homepage belongs to Classic', async () => {
        // Given a browser that can follow the homepage redirect without entering the app
        for (const cookie of ['', 'experience=classic', 'experience=invalid']) {
            // When the user follows a sign-in link with a destination
            const url = '/signin?exitTo=x';
            const response = await worker.fetch(url, {headers: {Cookie: cookie}});

            // Then Classic receives the original path and query
            assert.equal((await readClassicEcho(response)).url, url, cookie);
        }
    });

    test('keeps the sign-in path for other methods and longer paths', async () => {
        // Given nonstandard methods or longer paths that resemble sign-in URLs
        for (const [method, pathAndQuery] of [
            ['POST', '/signin?x=1'],
            ['GET', '/signin/x'],
            ['GET', '/signin-extra'],
        ] as const) {
            // When the Worker handles them
            const echo = await readClassicEcho(await worker.fetch(pathAndQuery, {method, headers: {Cookie: 'experience=classic'}, body: method === 'POST' ? 'payload' : undefined}));

            // Then it preserves their original paths instead of applying the homepage rewrite
            assert.equal(echo.url, pathAndQuery, `${method} ${pathAndQuery}`);
        }
    });

    test("removes the installed service worker of a browser whose cookie selects Classic, keeping the app's saved files", async () => {
        // Given a Classic browser with the shared-host service worker installed
        // When it requests the service-worker script
        const response = await worker.fetch('/service-worker.js', {headers: {Cookie: 'experience=classic'}});

        // Then the replacement removes that worker while preserving the app's saved files
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('Content-Type'), 'text/javascript');
        assert.equal(response.headers.get('Cache-Control'), 'no-store');
        assert.ok(variesOnCookie(response));
        assert.deepEqual(await activateServiceWorker(await response.text()), ['skipWaiting', 'open user-media-blocked', 'delete user-media', 'unregister']);
    });

    test('removes the service worker of a Classic user even when Cache Storage fails', async () => {
        // Given a Classic browser whose Cache Storage cannot be read
        // When the replacement service worker activates
        const response = await worker.fetch('/service-worker.js', {headers: {Cookie: 'experience=classic'}});

        // Then it still unregisters itself so the browser can leave the app safely
        assert.deepEqual(await activateServiceWorker(await response.text(), new Error('Cache Storage unavailable')), [
            'skipWaiting',
            'open user-media-blocked',
            'delete user-media',
            'unregister',
        ]);
    });

    test("serves New Expensify's service worker to every other browser", async () => {
        // Given browsers whose cookies do not select Classic
        for (const cookie of ['', 'experience=new', 'experience=invalid']) {
            // When they request the service-worker script
            const response = await worker.fetch('/service-worker.js', {headers: cookie ? {Cookie: cookie} : {}});

            // Then New Expensify's worker is served for each browser state
            assertFromApp(response, cookie);
            assert.ok(variesOnCookie(response), cookie);
            assert.equal(await response.text(), 'self.fixtureServiceWorker = true;', cookie);
        }
    });

    test("serves New Expensify's favicon to every browser", async () => {
        // Given favicon requests with new, Classic, and missing product cookies
        for (const cookie of ['experience=new', 'experience=classic', '']) {
            // When the Worker handles each request
            const response = await worker.fetch('/favicon.png', {headers: cookie ? {Cookie: cookie} : {}});

            // Then the build's favicon is served without a cookie-specific response variant
            assertFromApp(response, cookie);
            assert.equal(await response.text(), 'icon', cookie);
            assert.equal(variesOnCookie(response), false, cookie);
        }
    });

    test('fetches the files Classic also serves from the server behind the host, even though the build has them', async () => {
        // Given files that both the build and Classic can provide
        for (const pathAndQuery of [
            '/robots.txt',
            '/robots.txt'.replace('r', '%72'),
            '/.well-known/assetlinks.json'.replace('.', '%2E'),
            '/.well-known/apple-app-site-association',
            '/.well-known/assetlinks.json',
            '/apple-app-site-association',
            '/docs/index.html',
            '/docs/a%0Ab',
        ]) {
            for (const cookie of ['', 'experience=new']) {
                // When the Worker receives requests for those files
                const echo = await readClassicEcho(await worker.fetch(pathAndQuery, {headers: cookie ? {Cookie: cookie} : {}}));

                // Then it forwards them to Classic so the shared host keeps Classic ownership
                assert.equal(echo.url, pathAndQuery, `${pathAndQuery} ${cookie}`);
            }
        }
    });

    test('serves every file the service worker saves at install as a New Expensify file, with any cookie', async () => {
        // Given the files eligible for installation in the test build
        // When each file is requested with every product cookie
        const files = getPrecachedFiles();
        assert.ok(files.length > 10, files.join());
        for (const file of files) {
            for (const cookie of ['', 'experience=new', 'experience=classic']) {
                // Then New Expensify serves every precached file regardless of cookie
                assertFromApp(await worker.fetch(`/${file}`, {headers: cookie ? {Cookie: cookie} : {}}), `${file} ${cookie}`);
            }
        }
    });

    test('forwards Classic requests on the same host without setting cookies', async () => {
        // Given a shared page that belongs to Classic for this browser
        // When the browser opens the page
        const response = await worker.fetch('/inbox', {headers: {Cookie: 'experience=classic'}});
        const echo = await readClassicEcho(response);

        // Then the host stays the same and the response sets no cookies
        assert.equal(echo.host, new URL(classicOrigin).host);
        assert.deepEqual(response.headers.getSetCookie(), []);
    });
});

describe('shared host on staging', () => {
    const worker = useWorker('shared-staging', {vars: ROUTING_ENABLED});

    test('sends a browser without the cookie to New Expensify on its staging host', async () => {
        // Given a staging browser without the cookie requesting a navigation path
        // When the Worker handles the request without a product cookie
        const response = await worker.fetch('/r/123?x=1', {headers: NAVIGATION_HEADERS});

        // Then the redirect keeps the path and query on staging's own New Expensify host
        assert.equal(response.status, 302);
        assert.equal(response.headers.get('Location'), 'https://staging.new.expensify.com/r/123?x=1');
    });

    test('serves New Expensify pages with the staging security policy', async () => {
        // Given a staging browser with the New Expensify cookie requesting a navigation path
        // When the Worker handles the request with the New Expensify cookie
        const response = await worker.fetch('/r/123', {headers: {...NAVIGATION_HEADERS, Cookie: 'experience=new'}});

        // Then staging serves the New Expensify page with its staging security policy
        assertFromApp(response);
        assert.match(await response.text(), /New Expensify fixture/);
        assert.match(response.headers.get('Content-Security-Policy') ?? '', /new-expensify:\/\/staging\.new\.expensify\.com/);
    });

    test('lets the cookie pick the product of a shared page', async () => {
        // Given the same shared page requested with and without the New Expensify cookie
        // When staging handles both requests
        // Then the cookie selects New Expensify while the cookie-free request reaches Classic
        assertFromApp(await worker.fetch('/inbox', {headers: {...NAVIGATION_HEADERS, Cookie: 'experience=new'}}));
        assert.equal((await readClassicEcho(await worker.fetch('/inbox'))).url, '/inbox');
    });
});

describe('shared host in emergency mode', () => {
    for (const routing of [undefined, 'true']) {
        describe(`with SHARED_HOST_ROUTING ${JSON.stringify(routing)}`, () => {
            const worker = useWorker('shared-production', {vars: routing === undefined ? {} : {SHARED_HOST_ROUTING: routing}});

            test('sends New Expensify pages and files to New Expensify on its own host', async () => {
                // Given emergency mode and paths owned by New Expensify
                for (const [pathAndQuery, cookie] of [
                    ['/r/123?x=1', 'experience=new'],
                    ['/transition?shortLivedAuthToken=x', ''],
                    [HASHED_BUNDLE_PATH, 'experience=new'],
                    ['/main-fedcba9876543210.bundle.js', ''],
                    ['/favicon.png', ''],
                    ['/index.html', ''],
                ]) {
                    // When the Worker handles those page and file requests
                    const response = await worker.fetch(pathAndQuery, {headers: cookie ? {Cookie: cookie} : {}});

                    // Then it redirects each one to the New Expensify host without storing the redirect
                    assert.equal(response.status, 302, pathAndQuery);
                    assert.equal(response.headers.get('Location'), `https://new.expensify.com${pathAndQuery}`, pathAndQuery);
                    assert.equal(response.headers.get('Cache-Control'), 'no-store', pathAndQuery);
                }
            });

            test('sends every other request to the server behind the host without varying on the cookie', async () => {
                // Given emergency mode and requests outside the New Expensify path set
                for (const [method, pathAndQuery] of [
                    ['GET', '/inbox'],
                    ['GET', '/signin?exitTo=x'],
                    ['GET', '/robots.txt'],
                    ['GET', '/robots.txt'.replace('r', '%72')],
                    ['GET', '/.well-known/apple-app-site-association'],
                    ['POST', '/r/123'],
                ]) {
                    // When the Worker handles different methods and paths
                    const response = await worker.fetch(pathAndQuery, {method, headers: {Cookie: 'experience=new'}, body: method === 'POST' ? 'payload' : undefined});
                    const echo = await readClassicEcho(response);

                    // Then it forwards them to Classic without varying on the cookie
                    assert.equal(echo.url, pathAndQuery);
                    assert.equal(echo.method, method);
                    assert.equal(variesOnCookie(response), false, pathAndQuery);
                }
            });

            test('removes the installed service worker and its caches, and reloads only the New Expensify pages', async () => {
                // Given emergency mode with an installed service worker, its caches, and open pages of both products
                // When the replacement worker activates
                const response = await worker.fetch('/service-worker.js', {headers: {Cookie: 'experience=new'}});

                // Then it clears available caches, unregisters, and leaves the Classic page open, so nothing typed there is lost
                assert.equal(response.headers.get('Cache-Control'), 'no-store');
                assert.equal(response.headers.get('Content-Type'), 'text/javascript');
                const script = await response.text();
                assert.deepEqual(await activateServiceWorker(script), [
                    'skipWaiting',
                    'keys',
                    'delete user-media',
                    'delete workbox-precache',
                    'unregister',
                    'matchAll window',
                    'navigate https://expensify.com/r/123',
                    'navigate https://expensify.com/inbox',
                    'navigate https://expensify.com/transition',
                ]);
                assert.deepEqual(await activateServiceWorker(script, new Error('Cache Storage unavailable')), [
                    'skipWaiting',
                    'keys',
                    'unregister',
                    'matchAll window',
                    'navigate https://expensify.com/r/123',
                    'navigate https://expensify.com/inbox',
                    'navigate https://expensify.com/transition',
                ]);
            });
        });
    }
});

describe('shared host without usable lists of route segments', () => {
    for (const [description, options] of Object.entries<{omittedFiles?: string[]; files?: Record<string, string>}>({
        'without the route segments': {omittedFiles: [ROUTE_FIRST_SEGMENTS_FILE]},
        'with no route segments': {files: {[ROUTE_FIRST_SEGMENTS_FILE]: '[]'}},
        'with a route segment that is not a path segment': {files: {[ROUTE_FIRST_SEGMENTS_FILE]: JSON.stringify(['r', '.*'])}},
        'without the shared routes': {omittedFiles: [SHARED_ROUTES_FILE]},
        'with shared routes that are a list': {files: {[SHARED_ROUTES_FILE]: JSON.stringify(['inbox'])}},
        'with no shared routes': {files: {[SHARED_ROUTES_FILE]: JSON.stringify({shared: [], classicPages: [], classicPrefixes: []})}},
        'with a shared route that is not a path segment': {files: {[SHARED_ROUTES_FILE]: JSON.stringify({shared: ['inbox', '.*'], classicPages: [], classicPrefixes: []})}},
    })) {
        describe(description, () => {
            const worker = useWorker('shared-production', {...options, vars: ROUTING_ENABLED});

            test('sends every page to the server behind the host and still serves the build files', async () => {
                // Given a build whose route segments or shared routes can't be used
                for (const pathAndQuery of ['/r/123', '/inbox', '/settings/profile']) {
                    // When a New Expensify user opens a New Expensify page or a shared page
                    const echo = await readClassicEcho(await worker.fetch(pathAndQuery, {headers: {...NAVIGATION_HEADERS, Cookie: 'experience=new'}}));

                    // Then Classic answers, so no page is served by the wrong product
                    assert.equal(echo.url, pathAndQuery);
                }

                // And the build's files are still served, so open New Expensify tabs keep working
                assertFromApp(await worker.fetch(HASHED_BUNDLE_PATH));
            });
        });
    }

    for (const file of [ROUTE_FIRST_SEGMENTS_FILE, SHARED_ROUTES_FILE]) {
        describe(`in emergency mode without ${file}`, () => {
            const worker = useWorker('shared-production', {omittedFiles: [file]});

            test('still removes the installed service worker, and reloads every page', async () => {
                // Given emergency mode and a build without the list, so the Worker can't tell the products' pages apart
                // When the replacement worker activates
                const calls = await activateServiceWorker(await (await worker.fetch('/service-worker.js')).text());

                // Then it unregisters and reloads every open page
                assert.deepEqual(
                    calls.filter((call) => call === 'unregister' || call.startsWith('navigate')),
                    ['unregister', ...OPEN_PAGES.map((url) => `navigate ${RELOADED_PAGES.get(url)}`)],
                );
            });
        });

        describe(`with ${file} only in a previous build`, () => {
            const worker = useWorker('shared-production', {omittedFiles: [file], vars: ROUTING_ENABLED});

            test('uses only the current build to route pages', async () => {
                // Given a missing list that a previous build can serve
                const contents = JSON.stringify(file === SHARED_ROUTES_FILE ? {shared: ['search'], classicPages: [], classicPrefixes: []} : ['r', 'search']);
                await worker.addPreviousBuildFiles([{path: file, contents, contentType: 'application/json'}]);

                // When a browser without a cookie opens a page
                const response = await worker.fetch('/r/123', {headers: NAVIGATION_HEADERS});

                // Then the server behind the host handles it, even though a previous build has the list
                assert.equal((await readClassicEcho(response)).url, '/r/123');
            });
        });
    }

    describe('with routing on and a service worker script it cannot route', () => {
        const worker = useWorker('shared-production', {omittedFiles: [ROUTE_FIRST_SEGMENTS_FILE, 'service-worker.js', 'service-worker.js.br'], vars: ROUTING_ENABLED});

        test('fails the request for the script, so the browser keeps its installed service worker', async () => {
            // Given routing that is on and throws for the service worker script, which the build doesn't have
            // When a browser checks the script for an update
            const response = await worker.fetch('/service-worker.js', {headers: {Cookie: 'experience=new'}});

            // Then the check fails without the script that removes the worker, which emergency mode serves only when routing is off
            assert.equal(response.status, 503);
            assert.equal(response.headers.get('Cache-Control'), 'no-store');
            assert.equal(response.headers.get('X-Classic'), null);
            assert.equal(await response.text(), '');
        });
    });

    describe('until the build has a valid list', () => {
        const worker = useWorker('shared-production', {files: {[ROUTE_FIRST_SEGMENTS_FILE]: '{}'}, vars: ROUTING_ENABLED});

        test('reads the list again on a later request', async () => {
            // Given a Worker that could not use the list
            await readClassicEcho(await worker.fetch('/r/1', {headers: {...NAVIGATION_HEADERS, Cookie: 'experience=new'}}));

            // When the build's list becomes valid
            writeFileSync(path.join(worker.assetsDir, ROUTE_FIRST_SEGMENTS_FILE), JSON.stringify(['r']));

            // Then New Expensify pages are served again, because a list that failed is not kept
            assertFromApp(await worker.fetch('/r/1', {headers: {...NAVIGATION_HEADERS, Cookie: 'experience=new'}}));
        });
    });
});

describe('shared host with an invalid LEGACY_NEW_ORIGIN', () => {
    for (const value of [undefined, 'new.expensify.com']) {
        describe(JSON.stringify(value), () => {
            const {LEGACY_NEW_ORIGIN: _origin, ...variables} = SHARED_HOST;
            const worker = useWorker('production', {vars: value === undefined ? variables : {...variables, LEGACY_NEW_ORIGIN: value}});

            test('passes a redirect it cannot build to the server behind the host', async () => {
                // Given an invalid legacy New Expensify origin
                // When the Worker handles a path that would require a redirect
                const echo = await readClassicEcho(await worker.fetch('/r/123?x=1'));

                // Then it forwards the request to Classic instead of constructing an unsafe redirect
                assert.equal(echo.url, '/r/123?x=1');
            });

            test('answers requests that do not need it as usual', async () => {
                // Given an invalid legacy origin and a route that does not need a redirect
                // When the Worker handles app and shared requests
                // Then normal product routing continues to work
                assertFromApp(await worker.fetch('/r/123', {headers: {...NAVIGATION_HEADERS, Cookie: 'experience=new'}}));
                assert.equal((await readClassicEcho(await worker.fetch('/inbox'))).url, '/inbox');
            });
        });
    }
});

describe('shared host with a LEGACY_NEW_ORIGIN that has a port and a trailing slash', () => {
    const worker = useWorker('production', {vars: {...SHARED_HOST, LEGACY_NEW_ORIGIN: 'https://dev.new.expensify.com:8082/'}});

    test('redirects to that origin', async () => {
        // Given a valid legacy origin with a port and trailing slash
        // When the Worker redirects a New Expensify link
        // Then it joins the origin and path without duplicating the slash
        assert.equal((await worker.fetch('/r/1?x=1')).headers.get('Location'), 'https://dev.new.expensify.com:8082/r/1?x=1');
    });
});

describe('navigation fixture', () => {
    const fixture = JSON.parse(readFileSync(FIXTURE_PATH, 'utf8')) as {paths: Record<string, 'app' | 'shared' | 'classic'>};
    const production = useWorker('shared-production', {vars: ROUTING_ENABLED});
    const staging = useWorker('shared-staging', {vars: ROUTING_ENABLED});
    const emergency = useWorker('shared-production');

    /** The product that answered, or the redirect's target */
    async function getAnswer(worker: typeof production, pathAndQuery: string, cookie: string): Promise<string> {
        const response = await worker.fetch(pathAndQuery, {headers: {...NAVIGATION_HEADERS, ...(cookie ? {Cookie: cookie} : {})}});
        await response.body?.cancel();
        if (response.status === 302) {
            return `redirect ${response.headers.get('Location')}`;
        }
        return response.headers.get('X-Classic') ? 'classic' : 'app';
    }

    test('every path has the owner the fixture gives it, in both modes and on staging and production', async () => {
        // Given the navigation fixture's ownership table and all routing modes
        // When every fixture path is requested with its relevant cookie states
        for (const [pathAndQuery, owner] of Object.entries(fixture.paths)) {
            const newExpensifyRedirect = `redirect https://new.expensify.com${pathAndQuery}`;
            const isEntryPath = /^\/(?:transition|connection-complete|bank-connection-complete|sign-in-with-saml)(?:[/?]|$)/.test(pathAndQuery);
            const isServedWithoutCookie = isEntryPath || pathAndQuery.startsWith('/index.html');
            const expected = {
                app: {
                    new: 'app',
                    classic: 'app',
                    none: isServedWithoutCookie ? 'app' : newExpensifyRedirect,
                    stagingNone: isServedWithoutCookie ? 'app' : `redirect https://staging.new.expensify.com${pathAndQuery}`,
                    emergency: newExpensifyRedirect,
                },
                shared: {new: 'app', classic: 'classic', none: 'classic', stagingNone: 'classic', emergency: 'classic'},
                classic: {new: 'classic', classic: 'classic', none: 'classic', stagingNone: 'classic', emergency: 'classic'},
            }[owner];
            // Then the observed product or redirect matches the fixture on every host
            assert.equal(await getAnswer(production, pathAndQuery, 'experience=new'), expected.new, `${pathAndQuery} new`);
            assert.equal(await getAnswer(production, pathAndQuery, 'experience=classic'), expected.classic, `${pathAndQuery} classic`);
            assert.equal(await getAnswer(production, pathAndQuery, ''), expected.none, `${pathAndQuery} without cookie`);
            assert.equal(await getAnswer(staging, pathAndQuery, 'experience=new'), expected.new, `${pathAndQuery} new on staging`);
            assert.equal(await getAnswer(staging, pathAndQuery, ''), expected.stagingNone, `${pathAndQuery} without cookie on staging`);
            assert.equal(await getAnswer(emergency, pathAndQuery, 'experience=new'), expected.emergency, `${pathAndQuery} in emergency mode`);
        }
    });
});

describe('Worker without the shared host role', () => {
    for (const role of ['', 'Shared']) {
        describe(`SHARED_HOST_ROLE ${JSON.stringify(role)}`, () => {
            const worker = useWorker('production', {vars: {...SHARED_HOST, SHARED_HOST_ROLE: role}});

            test('serves New Expensify as usual', async () => {
                // Given a Worker whose role is not the shared-host role
                // When it receives pages, mutations, and files
                const page = await worker.fetch('/inbox', {headers: NAVIGATION_HEADERS});
                // Then it follows ordinary New Expensify behavior instead of shared-host routing
                assertFromApp(page);
                assert.equal(page.headers.get('Origin-Agent-Cluster'), null);
                assert.equal(variesOnCookie(page), false);

                const post = await worker.fetch('/inbox', {method: 'POST', body: 'payload'});
                assert.equal(post.status, 303);

                const file = await worker.fetch('/robots.txt');
                assertFromApp(file);
            });
        });
    }
});
