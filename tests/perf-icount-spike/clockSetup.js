/**
 * Spike: swaps the clock Reassure reads for a CPU instruction counter, so every existing Reassure test reports
 * instructions (in millions) instead of milliseconds, without touching the tests or Reassure.
 *
 * Reassure reads `require('perf_hooks').performance.now()` in two places:
 *   - measureFunction / measureAsyncFunction: measure-helpers.js getCurrentTime()
 *   - measureRenders: polyfills.js sets global.performance.now to it, React's Scheduler `now()` reads that, and
 *     React Profiler's `actualDuration` is built from it.
 * Jest hands test code the real `perf_hooks` core module, so overriding `now` on it covers both.
 *
 * ICOUNT_CLOCK=thread  (default when set) instructions of the calling (JS) thread only
 * ICOUNT_CLOCK=process all threads of the process (macOS proc_pid_rusage)
 * ICOUNT_SEED=1        seed @ngneat/falso so fixtures are the same in every run
 * ICOUNT_FREEZE_DATE=1 deterministic Date (fixed start, +1 ms per read)
 * ICOUNT_GC_EACH_RUN=1 gc() before each measureFunction / measureAsyncFunction run
 */
const path = require('path');

const mode = process.env.ICOUNT_CLOCK;
if (mode && mode !== 'time') {
    // Loaded with the outer Node require so the native addon is not put through Jest's module registry.
    const counter = require(path.join(__dirname, 'addon', 'build', 'icount.node'));
    const read = mode === 'process' ? counter.processInstructions : counter.threadInstructions;
    const scale = Number(process.env.ICOUNT_SCALE ?? 1e6);
    const perf = require('perf_hooks').performance;
    perf.now = () => read() / scale;
    global.__ICOUNT_CLOCK__ = `${counter.backend()}:${mode}`;
}

// ICOUNT_GC_EACH_RUN=1: gc() before each measureFunction/measureAsyncFunction run, so every run starts with an empty young
// generation (measureRenders already collects between runs). Both read the clock twice per run: start, then end.
if (process.env.ICOUNT_GC_EACH_RUN && typeof global.gc === 'function') {
    const helpers = require(path.join(path.dirname(require.resolve('@callstack/reassure-measure')), 'measure-helpers.js'));
    const readClock = helpers.getCurrentTime;
    let isRunStart = true;
    helpers.getCurrentTime = () => {
        if (isRunStart) {
            // ICOUNT_GC_EACH_RUN=minor only empties the young generation; a full gc() also flushes bytecode and inline caches.
            global.gc(process.env.ICOUNT_GC_EACH_RUN === 'minor' ? {type: 'minor'} : undefined);
            global.__ICOUNT_GC_RUNS__ = (global.__ICOUNT_GC_RUNS__ ?? 0) + 1;
        }
        isRunStart = !isRunStart;
        return readClock();
    };
}

// Deterministic Date: starts at a fixed instant and moves 1 ms per read, so fixtures built from "now" are identical
// in every run while time still moves forward for code that compares timestamps.
if (process.env.ICOUNT_FREEZE_DATE) {
    const RealDate = Date;
    let fakeNow = RealDate.UTC(2026, 0, 15, 12, 0, 0);
    const now = () => fakeNow++;
    class DeterministicDate extends RealDate {
        constructor(...args) {
            if (args.length === 0) {
                super(now());
            } else {
                super(...args);
            }
        }

        static now() {
            return now();
        }
    }
    global.Date = DeterministicDate;
}

if (process.env.ICOUNT_SEED) {
    require('@ngneat/falso').seed(process.env.ICOUNT_SEED);
}
