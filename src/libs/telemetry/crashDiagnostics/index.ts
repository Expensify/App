import Navigation from '@libs/Navigation/Navigation';
import getMemoryInfo from '@libs/telemetry/getMemoryInfo';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

/**
 * Browser crash diagnostics (web only).
 *
 * A tab crash ("Aw, Snap!", typically an out-of-memory kill) terminates JS instantly, so nothing can be
 * reported at crash time. Instead, the tab samples its own JS heap and DOM size every 15 seconds and reports
 * itself as soon as a sample shows it is close to being killed. The report is sent while JS still runs, so it
 * carries the route and the recent samples, and an ordinary exit can never trigger it.
 */
import * as Sentry from '@sentry/react-native';
import {Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

const SAMPLE_INTERVAL_MS = 15 * 1000;

// ~15 minutes of history at one sample per 15 seconds
const MAX_SAMPLES = 60;

const BYTES_PER_MB = 1024 * 1024;

const MS_PER_MINUTE = 60 * 1000;

// Used JS heap at or above this share of the hard limit means the tab is close to an out-of-memory kill
const HEAP_PRESSURE_PCT = 80;

// Normal screens stay at a few thousand DOM nodes (crashed sessions we inspected peaked around 3-8k). A tab
// past this count is rendering something runaway, like the iOS search report that grew from 16k to 45k nodes
// in 45 seconds before it died.
const DOM_NODES_PRESSURE_THRESHOLD = 15000;

// The removed abnormal-exit detection persisted one record per tab under this prefix
const LEGACY_STORAGE_KEY_PREFIX = 'crashDiagnostics_session_';

/** A point-in-time snapshot of memory/DOM/route state, captured on every sample to show what was growing. */
type HeapSample = {
    /** When the sample was taken, as epoch ms. */
    timestamp: number;

    /** JS heap currently in use, in MB. Null when `performance.memory` is unavailable (non-Chromium browsers). */
    usedJSHeapSizeMB: number | null;

    /** Total allocated JS heap (used + free), in MB. Null when `performance.memory` is unavailable. */
    totalJSHeapSizeMB: number | null;

    /** Hard ceiling the JS heap can grow to before the tab is OOM-killed, in MB. Null when `performance.memory` is unavailable. */
    jsHeapSizeLimitMB: number | null;

    /** Total number of DOM nodes in the document — a proxy for view-tree growth/leaks. */
    domNodes: number;

    /** Active route (without params) at sample time, to show where the user was. Empty while navigation is not ready yet. */
    route: string;

    /** Number of reports in Onyx at sample time — a proxy for dataset size. Null before the Onyx connection has delivered a value. */
    reportsCount: number | null;

    /** Page visibility at sample time; distinguishes foreground activity from background/hidden tabs. */
    visibility: DocumentVisibilityState;
};

/** In-memory state of the current tab session. */
type Session = {
    /** Unique id for this tab session (one per `initializeCrashDiagnostics` call). */
    id: string;

    /** When the session started, as epoch ms. */
    startedAt: number;

    /** Highest `usedJSHeapSizeMB` seen this session; survives ring-buffer eviction. Null on non-Chromium browsers. */
    peakUsedJSHeapSizeMB: number | null;

    /** Highest DOM-node count seen this session; survives ring-buffer eviction. */
    peakDomNodes: number;

    /** Ring buffer of recent samples, capped at `MAX_SAMPLES` (oldest dropped first). */
    samples: HeapSample[];
};

/** Kinds of trouble a live tab reports about itself, each at most once per session. */
type LivePressureKind = 'heap' | 'dom';

// Each kind gets its own message so it groups into its own Sentry issue
const LIVE_PRESSURE_EVENTS: Record<LivePressureKind, {message: string; tag: string}> = {
    heap: {message: 'Crash diagnostics: JS heap is close to its limit', tag: 'heap_pressure'},
    dom: {message: 'Crash diagnostics: DOM node count is unusually high', tag: 'dom_pressure'},
};

let session: Session | undefined;
let sampleIntervalID: ReturnType<typeof setInterval> | undefined;
let reportsCount: number | null = null;
let reportsConnection: ReturnType<typeof Onyx.connectWithoutView> | undefined;

// A tab under pressure usually stays there for many samples, so each kind is reported once per session to keep
// one struggling tab from flooding Sentry.
const reportedLivePressureKinds = new Set<LivePressureKind>();

function getActiveRouteSafe(): string {
    try {
        return Navigation.getActiveRouteWithoutParams();
    } catch {
        return '';
    }
}

function bytesToMB(bytes: number | null | undefined): number | null {
    return bytes && bytes > 0 ? Math.round(bytes / BYTES_PER_MB) : null;
}

/** Returns used heap as a whole percentage of the hard limit, or null when the browser does not expose heap sizes. */
function getHeapUsagePercent(usedMB: number | null, limitMB: number | null): number | null {
    if (usedMB == null || limitMB == null || limitMB <= 0) {
        return null;
    }
    return Math.round((usedMB / limitMB) * 100);
}

async function takeSample(): Promise<HeapSample> {
    // Reuse the shared memory reader so the performance.memory access lives in one place (getMemoryInfo)
    const memoryInfo = await getMemoryInfo();
    return {
        timestamp: Date.now(),
        usedJSHeapSizeMB: memoryInfo.usedMemoryMB,
        totalJSHeapSizeMB: bytesToMB(memoryInfo.totalMemoryBytes),
        jsHeapSizeLimitMB: bytesToMB(memoryInfo.maxMemoryBytes),
        domNodes: document.getElementsByTagName('*').length,
        route: getActiveRouteSafe(),
        reportsCount,
        visibility: document.visibilityState,
    };
}

function captureLivePressure(kind: LivePressureKind, currentSession: Session, sample: HeapSample, heapUsagePercent: number | null) {
    if (reportedLivePressureKinds.has(kind)) {
        return;
    }
    reportedLivePressureKinds.add(kind);
    const sessionDurationMinutes = Math.round((sample.timestamp - currentSession.startedAt) / MS_PER_MINUTE);
    Sentry.captureEvent({
        message: LIVE_PRESSURE_EVENTS[kind].message,
        level: 'warning',
        tags: {
            crashDiagnostics: LIVE_PRESSURE_EVENTS[kind].tag,
            route: sample.route,
            visibility: sample.visibility,
            // performance.memory, and so a heap limit, only exists in Chromium-based browsers
            browserEngine: sample.jsHeapSizeLimitMB ? 'chromium' : 'other',
        },
        extra: {
            sessionID: currentSession.id,
            sessionStartedAt: new Date(currentSession.startedAt).toISOString(),
            sessionDurationMinutes,
            usedJSHeapSizeMB: sample.usedJSHeapSizeMB,
            totalJSHeapSizeMB: sample.totalJSHeapSizeMB,
            jsHeapSizeLimitMB: sample.jsHeapSizeLimitMB,
            heapUsagePercent,
            domNodes: sample.domNodes,
            reportsCount: sample.reportsCount,
            peakUsedJSHeapSizeMB: currentSession.peakUsedJSHeapSizeMB,
            peakDOMNodes: currentSession.peakDomNodes,
            samples: currentSession.samples,
        },
    });
}

/** Reports a sample that shows the tab is close to being killed. */
function reportLivePressure(currentSession: Session, sample: HeapSample) {
    const heapUsagePercent = getHeapUsagePercent(sample.usedJSHeapSizeMB, sample.jsHeapSizeLimitMB);
    if (heapUsagePercent !== null && heapUsagePercent >= HEAP_PRESSURE_PCT) {
        captureLivePressure('heap', currentSession, sample, heapUsagePercent);
    }
    if (sample.domNodes >= DOM_NODES_PRESSURE_THRESHOLD) {
        captureLivePressure('dom', currentSession, sample, heapUsagePercent);
    }
}

function recordSample() {
    takeSample()
        .then((sample) => {
            // The session can be torn down by cleanup while takeSample is awaiting
            if (!session) {
                return;
            }
            session.samples.push(sample);
            if (session.samples.length > MAX_SAMPLES) {
                session.samples.splice(0, session.samples.length - MAX_SAMPLES);
            }
            if (sample.usedJSHeapSizeMB !== null && sample.usedJSHeapSizeMB > (session.peakUsedJSHeapSizeMB ?? 0)) {
                session.peakUsedJSHeapSizeMB = sample.usedJSHeapSizeMB;
            }
            if (sample.domNodes > session.peakDomNodes) {
                session.peakDomNodes = sample.domNodes;
            }
            reportLivePressure(session, sample);
        })
        .catch(() => {
            // Diagnostics must never break the app
        });
}

/** Removes records left in localStorage by the removed abnormal-exit detection, so they don't stay there forever. */
function removeLegacySessionRecords() {
    try {
        for (const storageKey of Object.keys(window.localStorage)) {
            if (storageKey.startsWith(LEGACY_STORAGE_KEY_PREFIX)) {
                window.localStorage.removeItem(storageKey);
            }
        }
    } catch {
        // Accessing localStorage can throw (e.g. blocked by browser settings)
    }
}

function reportDiscardedTab() {
    const wasDiscarded = (document as Document & {wasDiscarded?: boolean}).wasDiscarded;
    if (!wasDiscarded) {
        return;
    }
    Sentry.captureEvent({
        message: 'Crash diagnostics: tab was discarded by the browser to reclaim memory',
        level: 'warning',
        tags: {crashDiagnostics: 'tab_discarded'},
    });
}

function initializeCrashDiagnostics() {
    if (typeof document === 'undefined' || session) {
        return;
    }

    reportDiscardedTab();
    removeLegacySessionRecords();

    session = {
        id: Str.guid(),
        startedAt: Date.now(),
        peakUsedJSHeapSizeMB: null,
        peakDomNodes: 0,
        samples: [],
    };

    // This module runs outside React, so it can't use useOnyx
    reportsConnection = Onyx.connectWithoutView({
        key: ONYXKEYS.COLLECTION.REPORT,
        callback: (value: OnyxCollection<Report>) => {
            reportsCount = value ? Object.keys(value).length : 0;
        },
    });

    recordSample();
    sampleIntervalID = setInterval(recordSample, SAMPLE_INTERVAL_MS);
}

function cleanupCrashDiagnostics() {
    if (sampleIntervalID) {
        clearInterval(sampleIntervalID);
        sampleIntervalID = undefined;
    }
    if (reportsConnection) {
        reportsConnection.unsubscribe();
        reportsConnection = undefined;
    }
    reportedLivePressureKinds.clear();
    session = undefined;
}

export {initializeCrashDiagnostics, cleanupCrashDiagnostics};
