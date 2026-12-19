/**
 * Jest loads the repo's jest/*.ts infra files (resolver, test environment, dependency extractor) with Node's built-in
 * type stripping, which needs WebAssembly, which --jitless turns off. This writes plain-JS copies (types stripped by
 * this normal, non-jitless node) that the spike Jest config uses in every arm.
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const outDir = path.join(here, '.gen');
mkdirSync(outDir, {recursive: true});
for (const name of ['resolver', 'environment', 'dependencyExtractor']) {
    const sourcePath = path.join(root, 'jest', `${name}.ts`);
    // Older trees (detection checks) may not have every file; the Jest config then keeps the repo's own setting.
    if (!existsSync(sourcePath)) {
        continue;
    }
    const source = readFileSync(sourcePath, 'utf8');
    writeFileSync(path.join(outDir, `${name}.mjs`), stripTypeScriptTypes(source, {mode: 'strip'}));
}
