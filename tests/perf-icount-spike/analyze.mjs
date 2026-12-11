#!/usr/bin/env node
/**
 * Reads the .perf files run.mjs wrote and prints same-code noise per arm and suite.
 *
 *   node tests/perf-icount-spike/analyze.mjs <dir> [--tests] [--stat mean|median|meanAll|min] [--min <value>] [--compare <tagA> <tagB>]
 *
 * Per test, over the repeats of one arm: the value is Reassure's meanDuration (what reassure-compare compares).
 *   dev%   = max |run - median| / median
 *   pair%  = (max - min) / min, the worst difference any two runs would show in a baseline-vs-current compare
 * Then median / p95 / max of those over tests, and how many tests stay under 0.5% and 1%.
 * --compare A B: per test, median of runs tagged A vs runs tagged B (detection check), with each side's pair%.
 */
import {readdirSync, readFileSync, existsSync} from 'node:fs';
import path from 'node:path';

const [dir, ...rest] = process.argv.slice(2);
const showTests = rest.includes('--tests');
// --stat mean (default: Reassure's meanDuration, after its outlier removal) | median (median of the measured runs,
// outliers included) | meanAll (mean of all measured runs, no outlier removal) | min
const statIndex = rest.indexOf('--stat');
const stat = statIndex >= 0 ? rest[statIndex + 1] : 'mean';
// --min <value>: leave out tests whose median is below this (e.g. 1 = under 1M instructions in the instruction arms)
const minIndex = rest.indexOf('--min');
const minValue = minIndex >= 0 ? Number(rest[minIndex + 1]) : -Infinity;
const compareIndex = rest.indexOf('--compare');

function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const position = (sorted.length - 1) * q;
    const low = Math.floor(position);
    const high = Math.ceil(position);
    return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}
const median = (values) =>
    quantile(
        [...values].sort((a, b) => a - b),
        0.5,
    );
const pct = (value) => `${(value * 100).toFixed(3)}%`;

function pickValue(entry) {
    const all = [...entry.durations, ...(entry.outlierDurations ?? [])];
    if (stat === 'median') return median(all);
    if (stat === 'meanAll') return all.reduce((sum, value) => sum + value, 0) / all.length;
    if (stat === 'min') return Math.min(...all);
    return entry.meanDuration;
}

// runs[group][test] = [{repeat, value, count}]
const runs = {};
for (const file of readdirSync(dir).filter((name) => name.endsWith('.perf'))) {
    const lines = readFileSync(path.join(dir, file), 'utf8').trim().split('\n');
    const header = JSON.parse(lines[0]).metadata ?? {};
    const tag = file.replace(/([A-Z])-(render|local|sanity)-\d+\.perf$/, '');
    const group = `${tag}${header.arm}-${header.suite}`;
    // A test can call measure* more than once; number those so they are not mixed with other repeats.
    const seen = {};
    for (const line of lines.slice(1)) {
        const entry = JSON.parse(line);
        const baseName = `${path.basename(entry.testPath ?? '')} > ${entry.name}`;
        seen[baseName] = (seen[baseName] ?? 0) + 1;
        const test = seen[baseName] > 1 ? `${baseName} #${seen[baseName]}` : baseName;
        runs[group] ??= {};
        runs[group][test] ??= [];
        runs[group][test].push({repeat: header.repeat, value: pickValue(entry), count: entry.meanCount});
    }
}

function testStats(samples) {
    const values = samples.map((sample) => sample.value);
    const mid = median(values);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const counts = new Set(samples.map((sample) => sample.count));
    return {n: values.length, median: mid, dev: Math.max(...values.map((value) => Math.abs(value - mid) / mid)), pair: (max - min) / min, countsVary: counts.size > 1};
}

