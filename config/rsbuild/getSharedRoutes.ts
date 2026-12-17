/**
 * Reads the shared routes for the web build: the first path segments of New Expensify's routes that Expensify Classic also serves.
 * Expensify Classic generates the list. Every build starts from the copy in `devSharedRoutes.json`, and a deploy adds a fresh list by naming its file
 * in the SHARED_ROUTES_PATH environment variable.
 */
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

// Relative on purpose: module aliases are not resolved when this config is evaluated.
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import {isPathSegmentList} from '../../src/libs/NavigationPaths.ts'; // eslint-disable-line @dword-design/import-alias/prefer-alias

const DEV_SHARED_ROUTES_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'devSharedRoutes.json');

function readSharedRoutes(file: string): string[] {
    const segments: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!isPathSegmentList(segments)) {
        throw new Error('Expected a non-empty JSON array of path segments');
    }
    return segments;
}

/**
 * Returns the shared routes of a build with the given route segments: the ones in `devSharedRoutes.json` and in the file SHARED_ROUTES_PATH names.
 * The named file only adds routes, so a list that lacks a route can't hand a Classic page to New Expensify.
 * A file that can't be used doesn't stop the build: it warns, and the build only lacks the pages Classic added since `devSharedRoutes.json`.
 */
function getSharedRoutes(routeFirstSegments: readonly string[]): string[] {
    const sharedRoutes = new Set(readSharedRoutes(DEV_SHARED_ROUTES_FILE));
    const file: unknown = process.env.SHARED_ROUTES_PATH;
    if (typeof file === 'string' && file !== '') {
        try {
            for (const segment of readSharedRoutes(file)) {
                sharedRoutes.add(segment);
            }
        } catch (error) {
            // GitHub Actions shows an output line with this prefix as a warning on the run
            const annotation = process.env.CI ? '::warning::' : '';
            console.error(`${annotation}Using only ${DEV_SHARED_ROUTES_FILE}, because the shared routes in ${file} can't be used: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    // A shared route that is not one of this build's routes belongs only to Classic
    return [...sharedRoutes].filter((segment) => routeFirstSegments.includes(segment));
}

export default getSharedRoutes;
