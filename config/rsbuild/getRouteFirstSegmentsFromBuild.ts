import type {RsbuildConfig} from '@rsbuild/core';

import {createRsbuild} from '@rsbuild/core';
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';

const dirname = path.dirname(fileURLToPath(import.meta.url));

// Importing the linking config starts timers that keep Node running, so the script exits once the segments are printed
const PRINT_SEGMENTS_SCRIPT = 'const {default: getRouteFirstSegments} = await import(process.argv[1]); process.stdout.write(JSON.stringify(getRouteFirstSegments()), () => process.exit(0));';

/**
 * Reads the first path segments of New Expensify's routes from the linking config. The config only resolves with the web build's module
 * aliases and loaders, so `src/libs/getRouteFirstSegments.ts` is bundled with them for Node and run in a separate process.
 */
async function getRouteFirstSegmentsFromBuild(shared: RsbuildConfig): Promise<string[]> {
    const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'route-first-segments-'));
    try {
        const rsbuild = await createRsbuild({
            cwd: path.resolve(dirname, '../..'),
            rsbuildConfig: {
                ...shared,
                source: {...shared.source, entry: {routeFirstSegments: './src/libs/getRouteFirstSegments.ts'}},
                output: {target: 'node', distPath: {root: outputDirectory}, filename: {js: '[name].mjs'}, cleanDistPath: false, minify: false},
                performance: {printFileSize: false},
                // The bundle is thrown away, so it is always built from scratch, which takes well under a second
                tools: {...shared.tools, rspack: [shared.tools?.rspack ?? [], {cache: false}].flat()},
            },
        });
        await rsbuild.build();
        const bundleURL = pathToFileURL(path.join(outputDirectory, 'routeFirstSegments.mjs')).href;
        const output = execFileSync('node', ['--no-warnings', '--input-type=module', '--eval', PRINT_SEGMENTS_SCRIPT, bundleURL], {encoding: 'utf8'});
        const segments: unknown = JSON.parse(output);
        if (!Array.isArray(segments) || !segments.every((segment): segment is string => typeof segment === 'string')) {
            throw new Error(`Expected the route segments as a JSON array of strings, got: ${output}`);
        }
        return segments;
    } finally {
        fs.rmSync(outputDirectory, {recursive: true, force: true});
    }
}

export default getRouteFirstSegmentsFromBuild;
