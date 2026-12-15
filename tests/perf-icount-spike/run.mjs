#!/usr/bin/env node
/**
 * Spike runner: runs the existing Reassure suites under several "arms" (clock + node flags), interleaved, so the
 * same code is measured several times per arm. Each run writes a Reassure .perf file; analyze.mjs reads them.
 *
 *   node tests/perf-icount-spike/run.mjs --arms A,C --suite render --repeats 6 --out <dir> [--tag base-] [--start 1] [testPathPattern ...]
 *
 * Arms (see REPORT.md):
 *   A  time (normal Reassure), Reassure's node flags
 *   B  instructions, Reassure's node flags
 *   C  instructions, + --jitless --single-threaded --predictable
 *   D  instructions, --no-opt --no-maglev --no-sparkplug instead of --max-opt=1
 *   E  C + --predictable-gc-schedule
 *   F  instructions, --jitless only (GC helper threads stay on)
 *   G  C + --no-incremental-marking
 *   H  G + --hash-seed=1 --random-seed=1
 *   I  H + deterministic Date (ICOUNT_FREEZE_DATE)
 *   J  H + fixed 128 MB semi-space + gc() before each measureFunction run, so no scavenge lands inside a measured run
 *   K  J with a minor gc (young generation only) instead of a full one, which also drops bytecode and inline caches
 *   L  J without any gc before measureFunction runs
 *   M  K with --no-opt --no-maglev --no-sparkplug instead of --jitless: WebAssembly still works, so Jest needs no workarounds
 * Env passthrough: ICOUNT_SEED (seed falso), ICOUNT_CLOCK_MODE=thread|process (default thread).
 */
