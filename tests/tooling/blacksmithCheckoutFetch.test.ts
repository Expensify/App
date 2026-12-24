/** Keep `git fetch` fast in CI jobs that check out the repo with Blacksmith's action. See "Fast fetch" in .github/workflows/README.md. */
import {describe, expect, it} from 'bun:test';

import {existsSync, readdirSync, readFileSync} from 'node:fs';
import path from 'node:path';

type Step = {uses?: string; run?: string};
type Workflow = {jobs: Record<string, {steps?: Step[]}>};

const WORKFLOWS_DIR = '.github/workflows';

// No workflow names these two: scripts import the first, and the second is its copy in a bundled action.
const SHARED_GIT_HELPERS = ['scripts/utils/Git.ts', '.github/actions/javascript/getPullRequestIncrementalChanges/index.js'];

const FETCH_COMMAND = /\bgit (?:-\S+ \S+ )*(?:fetch|pull)\b/;
const FAST_FETCH_COMMAND = /\bgit -c core\.alternateRefsCommand=true (?:fetch|pull)\b/;

// Without a depth limit, the mirror's refs save more time than reading them takes. `depthArg` is how the shared helper passes the limit.
const DEPTH_LIMIT = /--depth|--shallow-|\bdepthArg\b/;
const SCRIPT_PATH = /(?:\.github\/)?scripts\/[\w./-]+\.(?:sh|ts)/g;

function findSlowFetches(source: string): string[] {
    return source
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => !/^(?:#|\/\/|\*)/.test(line) && FETCH_COMMAND.test(line) && DEPTH_LIMIT.test(line) && !FAST_FETCH_COMMAND.test(line));
}

/** The commands that run after Blacksmith's checkout, for each job that uses it. */
function getCommandsAfterCheckout(): Array<{job: string; commands: string}> {
    return readdirSync(WORKFLOWS_DIR)
        .filter((file) => file.endsWith('.yml'))
        .flatMap((file) => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- These are the workflow files checked into this repo.
            const workflow = Bun.YAML.parse(readFileSync(path.join(WORKFLOWS_DIR, file), 'utf8')) as Workflow;
            return Object.entries(workflow.jobs).flatMap(([name, {steps = []}]) => {
                const checkoutIndex = steps.findIndex((step) => step.uses?.startsWith('useblacksmith/checkout@'));
                if (checkoutIndex === -1) {
                    return [];
                }
                const commands = steps
                    .slice(checkoutIndex)
                    .map((step) => step.run ?? '')
                    .join('\n');
                return [{job: `${file} (${name})`, commands}];
            });
        });
}

describe('git fetch after a Blacksmith checkout', () => {
    const jobs = getCommandsAfterCheckout();

    it('skips the refs of the checkout mirror in every workflow', () => {
        // Given every job that uses Blacksmith's checkout, which borrows git objects from a full mirror of the repo
        expect(jobs).not.toBeEmpty();

        // When we look for fetches with a depth limit that would first read every ref of that mirror
        const slowFetches = jobs.flatMap(({job, commands}) => findSlowFetches(commands).map((command) => `${job}: ${command}`));

        // Then there are none, because reading those refs takes 15 seconds or more
        expect(slowFetches).toEqual([]);
    });

    it('skips the refs of the checkout mirror in the scripts those workflows run', () => {
        // Given the scripts that run in those jobs, whose fetches are not visible in the workflow file
        const scripts = new Set([...SHARED_GIT_HELPERS, ...jobs.flatMap(({commands}) => commands.match(SCRIPT_PATH) ?? []).filter((script) => existsSync(script))]);

        // When we look for the same fetches in them
        const slowFetches = [...scripts].flatMap((script) => findSlowFetches(readFileSync(script, 'utf8')).map((command) => `${script}: ${command}`));

        // Then there are none, for the same reason
        expect(slowFetches).toEqual([]);
    });
});
