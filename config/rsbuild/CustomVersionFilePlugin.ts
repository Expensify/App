import type {Compiler} from '@rspack/core';

import fs from 'fs';
import path from 'path';

// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
// eslint-disable-next-line @dword-design/import-alias/prefer-alias
import {getPackageJsonVersion} from '../../.github/libs/versionUpdater.ts';
import packageJson from '../../package.json' with {type: 'json'};

const APP_VERSION = packageJson.version;

/**
 * Custom rspack plugin that writes the app version (from package.json) and the rspack hash to './version.json'
 */
class CustomVersionFilePlugin {
    apply(compiler: Compiler) {
        compiler.hooks.done.tap(this.constructor.name, () => {
            // Node 26 loads the rsbuild TS config as native ESM, where CommonJS globals like
            // __dirname don't exist, so resolve the dist directory from the compiler instead.
            const versionPath = path.join(compiler.outputPath, 'version.json');

            fs.promises
                .mkdir(path.dirname(versionPath), {recursive: true})
                .then(() => fs.promises.readFile(versionPath, 'utf8'))
                .then((existingVersion) => {
                    const version = getPackageJsonVersion(JSON.parse(existingVersion));

                    if (version !== APP_VERSION) {
                        fs.promises.writeFile(versionPath, JSON.stringify({version: APP_VERSION}), 'utf8');
                    }
                })
                .catch((err: NodeJS.ErrnoException) => {
                    if (err.code === 'ENOENT') {
                        // if file doesn't exist
                        fs.promises.writeFile(versionPath, JSON.stringify({version: APP_VERSION}), 'utf8');
                    } else {
                        throw err;
                    }
                });
        });
    }
}

export default CustomVersionFilePlugin;
