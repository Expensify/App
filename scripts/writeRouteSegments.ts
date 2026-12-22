/**
 * Writes the first path segments of New Expensify's routes, and which of them are a whole route path, as a JSON object to the file named
 * by the first argument. A deploy sends them to Expensify Classic's repository, which answers with the ones that are also Classic's paths.
 */
import fs from 'fs';

import {getRouteSegmentsFromBuild} from '../config/rsbuild/getRouteFirstSegmentsFromBuild';
import {getSharedConfiguration} from '../config/rsbuild/rsbuild.common';

const [outputFile] = process.argv.slice(2);
if (!outputFile) {
    throw new Error('Usage: bun scripts/writeRouteSegments.ts <output file>');
}

fs.writeFileSync(outputFile, JSON.stringify(await getRouteSegmentsFromBuild(getSharedConfiguration({}))));
