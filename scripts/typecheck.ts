#!/usr/bin/env bun

/**
 * Type-check the repo with the TypeScript 7 native compiler.
 *
 *   bun scripts/typecheck.ts                   -> check every project the root solution references
 *   bun scripts/typecheck.ts tsconfig.bun.json -> check just the named project
 *
 * The project list comes from the `references` in the root `tsconfig.json`, so a project joins CI by
 * being referenced there and nowhere else.
 *
 * Every project is checked even after one fails, so a single run reports every error in the repo.
 * Projects are checked concurrently, which is why this fans out `tsc --build` per project instead of
 * running `tsc --build tsconfig.json` once: build mode walks a solution sequentially.
 *
 * Every project must have 0 errors, except the native app project, which is compared with a per-file
 * baseline of known errors (see scripts/utils/TypecheckBaseline.ts), must never load the DOM lib, and
 * must resolve every import.
 *
 *   TYPECHECK_BASELINE_UPDATE=src/a.ts,src/b.ts bun scripts/typecheck.ts -> set the baseline rows for those files to their current errors
 *   TYPECHECK_BASELINE_UPDATE=ALL bun scripts/typecheck.ts               -> rewrite every baseline row to the current errors
 *   TYPECHECK_BASELINE_RECORD_INCREASES=1 bun scripts/typecheck.ts       -> record higher counts in the baseline instead of failing (the `main` run; `1` or `true`)
 */
import {$} from 'bun';
import CLI from 'expensify-common/CLI';
import {existsSync, readdirSync} from 'fs';
import path from 'path';

import type {UpdateScope} from './utils/TypecheckBaseline';

import findDomLibraries from './utils/findDomLibraries';
import TypecheckBaseline from './utils/TypecheckBaseline';

const projectRoot = `${import.meta.dir}/..`;

// typescript-eslint still needs the TypeScript 6 compiler API, so it requires `@typescript/typescript6`
// (see the patches under patches/@typescript-eslint/). The root `typescript` package is TypeScript 7.
// Invoke that bin by path so a leftover `.bin/tsc` from `@typescript/old` cannot win.
const tsc = `${projectRoot}/node_modules/typescript/bin/tsc`;

const NATIVE_PROJECT = 'tsconfig.app.native.json';
const NATIVE_BASELINE_PATH = 'config/typescript/native-baseline.tsv';
const UPDATE_FILES_COMMAND = 'TYPECHECK_BASELINE_UPDATE=<path>[,<path>...] npm run typecheck';
const UPDATE_ALL_COMMAND = 'TYPECHECK_BASELINE_UPDATE=ALL npm run typecheck';

