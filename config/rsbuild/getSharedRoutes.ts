/**
 * Reads the shared routes for the web build: the first path segments of New Expensify's routes that are also paths of Expensify Classic.
 * Expensify Classic generates the list, and a deploy names its file in the SHARED_ROUTES_PATH environment variable.
 * Every other build uses the copy in `devSharedRoutes.json`.
 */
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

// Both imports are relative on purpose: module aliases are not resolved when this config is evaluated.
import type {SharedRoutes} from '../../src/libs/NavigationPaths.ts'; // eslint-disable-line @dword-design/import-alias/prefer-alias

// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import {isSharedRoutes} from '../../src/libs/NavigationPaths.ts'; // eslint-disable-line @dword-design/import-alias/prefer-alias

const DEV_SHARED_ROUTES_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'devSharedRoutes.json');

/**
 * Reads the shared routes from the file and keeps the ones that are routes of the build, because any other belongs only to Classic.
 * Throws when the file doesn't have the three lists of path segments, or when none of the segments is a route of the build.
 */
function readSharedRoutes(file: string, routeFirstSegments: readonly string[]): SharedRoutes {
    const fileContents: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!isSharedRoutes(fileContents)) {
        throw new Error('Expected a JSON object with the lists shared, classicPages and classicPrefixes of path segments');
    }
    const keepBuildRoutes = (segments: string[]) => segments.filter((segment) => routeFirstSegments.includes(segment));
    const sharedRoutes = {
        shared: keepBuildRoutes(fileContents.shared),
        classicPages: keepBuildRoutes(fileContents.classicPages),
        classicPrefixes: keepBuildRoutes(fileContents.classicPrefixes),
    };
    if (!isSharedRoutes(sharedRoutes)) {
        throw new Error('None of the shared routes is a route of this build');
    }
    return sharedRoutes;
}

/**
 * Returns the shared routes of a build with the given route segments, from the file SHARED_ROUTES_PATH names or else from `devSharedRoutes.json`.
 * A named file that can't be used doesn't stop the build: it warns and uses `devSharedRoutes.json`. A `devSharedRoutes.json` that can't be used stops it.
 */
function getSharedRoutes(routeFirstSegments: readonly string[]): SharedRoutes {
    let sharedRoutes: SharedRoutes | undefined;
    const file: unknown = process.env.SHARED_ROUTES_PATH;
    if (typeof file === 'string' && file !== '') {
        try {
            sharedRoutes = readSharedRoutes(file, routeFirstSegments);
        } catch (error) {
            // GitHub Actions shows an output line with this prefix as a warning on the run
            const annotation = process.env.CI ? '::warning::' : '';
            console.error(`${annotation}Using ${DEV_SHARED_ROUTES_FILE}, because the shared routes in ${file} can't be used: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    return sharedRoutes ?? readSharedRoutes(DEV_SHARED_ROUTES_FILE, routeFirstSegments);
}

export default getSharedRoutes;
