// Checks the counter is fresh mid-run (no context switch needed), scales linearly with work, and is steady run to run.
// Usage: node [v8 flags] tests/perf-icount-spike/calibrate.mjs
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const c = require('./addon/build/icount.node');

function work(n) {
    let x = 0;
    for (let i = 0; i < n; i++) {
        x = (x * 31 + i) | 0;
    }
    return x;
}

const readers = {thread: () => c.threadInstructions(), process: () => c.processInstructions()};
const K = 1_000_000;
const out = {flags: process.execArgv.join(' ') || '(none)'};
for (const [name, read] of Object.entries(readers)) {
    // Freshness: two back-to-back reads must differ by a small, constant amount; a stale counter gives 0 most of the time.
    const gaps = [];
    for (let i = 0; i < 2000; i++) {
        const a = read();
        const b = read();
        gaps.push(b - a);
    }
    gaps.sort((a, b) => a - b);
    const zeroGaps = gaps.filter((g) => g === 0).length;
    // Linear scaling and steadiness: K and 2K loop iterations, 15 repeats each, after warm-up.
    for (let i = 0; i < 5; i++) work(K);
    const rows = {};
    for (const n of [K, 2 * K]) {
        const values = [];
        for (let r = 0; r < 15; r++) {
            const a = read();
            work(n);
            values.push(read() - a);
        }
        values.sort((a, b) => a - b);
        const median = values[7];
        rows[n] = {median, min: values[0], max: values[14], spreadPct: (((values[14] - values[0]) / median) * 100).toFixed(4)};
    }
    // Overhead: average instructions per read, measured with the counter itself.
    const N = 100000;
    const t0 = read();
    for (let i = 0; i < N; i++) read();
    const perRead = (read() - t0) / N;
    const ns0 = process.hrtime.bigint();
    for (let i = 0; i < N; i++) read();
    const nsPerRead = Number(process.hrtime.bigint() - ns0) / N;
    out[name] = {
        backToBackGap: {zeroGaps, min: gaps[0], median: gaps[1000], p99: gaps[1980], max: gaps[1999]},
        loop: rows,
        ratio2Kto1K: (rows[2 * K].median / rows[K].median).toFixed(4),
        instructionsPerRead: Math.round(perRead),
        nsPerRead: nsPerRead.toFixed(0),
    };
}
console.log(JSON.stringify(out, null, 1));
