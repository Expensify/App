import {cpSync} from 'node:fs';
import path from 'node:path';

const WORKER_DIR = path.resolve(import.meta.dirname, '..');
const APP_MODULES = ['src/libs/NavigationPaths.ts', 'src/libs/ExperienceCookie/EXPERIENCE_COOKIE.ts'];

/**
 * Copies the Worker's source into `destination` with the App modules it imports, at the same relative paths, so the copy bundles like the original.
 *
 * @returns the copied `src/` directory
 */
function copyWorkerSource(destination: string): string {
    const sourceDir = path.join(destination, 'web/cloudflare-worker/src');
    cpSync(path.join(WORKER_DIR, 'src'), sourceDir, {recursive: true});
    for (const appModule of APP_MODULES) {
        cpSync(path.resolve(WORKER_DIR, '../..', appModule), path.join(destination, appModule));
    }
    return sourceDir;
}

export default copyWorkerSource;
