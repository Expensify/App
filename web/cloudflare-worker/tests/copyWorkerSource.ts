import {cpSync} from 'node:fs';
import path from 'node:path';

const WORKER_DIR = path.resolve(import.meta.dirname, '..');
const NAVIGATION_PATHS = 'src/libs/NavigationPaths.ts';

/**
 * Copies the Worker's source into `destination` with the App module it imports, at the same relative paths, so the copy bundles like the original.
 *
 * @returns the copied `src/` directory
 */
function copyWorkerSource(destination: string): string {
    const sourceDir = path.join(destination, 'web/cloudflare-worker/src');
    cpSync(path.join(WORKER_DIR, 'src'), sourceDir, {recursive: true});
    cpSync(path.resolve(WORKER_DIR, '../..', NAVIGATION_PATHS), path.join(destination, NAVIGATION_PATHS));
    return sourceDir;
}

export default copyWorkerSource;
