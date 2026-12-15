/**
 * Spike-only Jest config: the repo config plus the instruction-clock setup file.
 * Run through tests/perf-icount-spike/run.mjs, which picks the node flags per arm.
 */
const fs = require('fs');
const path = require('path');
const base = require('../../jest.config');

const suite = process.env.ICOUNT_SUITE ?? 'render';
const TEST_MATCH = {
    render: ['<rootDir>/tests/perf-test/**/*.perf-test.[jt]s?(x)'],
    local: ['<rootDir>/tests/perf-local/**/*.perf-local.ts'],
    sanity: ['<rootDir>/tests/perf-icount-spike/*.perf-sanity.tsx'],
};
const testMatch = TEST_MATCH[suite];

function generated(option, name) {
    const file = path.join(__dirname, '.gen', `${name}.mjs`);
    // ICOUNT_PLAIN_JEST=1: use the repo's own .ts files, to prove an arm runs with no --jitless workarounds.
    return !process.env.ICOUNT_PLAIN_JEST && fs.existsSync(file) ? {[option]: file} : {};
}

module.exports = {
    ...base,
    rootDir: path.resolve(__dirname, '../..'),
    // Type-stripped copies written by prepare.mjs, so Node never needs WebAssembly (off under --jitless) to load them.
    ...generated('resolver', 'resolver'),
    ...generated('testEnvironment', 'environment'),
    ...generated('dependencyExtractor', 'dependencyExtractor'),
    testMatch,
    // The repo config only leaves `performance` real when argv names perf-test/perf-local; do it unconditionally here.
    fakeTimers: {...base.fakeTimers, doNotFake: ['nextTick', 'performance']},
    setupFiles: [...base.setupFiles, '<rootDir>/tests/perf-icount-spike/clockSetup.js'],
    // node_modules here is a symlink to another checkout, whose in-repo packages would resolve outside this worktree and
    // miss jest/setup.ts mocks keyed on '../modules/...'. Point them back at this worktree.
    moduleNameMapper: {
        ...base.moduleNameMapper,
        '^@expensify/react-native-(hybrid-app|background-task)$': '<rootDir>/modules/$1/src/index',
    },
    // Own cache, so this worktree never writes to another checkout's cache.
    cacheDirectory: '<rootDir>/.jest-cache',
};