type ProjectOutcome = {
    passed: boolean;
    output: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

/** `Array.isArray` narrows to `any[]`, which loses the `unknown` we are trying to validate. */
function isUnknownArray(value: unknown): value is unknown[] {
    return Array.isArray(value);
}

/**
 * Pull the `references[].path` list out of a `tsc --showConfig` payload.
 *
 * Every entry is validated rather than filtered: silently dropping a malformed reference would
 * silently drop a project out of the typecheck gate.
 */
function readReferencePaths(config: unknown): string[] {
    if (!isRecord(config) || !isUnknownArray(config.references)) {
        throw new Error('tsconfig.json has no `references` array, so there is nothing to type-check.');
    }
    return config.references.map((reference, index) => {
        if (!isRecord(reference) || typeof reference.path !== 'string' || reference.path === '') {
            throw new Error(`tsconfig.json is malformed at references[${index}]: every reference needs a non-empty string "path".`);
        }
        return reference.path;
    });
}

/**
 * The projects the root solution references, relative to the repo root.
 *
 * `--showConfig` is how we read them: the root config carries comments, so it is not plain JSON, and
 * TypeScript 7 does not yet expose a compiler API we could parse it with.
 */
async function getReferencedProjects(): Promise<string[]> {
    const result = await $`${tsc} -p tsconfig.json --showConfig`.cwd(projectRoot).quiet().nothrow();
    if (result.exitCode !== 0) {
        throw new Error(`Could not read the projects referenced by tsconfig.json:\n${result.stderr.toString()}`);
    }
    const references = readReferencePaths(JSON.parse(result.stdout.toString()));
    if (references.length === 0) {
        throw new Error('tsconfig.json references no projects, so there is nothing to type-check.');
    }
    assertEveryRootProjectIsReferenced(references);
    return references;
}

/**
 * Fail loudly when a root-level project is missing from `tsconfig.json`'s `references`.
 *
 * `tsc --showConfig` drops a malformed reference (say, a misspelled `path` key) without reporting
 * anything, which would quietly take that project out of the typecheck gate. This turns both that
 * and "added a project but forgot to reference it" into an error.
 */
function assertEveryRootProjectIsReferenced(references: string[]) {
    const referenced = new Set(references.map((reference) => path.basename(reference)));
    const unreferenced = readdirSync(projectRoot)
        // `tsconfig.base.json` holds shared options rather than files, so it is not a project.
        .filter((entry) => /^tsconfig\..+\.json$/.test(entry) && entry !== 'tsconfig.base.json')
        .filter((entry) => !referenced.has(entry));
    if (unreferenced.length > 0) {
        throw new Error(`These projects are not referenced by tsconfig.json, so nothing type-checks them: ${unreferenced.join(', ')}`);
    }
}

function pluralize(count: number, noun: string): string {
    return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function isNativeProject(project: string): boolean {
    return path.normalize(project) === NATIVE_PROJECT;
}

/**
 * Compare the native project's errors with the checked-in baseline.
 *
 * Only errors in files over their recorded count are printed: the known ones would bury the new ones.
 * Lower counts are written back only in CI, so the `main` run can commit them, the same way the lint
 * seatbelt is tightened (contributingGuides/LINTING.md#seatbelt). Locally the worktree stays clean.
 *
 * `TYPECHECK_BASELINE_UPDATE` rewrites the rows it names before the comparison, so every other file is
 * still held to its row. Imports that don't resolve fail in every mode, and a run that has any writes nothing.
 *
 * `TYPECHECK_BASELINE_RECORD_INCREASES` is for the run on `main`. A pull request is only type-checked when it is
 * opened or updated, so one that was green before another change landed can merge with native errors nobody saw.
 * Failing on `main` would stop every deploy until someone re-baselined, so that run records the higher counts and
 * reports them, and pull requests stay the place where new errors are refused.
 */
async function checkNativeBaseline(output: string, exitCode: number): Promise<ProjectOutcome> {
    // Errors from a run that stopped early could make files look fixed, and CI would then lower their rows on main.
    if (!TypecheckBaseline.isFinishedRun(exitCode)) {
        return {
            passed: false,
            output: [output, `tsc exited with code ${exitCode} before it finished, so its errors may be incomplete. ${NATIVE_BASELINE_PATH} was not compared or written.`]
                .filter(Boolean)
                .join('\n\n'),
        };
    }

    const {errorsByFile, unlocatedErrors} = TypecheckBaseline.parseErrors(output);

    // A non-zero exit without a single error we can read means tsc itself failed, so show everything it printed.
    if (unlocatedErrors.length > 0 || (exitCode !== 0 && errorsByFile.size === 0)) {
        return {passed: false, output};
    }

    let updateScope: UpdateScope | undefined;
    try {
        updateScope = TypecheckBaseline.parseUpdateScope(process.env.TYPECHECK_BASELINE_UPDATE);
    } catch (error) {
        return {passed: false, output: error instanceof Error ? error.message : String(error)};
    }

    const {baselineErrorsByFile, missingModuleErrors} = TypecheckBaseline.separateMissingModuleErrors(errorsByFile);
    const counts = TypecheckBaseline.countErrors(baselineErrorsByFile);
    const totalErrors = [...counts.values()].reduce((sum, count) => sum + count, 0);
    const lines: string[] = [];

    if (missingModuleErrors.length > 0) {
        lines.push(
            ...missingModuleErrors,
            '',
            `${pluralize(missingModuleErrors.length, 'import')} in the native project ${missingModuleErrors.length === 1 ? "doesn't" : "don't"} resolve.`,
            'Web-only files are named `.web`, so shared code that imports one breaks the iOS and Android bundles.',
            `These errors always fail and are never added to ${NATIVE_BASELINE_PATH}. Import a file that exists on every platform,`,
            'or move the import into a `.web` file.',
            '',
        );
    }

    const baselineFile = Bun.file(`${projectRoot}/${NATIVE_BASELINE_PATH}`);
    const hasBaselineFile = await baselineFile.exists();
    if (!hasBaselineFile && updateScope !== TypecheckBaseline.UPDATE_ALL) {
        return {passed: false, output: [...lines, `${NATIVE_BASELINE_PATH} is missing. Run \`${UPDATE_ALL_COMMAND}\` to create it.`].join('\n')};
    }

    let baseline = new Map<string, number>();
    if (hasBaselineFile) {
        try {
            baseline = TypecheckBaseline.parseBaseline(await baselineFile.text());
        } catch (error) {
            // A merge conflict marker left in the file is the usual cause, so say how to recover instead of printing a stack trace.
            return {
                passed: false,
                output: [
                    ...lines,
                    `${NATIVE_BASELINE_PATH} can't be read: ${error instanceof Error ? error.message : String(error)}`,
                    `If it has merge conflict markers, take main's copy with \`git checkout origin/main -- ${NATIVE_BASELINE_PATH}\` and run \`npm run typecheck\` again.`,
                ].join('\n'),
            };
        }
    }

    const run = TypecheckBaseline.planBaselineRun({
        counts,
        baseline,
        updateScope,
        shouldRecordIncreases: TypecheckBaseline.parseRecordIncreases(process.env.TYPECHECK_BASELINE_RECORD_INCREASES),
        isCI: !!process.env.CI,
        hasMissingModuleErrors: missingModuleErrors.length > 0,
        fileExists: (file) => existsSync(`${projectRoot}/${file}`),
    });
    const {update, recorded, exceeded, improved} = run;

    if (run.missingFiles.length > 0) {
        lines.push(
            `TYPECHECK_BASELINE_UPDATE names files that don't exist and have no row in ${NATIVE_BASELINE_PATH}:`,
            ...run.missingFiles.map((file) => `    ${file}`),
            `Nothing was written. ${TypecheckBaseline.UPDATE_FORMS}. Paths are relative to the repo root.`,
        );
        return {passed: false, output: lines.join('\n')};
    }

    if (run.baselineToWrite) {
        await Bun.write(baselineFile, TypecheckBaseline.serializeBaseline(run.baselineToWrite));
    }

    if (run.isWriteBlocked) {
        lines.push(
            `Nothing was written to ${NATIVE_BASELINE_PATH}. An import that doesn't resolve types everything it imports as \`any\`,`,
            'which hides errors, so the counts could be too low. Fix the imports above and run it again.',
            '',
        );
    }

    if (update && updateScope) {
        lines.push(
            `Updated ${pluralize(update.changed.length, 'row')} in ${NATIVE_BASELINE_PATH}${update.changed.length > 0 ? '. Commit it with your change.' : ': it already matched.'}`,
            ...(updateScope === TypecheckBaseline.UPDATE_ALL ? [] : update.changed.map(({file, count, allowed}) => `    ${file}: ${allowed} -> ${count}`)),
        );
    }

    if (recorded.length > 0) {
        const summary = `Recorded ${pluralize(recorded.length, 'file')} with more native type errors than ${NATIVE_BASELINE_PATH} allowed`;
        if (process.env.GITHUB_ACTIONS) {
            // A workflow command, so the increase shows up as an annotation on the run instead of only in its log.
            lines.push(`::warning title=Native typecheck baseline raised::${summary}: ${recorded.map(({file}) => file).join(', ')}`);
        }
        lines.push(`${summary}:`, ...recorded.map(({file, count, allowed}) => `    ${file}: ${allowed} -> ${count}`), '');
    }

    if (exceeded.length > 0) {
        lines.push(
            ...exceeded.flatMap(({file}) => baselineErrorsByFile.get(file) ?? []),
            '',
            `These files have more native type errors than ${NATIVE_BASELINE_PATH} allows:`,
            ...exceeded.map(({file, count, allowed}) => `    ${file}: ${pluralize(count, 'error')}, ${allowed} allowed`),
            '',
            'Fix the new errors. If you moved or renamed a file that already had errors, name it in',
            `\`${UPDATE_FILES_COMMAND}\` and commit the baseline with your change.`,
        );
    }

    if (improved.length > 0) {
        if (run.isTightened) {
            lines.push(`Tightened ${NATIVE_BASELINE_PATH} for ${pluralize(improved.length, 'file')} with fewer errors.`);
        } else {
            lines.push(
                `${pluralize(improved.length, 'file')} with fewer native type errors than ${NATIVE_BASELINE_PATH} records.`,
                `The baseline is tightened automatically on main after merge; to do it now, name the files in \`${UPDATE_FILES_COMMAND}\`.`,
            );
        }
    }

    const knownErrors = `${pluralize(totalErrors, 'known native type error')} in ${pluralize(counts.size, 'file')}`;
    if (recorded.length > 0) {
        lines.push(`${knownErrors}, within the baseline after recording the increases above.`);
    } else if (exceeded.length === 0) {
        lines.push(`${knownErrors}, all within the baseline.`);
    }

    return {passed: run.passed, output: lines.join('\n')};
}

/**
 * Fail when the native project loads the DOM lib.
 *
 * A dependency's `/// <reference lib="dom" />` makes every DOM global type-check in native code without a single error
 * to show for it, so the baseline can't catch it. `--listFilesOnly` skips type-checking, which keeps this to about a second.
 */
async function checkNativeDomLibraries(): Promise<ProjectOutcome> {
    const result = await $`${tsc} -p ${NATIVE_PROJECT} --listFilesOnly --explainFiles`.cwd(projectRoot).quiet().nothrow();
    const output = `${result.stdout.toString()}${result.stderr.toString()}`;
    if (result.exitCode !== 0) {
        return {passed: false, output: `Could not list the files in ${NATIVE_PROJECT}:\n${output}`};
    }

    const domLibraries = findDomLibraries(output);
    if (domLibraries.length === 0) {
        return {passed: true, output: ''};
    }
    return {
        passed: false,
        output: [
            `${NATIVE_PROJECT} loads the DOM lib, so DOM globals would type-check in native code:`,
            ...domLibraries.flatMap(({file, reasons}) => [`    ${file}`, ...reasons.map((reason) => `        ${reason}`)]),
            'Remove the reference, or patch the dependency that adds it.',
        ].join('\n'),
    };
}

// Benchmark knobs, read from the environment so one CI matrix can compare settings side by side.
// tsgo checks each project with 4 checker threads by default; the TypeScript 7 announcement suggests
// fewer on CI runners: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/.
// An empty TYPECHECK_CHECKERS leaves tsgo's default.
const CHECKERS_PER_PROJECT = process.env.TYPECHECK_CHECKERS ?? '2';
// Jest is the longest project, so it can get its own checker count. Empty or unset means CHECKERS_PER_PROJECT.
const JEST_CHECKERS = process.env.TYPECHECK_JEST_CHECKERS || CHECKERS_PER_PROJECT;

// How many `tsc --build` processes run at once. Empty or unset means every project at once.
const MAX_CONCURRENT_BUILDS = Number(process.env.TYPECHECK_MAX_CONCURRENT_BUILDS) || Number.POSITIVE_INFINITY;

// Most expensive first, so a concurrency limit never leaves a big project waiting behind small ones.
const PROJECT_COST_ORDER = [
    'tsconfig.jest.json',
    'tsconfig.app.web.json',
    'tsconfig.app.native.json',
    'server/victory-chart-renderer',
    'tsconfig.bun.json',
    'tsconfig.node.json',
    'tsconfig.worker.json',
];

function projectCostRank(project: string): number {
    const rank = PROJECT_COST_ORDER.indexOf(path.normalize(project));
    return rank === -1 ? PROJECT_COST_ORDER.length : rank;
}

/**
 * Await every task, with at most `limit` of them started at a time. Returns results in task order.
 */
async function runWithConcurrencyLimit<T>(tasks: Array<() => Promise<T>>, limit: number): Promise<T[]> {
    const results: T[] = new Array(tasks.length);
    let next = 0;
    const workers = Array.from({length: Math.min(limit, tasks.length)}, async () => {
        while (next < tasks.length) {
            const index = next++;
            results[index] = await tasks[index]();
        }
    });
    await Promise.all(workers);
    return results;
}

function tryRun(command: string, args: string[]): string | undefined {
    try {
        const result = Bun.spawnSync([command, ...args]);
        return result.exitCode === 0 ? result.stdout.toString() : undefined;
    } catch {
        return undefined;
    }
}

const runStartedAt = performance.now();
const secondsSinceStart = () => ((performance.now() - runStartedAt) / 1000).toFixed(1);

/**
 * Sample host RAM and swap (Linux `free -m`) every few seconds and the RSS of every tsgo process, and
 * keep the peaks. Local macOS runs have no `free`, so only the RSS part works there.
 */
function startMemorySampler() {
    const peak = {memUsedMB: 0, swapUsedMB: 0, minAvailableMB: Number.POSITIVE_INFINITY, rssByProjectMB: new Map<string, number>()};
    const sample = () => {
        const free = tryRun('free', ['-m']);
        let line = `[typecheck memory] t=${secondsSinceStart()}s`;
        if (free) {
            const mem = /^Mem:\s+(\d+)\s+(\d+)\s+\d+\s+\d+\s+\d+\s+(\d+)/m.exec(free);
            const swap = /^Swap:\s+\d+\s+(\d+)/m.exec(free);
            if (mem) {
                peak.memUsedMB = Math.max(peak.memUsedMB, Number(mem[2]));
                peak.minAvailableMB = Math.min(peak.minAvailableMB, Number(mem[3]));
                line += ` used=${mem[2]}MB available=${mem[3]}MB`;
            }
            if (swap) {
                peak.swapUsedMB = Math.max(peak.swapUsedMB, Number(swap[1]));
                line += ` swap=${swap[1]}MB`;
            }
        }
        // The native tsgo process carries `--build <project>` in its args, so its RSS is attributed to the project.
        const rssParts: string[] = [];
        for (const psLine of (tryRun('ps', ['-eo', 'rss=,args=']) ?? '').split('\n')) {
            const match = /^\s*(\d+)\s+(.*--build\s+(\S+).*)$/.exec(psLine);
            if (!match || match[2].includes('scripts/typecheck')) {
                continue;
            }
            const project = match[3];
            const rssMB = Math.round(Number(match[1]) / 1024);
            if (rssMB < 50) {
                continue;
            }
            peak.rssByProjectMB.set(project, Math.max(peak.rssByProjectMB.get(project) ?? 0, rssMB));
            rssParts.push(`${project}=${rssMB}MB`);
        }
        console.log(`${line}${rssParts.length > 0 ? ` rss: ${rssParts.join(' ')}` : ''}`);
    };
    sample();
    const interval = setInterval(sample, 5000);
    return () => {
        clearInterval(interval);
        sample();
        const rss = [...peak.rssByProjectMB].map(([project, mb]) => `${project}=${mb}MB`).join(' ');
        console.log(
            `[typecheck summary] wall=${secondsSinceStart()}s checkers=${CHECKERS_PER_PROJECT || 'default'} jestCheckers=${JEST_CHECKERS || 'default'} maxConcurrent=${MAX_CONCURRENT_BUILDS} peakUsed=${peak.memUsedMB}MB minAvailable=${peak.minAvailableMB}MB peakSwap=${peak.swapUsedMB}MB peakRss: ${rss}`,
        );
    };
}

/** Type-check one project. Build mode doesn't check a project again when its build info file is current, and prints the errors recorded in that file. */
async function typecheckProject(project: string): Promise<ProjectOutcome> {
    const startedAt = performance.now();
    const checkers = path.normalize(project) === 'tsconfig.jest.json' ? JEST_CHECKERS : CHECKERS_PER_PROJECT;
    let checkersArgs: string[] = [];
    if (checkers === 'single') {
        checkersArgs = ['--singleThreaded'];
    } else if (checkers) {
        checkersArgs = ['--checkers', checkers];
    }
    const result = await $`${tsc} --build ${project} ${checkersArgs}`.cwd(projectRoot).quiet().nothrow();
    console.log(
        `[typecheck timing] ${project}: started t=${((startedAt - runStartedAt) / 1000).toFixed(1)}s, took ${((performance.now() - startedAt) / 1000).toFixed(1)}s, finished t=${secondsSinceStart()}s, exit code ${result.exitCode}`,
    );
    const output = `${result.stdout.toString()}${result.stderr.toString()}`.trim();
    if (isNativeProject(project)) {
        return checkNativeBaseline(output, result.exitCode);
    }
    return {passed: result.exitCode === 0, output};
}

const cli = new CLI({
    positionalArgs: [
        {
            name: 'projects',
            description: 'tsconfig paths to type-check, relative to the repo root',
            variadic: true,
            default: [],
        },
    ],
});

const projects = (cli.positionalArgs.projects.length > 0 ? cli.positionalArgs.projects : await getReferencedProjects()).sort((a, b) => projectCostRank(a) - projectCostRank(b));

const stopMemorySampler = startMemorySampler();
// The DOM-lib check uses `--listFilesOnly`, so it builds no program and does not count against the limit.
const domLibCheck = projects.some(isNativeProject) ? checkNativeDomLibraries().then((outcome) => ({name: `${NATIVE_PROJECT} (DOM lib)`, outcome})) : undefined;
const results = await runWithConcurrencyLimit(
    projects.map((project) => async () => ({name: project, outcome: await typecheckProject(project)})),
    MAX_CONCURRENT_BUILDS,
);
if (domLibCheck) {
    results.push(await domLibCheck);
}
stopMemorySampler();

const failed: string[] = [];
for (const {name, outcome} of results) {
    console.log(`\nType checking ${name}...`);
    if (outcome.output) {
        console.log(outcome.output);
    }
    if (!outcome.passed) {
        failed.push(name);
    }
}

if (failed.length > 0) {
    console.error(`\nType checking failed for: ${failed.join(', ')}`);
    process.exit(1);
}

console.log('\nType checking passed.');
