/**
 * Page start only exists in a browser. Native startup is backdated to the process start in src/setup/telemetry/index.native.ts.
 */
import type {PageStartTiming} from './types';

function getPageStartTiming(): PageStartTiming | undefined {
    return undefined;
}

export default getPageStartTiming;
