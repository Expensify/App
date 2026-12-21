/**
 * Reads the browser's navigation timing so web ManualAppStartup can start when the user began waiting (page start)
 * instead of when our bundle starts running, and splits the time before our JavaScript into stages.
 */
import CONST from '@src/CONST';

import type {PageStartSkipReason, PageStartTiming} from './types';

/** A longer wait before our JavaScript runs means the load was interrupted (device sleep, a stalled tab), not slow. */
const MAX_PRE_JS_DURATION_MS = 60_000;

/** `activationStart` is newer than the DOM typings we ship with. */
type NavigationTimingWithActivation = PerformanceNavigationTiming & {activationStart?: number};

/** The Network Information API is not in the DOM typings and only Chromium implements it. */
type NavigatorWithConnection = Navigator & {connection?: {effectiveType?: string}};

function isNavigationTiming(entry: PerformanceEntry): entry is NavigationTimingWithActivation {
    return entry.entryType === 'navigation';
}

function isResourceTiming(entry: PerformanceEntry): entry is PerformanceResourceTiming {
    return entry.entryType === 'resource';
}

/** Returns undefined when the browser has no navigation timing entry for this document. */
function getPageStartTiming(): PageStartTiming | undefined {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
        return undefined;
    }

    const navigationEntry = performance.getEntriesByType('navigation').find(isNavigationTiming);
    if (!navigationEntry) {
        return undefined;
    }

    const jsStart = performance.now();

    // Prerendered pages load before the user opens them, so the wait starts at activation, not at navigation start
    const pageStart = Math.min(navigationEntry.activationStart ?? 0, jsStart);
    // A prerendered document finished downloading before it was shown, so its stage can't start before page start
    const documentLoaded = Math.min(Math.max(navigationEntry.responseEnd, pageStart), jsStart);

    let lastScriptResponseEnd = documentLoaded;
    let scriptTransferBytes = 0;
    for (const entry of performance.getEntriesByType('resource').filter(isResourceTiming)) {
        // Third-party scripts are left out because their transfer size is hidden from us without Timing-Allow-Origin, and
        // scripts that finish after our bundle runs (lazy chunks) are not part of the wait before it
        if (entry.initiatorType !== 'script' || !entry.name.startsWith(window.location.origin) || entry.responseEnd > jsStart) {
            continue;
        }
        lastScriptResponseEnd = Math.max(lastScriptResponseEnd, entry.responseEnd);
        scriptTransferBytes += entry.transferSize;
    }

    let skipReason: PageStartSkipReason | undefined;
    if (window.pageHiddenBeforeAppStart) {
        skipReason = CONST.TELEMETRY.PAGE_START_SKIP_REASON.HIDDEN;
    } else if (jsStart - pageStart > MAX_PRE_JS_DURATION_MS) {
        skipReason = CONST.TELEMETRY.PAGE_START_SKIP_REASON.STALE;
    }

    return {
        navigationType: navigationEntry.type,
        pageStart,
        documentLoaded,
        scriptsLoaded: lastScriptResponseEnd,
        jsStart,
        scriptTransferBytes,
        effectiveConnectionType: (navigator as NavigatorWithConnection).connection?.effectiveType,
        skipReason,
    };
}

export default getPageStartTiming;
export {MAX_PRE_JS_DURATION_MS};
