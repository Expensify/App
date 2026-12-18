/**
 * Writes the first path segments of New Expensify's routes, as a JSON array, to the file named by the first argument.
 * A deploy sends them to Expensify Classic's repository, which answers with the ones Classic also serves.
 */
import fs from 'fs';

import getRouteFirstSegmentsFromBuild from '../config/rsbuild/getRouteFirstSegmentsFromBuild';
import {getSharedConfiguration} from '../config/rsbuild/rsbuild.common';

const [outputFile] = process.argv.slice(2);
if (!outputFile) {
    throw new Error('Usage: bun scripts/writeRouteFirstSegments.ts <output file>');
}

fs.writeFileSync(outputFile, JSON.stringify(await getRouteFirstSegmentsFromBuild(getSharedConfiguration({}))));
