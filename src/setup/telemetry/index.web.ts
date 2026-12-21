import {startSpan} from '@libs/telemetry/activeSpans';
import getPageStartTiming from '@libs/telemetry/getPageStartTiming';
import type {PageStartTiming} from '@libs/telemetry/getPageStartTiming/types';

import CONST from '@src/CONST';

import type {Span} from '@sentry/core';

import * as Sentry from '@sentry/react-native';

import reportModuleInitTimes from './reportModuleInitTimes';
import setupSentry from './setupSentry';

/** Converts a time relative to `performance.timeOrigin` into the epoch milliseconds Sentry expects. */
function toEpochMs(relativeMs: number): number {
    return performance.timeOrigin + relativeMs;
}

/**
 * Adds backdated child spans for the time before our JavaScript ran, the web counterpart of the native startup markers.
 * StartupNewDotJSInit keeps its native meaning: everything between the last download and this telemetry setup.
 */
function reportPageStartStages(startupSpan: Span, timing: PageStartTiming) {
    const stages = [
        {name: CONST.TELEMETRY.SPAN_STARTUP_WEB_DOCUMENT_LOAD, start: timing.pageStart, end: timing.documentLoaded},
        {name: CONST.TELEMETRY.SPAN_STARTUP_WEB_SCRIPT_LOAD, start: timing.documentLoaded, end: timing.scriptsLoaded},
        {name: CONST.TELEMETRY.SPAN_STARTUP_NEW_DOT_JS_INIT, start: timing.scriptsLoaded, end: timing.jsStart},
    ];
    for (const stage of stages) {
        if (stage.end <= stage.start) {
            continue;
        }
        const stageSpan = Sentry.startInactiveSpan({
            name: stage.name,
            op: stage.name,
            parentSpan: startupSpan,
            startTime: toEpochMs(stage.start),
        });
        stageSpan.end(toEpochMs(stage.end));
    }
}

function startAppStartupSpan() {
    const timing = getPageStartTiming();
    const skipReason = timing ? timing.skipReason : CONST.TELEMETRY.PAGE_START_SKIP_REASON.UNSUPPORTED;
    const startsAtPageStart = !!timing && !skipReason;

    const startupSpan = startSpan(CONST.TELEMETRY.SPAN_APP_STARTUP, {
        name: CONST.TELEMETRY.SPAN_APP_STARTUP,
        op: CONST.TELEMETRY.SPAN_APP_STARTUP,
        startTime: startsAtPageStart ? toEpochMs(timing.pageStart) : undefined,
    });
    if (!startupSpan) {
        return;
    }

    startupSpan.setAttributes({
        [CONST.TELEMETRY.ATTRIBUTE_STARTUP_START_POINT]: startsAtPageStart ? CONST.TELEMETRY.STARTUP_START_POINT.PAGE_START : CONST.TELEMETRY.STARTUP_START_POINT.JS_START,
        [CONST.TELEMETRY.ATTRIBUTE_PAGE_START_SKIP_REASON]: skipReason,
        [CONST.TELEMETRY.ATTRIBUTE_NAVIGATION_TYPE]: timing?.navigationType,
        [CONST.TELEMETRY.ATTRIBUTE_PRE_JS_DURATION_MS]: timing ? Math.round(timing.jsStart - timing.pageStart) : undefined,
        [CONST.TELEMETRY.ATTRIBUTE_SCRIPT_TRANSFER_BYTES]: timing?.scriptTransferBytes,
        [CONST.TELEMETRY.ATTRIBUTE_NETWORK_EFFECTIVE_TYPE]: timing?.effectiveConnectionType,
    });

    if (startsAtPageStart) {
        reportPageStartStages(startupSpan, timing);
    }

    // Ended together with ManualAppStartup, so dashboards can keep comparing against the duration measured before page start was counted
    startSpan(CONST.TELEMETRY.SPAN_APP_STARTUP_FROM_JS_START, {
        name: CONST.TELEMETRY.SPAN_APP_STARTUP_FROM_JS_START,
        op: CONST.TELEMETRY.SPAN_APP_STARTUP_FROM_JS_START,
        parentSpan: startupSpan,
    });
}

export default function (): void {
    setupSentry();

    startAppStartupSpan();

    const scheduleIdle = typeof requestIdleCallback === 'function' ? requestIdleCallback : (cb: () => void) => setTimeout(cb, 0);

    scheduleIdle(() => {
        // Rspack module timing path (ModuleInitTimingPlugin injected __moduleInitTimes).
        // Use typeof guard — bare identifier throws ReferenceError if ModuleInitTimingPlugin didn't run (e.g. Storybook, stale cache)
        const initTimes = typeof __moduleInitTimes !== 'undefined' ? (__moduleInitTimes as Record<string, number>) : undefined;

        // Report numeric module IDs. Resolving them needed /module-names.json (~250 KB), which every session downloaded
        // just to name the modules of a breadcrumb that is only read when an error is reported. The map is still emitted
        // with each build, so the IDs can be resolved against the matching release.
        reportModuleInitTimes(initTimes, undefined, 1);
    });
}
