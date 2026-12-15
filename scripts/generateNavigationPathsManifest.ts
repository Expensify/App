#!/usr/bin/env bun

/**
 * Writes `src/libs/navigationPaths.manifest.json`: the source and flags of the app-only patterns in `src/libs/NavigationPaths.ts`.
 * The experience router reads paths from that manifest, because it is built outside this repository and can only take data from it.
 *
 * Usage: npm run generate-navigation-paths-manifest
 */
import fs from 'fs';
import path from 'path';

import getNavigationPathsManifest from './utils/getNavigationPathsManifest';

const MANIFEST_FILE = path.join(__dirname, '..', 'src', 'libs', 'navigationPaths.manifest.json');

const manifest = getNavigationPathsManifest();

fs.writeFileSync(MANIFEST_FILE, `${JSON.stringify(manifest, null, 4)}\n`);
console.log(`Wrote ${manifest.appOnly.length} app-only patterns to ${path.relative(process.cwd(), MANIFEST_FILE)}`);
