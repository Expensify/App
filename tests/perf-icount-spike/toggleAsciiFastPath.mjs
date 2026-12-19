/**
 * Synthetic known regression for detection checks: removes (slow) or restores (fast) the ASCII early return in
 * StringUtils.normalizeAccents, so every name goes through NFD + a regex. Restore with `git checkout -- src/libs/StringUtils/index.ts`.
 *   node tests/perf-icount-spike/toggleAsciiFastPath.mjs slow|fast
 */
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/libs/StringUtils/index.ts');
const fast = 'function normalizeAccents(text: string) {\n    if (isAscii(text)) {\n        return text;\n    }\n    return text.normalize';
const slow = 'function normalizeAccents(text: string) {\n    return text.normalize';
const source = readFileSync(file, 'utf8');
const [from, to] = process.argv[2] === 'slow' ? [fast, slow] : [slow, fast];
if (!source.includes(from)) {
    throw new Error(`normalizeAccents is not in the expected ${process.argv[2] === 'slow' ? 'fast' : 'slow'} form`);
}
writeFileSync(file, source.replace(from, to));
