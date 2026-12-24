// Does the macOS thread counter include kernel-mode instructions? Filling a fresh buffer takes page faults (kernel work);
// filling it again runs the same user-space memset without faults. A big gap means kernel instructions are counted.
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const c = require('./addon/build/icount.node');
const SIZE = 256 * 1024 * 1024;
for (let i = 0; i < 3; i++) {
    const buffer = Buffer.allocUnsafeSlow(SIZE);
    let t = c.threadInstructions();
    buffer.fill(i + 1);
    const first = c.threadInstructions() - t;
    t = c.threadInstructions();
    buffer.fill(i + 2);
    const second = c.threadInstructions() - t;
    console.log(`fresh fill ${(first / 1e6).toFixed(1)}M, refill ${(second / 1e6).toFixed(1)}M, extra per 16KB page ${Math.round((first - second) / (SIZE / 16384))}`);
}
