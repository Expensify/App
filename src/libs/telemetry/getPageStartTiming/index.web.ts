/** Tells when the user started waiting for the page, and how long the HTML and scripts took to download. */
import CONST from '@src/CONST';

import type {PageStartSkipReason, PageStartTiming} from './types';

/** Anything longer means the load was interrupted (device asleep, stuck tab), not just slow. */
const MAX_PRE_JS_DURATION_MS = 60_000;

/** `activationStart` is missing from our DOM types. */
type NavigationTimingWithActivation = PerformanceNavigationTiming & {activationStart?: number};

/** `connection` is missing from our DOM types, and only Chrome has it. */
type NavigatorWithConnection = Navigator & {connection?: {effectiveType?: string}};

function isNavigationTiming(entry: PerformanceEntry): entry is NavigationTimingWithActivation {
    return entry.entryType === 'navigation';
}

function isResourceTiming(entry: PerformanceEntry): entry is PerformanceResourceTiming {
    return entry.entryType === 'resource';
}

function getPageStartTiming(): PageStartTiming | undefined {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
        return undefined;
    }

    const navigationEntry = performance.getEntriesByType('navigation').find(isNavigationTiming);
    if (!navigationEntry) {
        return undefined;
    }

    const jsStart = performance.now();

    // A prerendered page loads before the user opens it, so the wait starts when it is shown
    const pageStart = Math.min(navigationEntry.activationStart ?? 0, jsStart);
    // Keeps the download stage from starting before the page was shown
    const documentLoaded = Math.min(Math.max(navigationEntry.responseEnd, pageStart), jsStart);

    let lastScriptResponseEnd = documentLoaded;
    let scriptTransferBytes = 0;
    for (const entry of performance.getEntriesByType('resource').filter(isResourceTiming)) {
        // Only our own scripts that finished before the app started. We can't see the size of third-party scripts,
        // and lazy chunks load after the app is already running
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
