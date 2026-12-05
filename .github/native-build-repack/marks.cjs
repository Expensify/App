const fs = require('node:fs');
const path = require('node:path');
const {isMainThread} = require('node:worker_threads');

const marks = process.env.REPACK_BENCH_MARKS;

function mark(event, fields = {}) {
    if (marks && isMainThread) {
        fs.appendFileSync(marks, `${JSON.stringify({event, ms: performance.now(), pid: process.pid, ...fields})}\n`);
    }
}

if (marks && isMainThread) {
    mark('node.preload');
    const rmSync = fs.rmSync;
    const rspackCache = path.resolve('node_modules/.cache/rspack');
    fs.rmSync = function (target, ...args) {
        if (typeof target !== 'string' || path.resolve(target) !== rspackCache) {
            return rmSync.call(this, target, ...args);
        }
        mark('rspack.cache-reset.start');
        try {
            return rmSync.call(this, target, ...args);
        } finally {
            mark('rspack.cache-reset.end');
        }
    };
}

module.exports = mark;
