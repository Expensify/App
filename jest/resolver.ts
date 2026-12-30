// Since Reanimated 4.6 its shared files are split into `.native`/`.web` variants and Jest resolves the `.native` ones,
// which call native-only APIs at import time (e.g. `setCSSEventHandler`) and crash every suite that imports Reanimated.
// Reanimated's resolver maps those files to their web variants (and chains the Worklets resolver), but replacing the
// jest-expo preset's React Native resolver would break mocking `react-native/*` subpaths, so this chains both.
//
// Jest `require`s this file untransformed, so Node strips the types and loads it as an ES module: Jest reads the `sync`
// export, and both resolvers are untyped CommonJS loaded through `createRequire`.
import {createRequire} from 'node:module';

type ResolverOptions = {
    /** The directory of the file that makes the request */
    basedir: string;
    /** The package.json export conditions to resolve with, such as `require` */
    conditions?: string[];
    defaultResolver: SyncResolver;
    /** The file extensions to try, in order, such as `.ios.ts` */
    extensions?: string[];
    /** The root folder of the App */
    rootDir: string;
};

/** The subset of Jest's `SyncResolver` (from `jest-resolve`) that this file relies on. */
type SyncResolver = (path: string, options: ResolverOptions) => string;

const requireResolver: (id: string) => SyncResolver = createRequire(import.meta.url);
const reactNativeResolver = requireResolver('@react-native/jest-preset/jest/resolver');
const reanimatedResolver = requireResolver('react-native-reanimated/jest/resolver');

const platformResolver: SyncResolver = (request, options) =>
    reanimatedResolver(request, {
        ...options,
        defaultResolver: (path, nextOptions) => reactNativeResolver(path, {...nextOptions, defaultResolver: options.defaultResolver}),
    });

// Jest resolves the native platforms, never `.web`. Web-only App files are named `.web.ts(x)` so the native TypeScript
// program skips them, and when a test loads one of them on purpose, its own bare imports of other web-only files
// (e.g. `@libs/LauncherStack` for `LauncherStack.web.ts`) only exist as `.web` files. Fall back to those, for paths
// requested from App code only: a package in `node_modules` never imports an App file.
const findPath: SyncResolver = (request, options) => {
    try {
        return platformResolver(request, options);
    } catch (error) {
        const isAppPath = request.startsWith('.') || request.startsWith('/');
        const isRequestedFromPackage = `${options.basedir}/`.includes('/node_modules/');
        if (!isAppPath || isRequestedFromPackage || request.includes('/node_modules/')) {
            throw error;
        }
        for (const webRequest of [`${request}.web`, `${request}/index.web`]) {
            try {
                return platformResolver(webRequest, options);
            } catch {
                // Try the next candidate, and rethrow the original error if none resolves.
            }
        }
        throw error;
    }
};

// Jest remembers the paths it resolves, except for aliases: `moduleNameMapper` turns `@libs/...` into an absolute path, and
// Jest looks that up again in every test file. So a worker remembers the App's own files it found, together with everything
// the answer depends on. Only worker processes do this: they live for one run, so in watch mode a moved file is found again.
const foundPaths = new Map<string, string>();
const isWorkerProcess = process.argv.at(1)?.endsWith('/jest-worker/build/processChild.js') ?? false;

const resolver: SyncResolver = (request, options) => {
    if (!isWorkerProcess || !request.startsWith(`${options.rootDir}/`)) {
        return findPath(request, options);
    }
    const key = [request, options.basedir, String(options.extensions), String(options.conditions)].join('\0');
    const foundPath = foundPaths.get(key);
    if (foundPath !== undefined) {
        return foundPath;
    }
    const path = findPath(request, options);
    foundPaths.set(key, path);
    return path;
};

export default resolver;
export {resolver as sync};