import {spawnSync} from 'node:child_process';
import {appendFileSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

// Same as reassure-cli/lib/commonjs/utils/node.js for Node >= 20.
const REASSURE_FLAGS = ['--expose-gc', '--no-concurrent-sweeping', '--max-old-space-size=4096'];
const ARMS = {
    A: {clock: 'time', flags: [...REASSURE_FLAGS, '--max-opt=1']},
    B: {clock: 'instructions', flags: [...REASSURE_FLAGS, '--max-opt=1']},
    C: {clock: 'instructions', flags: [...REASSURE_FLAGS, '--jitless', '--single-threaded', '--predictable', '--require', path.join(here, 'noWasmPreload.cjs')]},
    D: {clock: 'instructions', flags: [...REASSURE_FLAGS, '--no-opt', '--no-maglev', '--no-sparkplug']},
    // C plus a fixed GC schedule (heap growing, idle and memory-reducer GCs no longer depend on wall time).
    // --jitless alone: GC keeps its helper threads, which the thread counter does not see.
    F: {clock: 'instructions', flags: [...REASSURE_FLAGS, '--jitless', '--require', path.join(here, 'noWasmPreload.cjs')]},
    // C without incremental marking: under --single-threaded, marking steps run inside the measured code.
    G: {clock: 'instructions', flags: [...REASSURE_FLAGS, '--jitless', '--single-threaded', '--predictable', '--no-incremental-marking', '--require', path.join(here, 'noWasmPreload.cjs')]},
    // G plus fixed hash and Math.random seeds, so string/hash table layout is the same in every process.
    H: {
        clock: 'instructions',
        flags: [
            ...REASSURE_FLAGS,
            '--jitless',
            '--single-threaded',
            '--predictable',
            '--no-incremental-marking',
            '--hash-seed=1',
            '--random-seed=1',
            '--require',
            path.join(here, 'noWasmPreload.cjs'),
        ],
    },
    // H plus a deterministic Date (see clockSetup.js), so fixtures built from "now" are the same in every run.
    I: {
        clock: 'instructions',
        env: {ICOUNT_FREEZE_DATE: '1'},
        flags: [
            ...REASSURE_FLAGS,
            '--jitless',
            '--single-threaded',
            '--predictable',
            '--no-incremental-marking',
            '--hash-seed=1',
            '--random-seed=1',
            '--require',
            path.join(here, 'noWasmPreload.cjs'),
        ],
    },
    // H plus a fixed 128 MB young generation and gc() before each measureFunction run (clockSetup.js): a run never needs a
    // scavenge, whose work V8 hands to whichever thread (main or platform worker) picks the job first. Only main-thread work counts.
    J: {
        clock: 'instructions',
        env: {ICOUNT_GC_EACH_RUN: '1'},
        flags: [
            ...REASSURE_FLAGS,
            '--jitless',
            '--single-threaded',
            '--predictable',
            '--no-incremental-marking',
            '--hash-seed=1',
            '--random-seed=1',
            '--min-semi-space-size=128',
            '--max-semi-space-size=128',
            '--require',
            path.join(here, 'noWasmPreload.cjs'),
        ],
    },
    // J with a minor gc only (K), or with no gc before function runs (L).
    K: {
        clock: 'instructions',
        env: {ICOUNT_GC_EACH_RUN: 'minor'},
        flags: [
            ...REASSURE_FLAGS,
            '--jitless',
            '--single-threaded',
            '--predictable',
            '--no-incremental-marking',
            '--hash-seed=1',
            '--random-seed=1',
            '--min-semi-space-size=128',
            '--max-semi-space-size=128',
            '--require',
            path.join(here, 'noWasmPreload.cjs'),
        ],
    },
    L: {
        clock: 'instructions',
        flags: [
            ...REASSURE_FLAGS,
            '--jitless',
            '--single-threaded',
            '--predictable',
            '--no-incremental-marking',
            '--hash-seed=1',
            '--random-seed=1',
            '--min-semi-space-size=128',
            '--max-semi-space-size=128',
            '--require',
            path.join(here, 'noWasmPreload.cjs'),
        ],
    },
    // K without --jitless: interpreter only, but WebAssembly still works, so Jest needs no workarounds (no .gen copies,
    // no lexer swap, no warm cache).
    M: {
        clock: 'instructions',
        env: {ICOUNT_GC_EACH_RUN: 'minor', ICOUNT_PLAIN_JEST: '1'},
        flags: [
            ...REASSURE_FLAGS,
            '--no-opt',
            '--no-maglev',
            '--no-sparkplug',
            '--single-threaded',
            '--predictable',
            '--no-incremental-marking',
            '--hash-seed=1',
            '--random-seed=1',
            '--min-semi-space-size=128',
            '--max-semi-space-size=128',
        ],
    },
    E: {clock: 'instructions', flags: [...REASSURE_FLAGS, '--jitless', '--single-threaded', '--predictable', '--predictable-gc-schedule', '--require', path.join(here, 'noWasmPreload.cjs')]},
};

function parseArgs(argv) {
    const options = {arms: ['C'], suite: 'render', repeats: 1, out: path.join(root, '.reassure', 'icount-spike'), patterns: [], tag: '', start: 1};
    for (let index = 0; index < argv.length; index++) {
        const arg = argv[index];
        if (arg === '--arms') options.arms = argv[++index].split(',');
        else if (arg === '--suite') options.suite = argv[++index];
        else if (arg === '--repeats') options.repeats = Number(argv[++index]);
        else if (arg === '--out') options.out = path.resolve(argv[++index]);
        else if (arg === '--tag') options.tag = argv[++index];
        else if (arg === '--start') options.start = Number(argv[++index]);
        else if (arg === '--timeout') options.timeoutSeconds = Number(argv[++index]);
        else options.patterns.push(arg);
    }
    return options;
}

// Plain-JS copies of jest/*.ts infra files, so --jitless runs can load them (see prepare.mjs).
process.removeAllListeners('warning');
await import('./prepare.mjs');

const options = parseArgs(process.argv.slice(2));
mkdirSync(options.out, {recursive: true});
const timingsFile = path.join(options.out, 'wall.csv');

for (let repeat = options.start; repeat < options.start + options.repeats; repeat++) {
    for (const armName of options.arms) {
        const arm = ARMS[armName];
        const label = `${options.tag}${armName}-${options.suite}-${repeat}`;
        const outputFile = path.join(options.out, `${label}.perf`);
        rmSync(outputFile, {force: true});
        writeFileSync(outputFile, `${JSON.stringify({metadata: {arm: armName, suite: options.suite, repeat, flags: arm.flags}})}\n`);
        const args = [...arm.flags, path.join(root, 'node_modules/jest/bin/jest.js'), '--runInBand', '--config', path.join(here, 'jest.config.js'), ...options.patterns];
        const env = {
            ...process.env,
            NODE_OPTIONS: '--experimental-vm-modules',
            ICOUNT_SUITE: options.suite,
            REASSURE_OUTPUT_FILE: outputFile,
            REASSURE_SILENT: 'true',
        };
        Object.assign(env, arm.env ?? {});
        if (arm.clock === 'instructions') env.ICOUNT_CLOCK = process.env.ICOUNT_CLOCK_MODE ?? 'thread';
        else delete env.ICOUNT_CLOCK;
        const started = Date.now();
        const result = spawnSync(process.execPath, args, {
            cwd: root,
            env,
            stdio: ['ignore', 'pipe', 'pipe'],
            encoding: 'utf8',
            maxBuffer: 1 << 28,
            timeout: options.timeoutSeconds ? options.timeoutSeconds * 1000 : undefined,
            killSignal: 'SIGKILL',
        });
        const seconds = ((Date.now() - started) / 1000).toFixed(1);
        writeFileSync(path.join(options.out, `${label}.log`), `${result.stdout}\n${result.stderr}`);
        appendFileSync(timingsFile, `${label},${armName},${options.suite},${repeat},${seconds},${result.status}\n`);
        const summary = /Tests:.*$/m.exec(result.stderr)?.[0] ?? 'no summary';
        console.log(`${label}: ${seconds}s exit=${result.status} ${summary}`);
    }
}
