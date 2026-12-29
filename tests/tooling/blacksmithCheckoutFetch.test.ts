/** Keep `git fetch` fast in CI jobs that check out the repo with Blacksmith's action. See "Fast fetch" in .github/workflows/README.md. */
import {describe, expect, it} from 'bun:test';

import {readFileSync} from 'node:fs';

const CI_FILES = new Bun.Glob('{.github,scripts}/**/*.{yml,sh,ts,js,mjs}');
const FAST_FETCH_SETTING = '-c core.alternateRefsCommand=true';

// Fetches that get more history can need the mirror's refs, see the README. `depthArg` is how scripts/utils/Git.ts passes the limit.
const DEPTH_LIMITED_FETCH = /\bgit\s.*\b(?:fetch|pull)\s.*(?:--depth|\bdepthArg\b)/;

function findSlowFetches(source: string): string[] {
    return source
        .replaceAll(/\\\n\s*/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => !/^(?:#|\/\/|\*)/.test(line) && DEPTH_LIMITED_FETCH.test(line) && !line.includes(FAST_FETCH_SETTING));
}

describe('git fetch after a Blacksmith checkout', () => {
    it.each([
        ['on one line', 'git fetch origin main --depth=1'],
        ['split over two lines', 'git fetch origin main \\\n    --depth=1'],
        ['with another git option', 'git --no-pager fetch origin main --depth=1'],
    ])('finds a slow fetch %s', (_, command) => {
        // Given a fetch with a depth limit and without the setting, in a form that a workflow can use
        // When we look for slow fetches
        const slowFetches = findSlowFetches(command);

        // Then it is found, because a form we miss would stay slow without anyone noticing
        expect(slowFetches).toHaveLength(1);
    });

    it('skips the refs of the checkout mirror in every workflow, action and script', () => {
        // Given all files that can run git in CI. The setting changes nothing without a mirror, so it doesn't matter which checkout a job uses
        const files = [...CI_FILES.scanSync({dot: true})].filter((file) => !file.includes('node_modules'));

        // When we look for fetches with a depth limit that would first read every ref of that mirror
        const slowFetches = files.flatMap((file) => findSlowFetches(readFileSync(file, 'utf8')).map((command) => `${file}: ${command}`));

        // Then there are none, because reading those refs takes 15 seconds or more
        expect(files).toContain('.github/workflows/knip.yml');
        expect(slowFetches).toEqual([]);
    });
});
