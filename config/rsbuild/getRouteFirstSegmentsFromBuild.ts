import type {RsbuildConfig} from '@rsbuild/core';

import {createRsbuild} from '@rsbuild/core';
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';

const dirname = path.dirname(fileURLToPath(import.meta.url));

type RouteSegments = {
    /** The first path segments of New Expensify's routes */
    routeFirstSegments: string[];

    /** The ones among them that are also a whole route path */
    topLevelRoutes: string[];
};

// Importing the linking config starts timers that keep Node running, so the script exits once the segments are printed
const PRINT_SEGMENTS_SCRIPT =
    'const {default: getRouteFirstSegments, getTopLevelRoutes} = await import(process.argv[1]); process.stdout.write(JSON.stringify({routeFirstSegments: [...getRouteFirstSegments()], topLevelRoutes: [...getTopLevelRoutes()]}), () => process.exit(0));';

// The name of the bundle's entry, which the build also gives to the file it writes
const BUNDLE_NAME = 'routeFirstSegments';

const READ_FAILURE_MESSAGE =
    "Could not read New Expensify's routes. The web build runs src/libs/getRouteFirstSegments.ts in Node, and the error above stopped it. If a module needs a browser when it loads, move that code into a function that runs later, or stop importing the module from the routes.";

/**
 * Runs the bundle in Node and returns what it prints.
 */
function runPrintSegmentsScript(bundleURL: string): string {
    try {
        return execFileSync('node', ['--no-warnings', '--enable-source-maps', '--input-type=module', '--eval', PRINT_SEGMENTS_SCRIPT, bundleURL], {encoding: 'utf8'});
    } catch (error) {
        throw new Error(READ_FAILURE_MESSAGE, {cause: error});
    }
}

/**
 * Parses what the bundle printed. Returns undefined for text that isn't JSON, such as what a module prints while it loads, so the caller reports it.
 */
function parseSegments(output: string): unknown {
    try {
        return JSON.parse(output);
    } catch {
        return undefined;
    }
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isRouteSegments(value: unknown): value is RouteSegments {
    if (typeof value !== 'object' || value === null || !('routeFirstSegments' in value) || !('topLevelRoutes' in value)) {
        return false;
    }
    const {routeFirstSegments, topLevelRoutes} = value;
    return isStringArray(routeFirstSegments) && routeFirstSegments.length > 0 && isStringArray(topLevelRoutes);
}

/**
 * Reads the first path segments of New Expensify's routes from the linking config, and which of them are a whole route path. The config only
 * resolves with the web build's module aliases and loaders, so `src/libs/getRouteFirstSegments.ts` is bundled with them for Node and run
 * in a separate process.
 */
async function getRouteSegmentsFromBuild(shared: RsbuildConfig): Promise<RouteSegments> {
    const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'route-first-segments-'));
    try {
        const rsbuild = await createRsbuild({
            cwd: path.resolve(dirname, '../..'),
            rsbuildConfig: {
                ...shared,
                source: {...shared.source, entry: {[BUNDLE_NAME]: './src/libs/getRouteFirstSegments.ts'}},
                // The source map lets a failed load name the source file and line
                output: {target: 'node', distPath: {root: outputDirectory}, filename: {js: '[name].mjs'}, cleanDistPath: false, minify: false, sourceMap: {js: 'source-map'}},
                performance: {printFileSize: false},
                // The bundle is thrown away, so it is always built from scratch, which takes well under a second
                tools: {...shared.tools, rspack: [shared.tools?.rspack ?? [], {cache: false}].flat()},
            },
        });
        await rsbuild.build();
        const output = runPrintSegmentsScript(pathToFileURL(path.join(outputDirectory, `${BUNDLE_NAME}.mjs`)).href);
        const segments = parseSegments(output);
        if (!isRouteSegments(segments)) {
            throw new Error(`Expected the route segments as a JSON object with a non-empty routeFirstSegments array and a topLevelRoutes array of strings, got: ${output}`);
        }
        return segments;
    } finally {
        fs.rmSync(outputDirectory, {recursive: true, force: true});
    }
}

/**
 * Reads the first path segments of New Expensify's routes from the linking config.
 */
async function getRouteFirstSegmentsFromBuild(shared: RsbuildConfig): Promise<string[]> {
    return (await getRouteSegmentsFromBuild(shared)).routeFirstSegments;
}

export default getRouteFirstSegmentsFromBuild;
export {getRouteSegmentsFromBuild};