if (compareIndex >= 0) {
    const [tagA, tagB] = rest.slice(compareIndex + 1, compareIndex + 3);
    for (const groupA of Object.keys(runs).filter((group) => group.startsWith(tagA))) {
        const groupB = tagB + groupA.slice(tagA.length);
        if (!runs[groupB]) continue;
        console.log(`\n## ${groupA} vs ${groupB}`);
        const rows = [];
        for (const test of Object.keys(runs[groupA]).sort()) {
            if (!runs[groupB][test]) continue;
            const a = testStats(runs[groupA][test]);
            const b = testStats(runs[groupB][test]);
            rows.push({test, a, b, change: (b.median - a.median) / a.median});
        }
        const changes = rows.map((row) => Math.abs(row.change)).sort((x, y) => x - y);
        console.log(
            `tests ${rows.length}, |change| median ${pct(quantile(changes, 0.5))}, p95 ${pct(quantile(changes, 0.95))}, max ${pct(changes.at(-1))}, ` +
                `>0.5%: ${changes.filter((value) => value > 0.005).length}, >1%: ${changes.filter((value) => value > 0.01).length}\n`,
        );
        if (!showTests && rows.length > 20) continue;
        console.log('| test | A median | B median | change | A pair% | B pair% |');
        console.log('|---|---|---|---|---|---|');
        for (const {test, a, b, change} of rows) {
            console.log(`| ${test} | ${a.median.toFixed(3)} | ${b.median.toFixed(3)} | ${change >= 0 ? '+' : ''}${pct(change)} | ${pct(a.pair)} | ${pct(b.pair)} |`);
        }
    }
    process.exit(0);
}

console.log('| arm-suite | tests | runs/test | median dev% | p95 dev% | max dev% | median pair% | p95 pair% | max pair% | pair<0.5% | pair<1% | render-count varies |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const group of Object.keys(runs).sort()) {
    const stats = Object.entries(runs[group])
        .map(([test, samples]) => ({test, ...testStats(samples)}))
        .filter((stat) => stat.n > 1 && stat.median >= minValue);
    const devs = stats.map((stat) => stat.dev).sort((a, b) => a - b);
    const pairs = stats.map((stat) => stat.pair).sort((a, b) => a - b);
    const runsPerTest = [...new Set(stats.map((stat) => stat.n))].join('/');
    console.log(
        `| ${group} | ${stats.length} | ${runsPerTest} | ${pct(quantile(devs, 0.5))} | ${pct(quantile(devs, 0.95))} | ${pct(devs.at(-1))} | ${pct(quantile(pairs, 0.5))} | ${pct(quantile(pairs, 0.95))} | ${pct(pairs.at(-1))} | ${pairs.filter((value) => value < 0.005).length} | ${pairs.filter((value) => value < 0.01).length} | ${stats.filter((stat) => stat.countsVary).length} |`,
    );
    if (showTests) {
        for (const stat of stats.sort((a, b) => b.pair - a.pair)) {
            console.log(`|   ${stat.test} | n=${stat.n} | median ${stat.median.toFixed(3)} | dev ${pct(stat.dev)} | pair ${pct(stat.pair)}${stat.countsVary ? ' | COUNT VARIES' : ''} |`);
        }
    }
}

const wallFile = path.join(dir, 'wall.csv');
if (existsSync(wallFile)) {
    const wall = {};
    for (const line of readFileSync(wallFile, 'utf8').trim().split('\n')) {
        const [label, arm, suite, , seconds, status] = line.split(',');
        const tag = label.replace(/([A-Z])-(render|local|sanity)-\d+$/, '');
        const key = `${tag}${arm}-${suite}`;
        wall[key] ??= {seconds: [], failed: 0};
        wall[key].seconds.push(Number(seconds));
        if (status !== '0') wall[key].failed++;
    }
    console.log('\n| arm-suite | wall s (median) | jest exit != 0 |');
    console.log('|---|---|---|');
    for (const key of Object.keys(wall).sort()) console.log(`| ${key} | ${median(wall[key].seconds).toFixed(1)} | ${wall[key].failed}/${wall[key].seconds.length} |`);
}
