import CONST from '@src/CONST';

import type {Span, SpanAttributeValue, StartSpanOptions} from '@sentry/core';

import {SPAN_STATUS_OK, spanTimeInputToSeconds} from '@sentry/core';
import * as Sentry from '@sentry/react-native';
import {AppState} from 'react-native';

import {endFlow, startFlow} from './frameDrops/frameDropTimeline';
import logBenchmarkSpanEnd, {isBenchmarkSpanEnabled} from './logBenchmarkSpanEnd';

type ActiveSpanEntry = {
    span: ReturnType<typeof Sentry.startInactiveSpan>;
    spanName: string;
    startTimeForLog: number;
    /** Set for the root spans frame drops are attributed to (see isUserFlowName). */
    frameDropFlowID?: number;
    /** Set by cancelSpan. endSpan reads this instead of the span's canceled attribute, because it calls spanToJSON only in development builds. */
    isCanceled?: boolean;
};

const activeSpans = new Map<string, ActiveSpanEntry>();

/** Converts an optional Sentry epoch start time into the `performance.now()` clock used for monotonic duration logging. */
function getPerformanceStartTimeForLog(startTime: StartSpanOptions['startTime']): number {
    const performanceTimestamp = performance.now();
    if (startTime === undefined) {
        return performanceTimestamp;
    }

    // Sentry start times are Unix timestamps, while performance.now() is relative to the process start. Translate the timestamp once so elapsed time stays monotonic.
    const epochStartTime = spanTimeInputToSeconds(startTime) * 1000;
    return performanceTimestamp - (Date.now() - epochStartTime);
}

function startSpan(spanId: string, options: StartSpanOptions) {
    if ((AppState.currentState ?? CONST.APP_STATE.ACTIVE) !== CONST.APP_STATE.ACTIVE && !isBenchmarkSpanEnabled(options.name)) {
        return;
    }
    // End any existing span for this name
    cancelSpan(spanId);
    // Native release bundles keep console calls, and React Native serializes every argument before passing it to the native logger.
    if (__DEV__) {
        console.debug(`[Sentry][${spanId}] Starting span`, {
            spanId,
            spanOptions: options,
            timestamp: Date.now(),
        });
    }
    // Sentry adopts the scope's active span when no parent is given, and a tap's idle span teardown force-ends live
    // children. `forceTransaction` keeps the span out of that child list while preserving the trace link.
    const span = Sentry.startInactiveSpan({...options, forceTransaction: options.forceTransaction ?? !options.parentSpan});

    const startTimeForLog = getPerformanceStartTimeForLog(options.startTime);

    // The op is the static span constant. The name is sometimes built at runtime, like the screen a report was opened from.
    const frameDropFlowID = options.parentSpan || !options.op ? undefined : startFlow(options.op);

    activeSpans.set(spanId, {span, spanName: options.name, startTimeForLog, frameDropFlowID});

    return span;
}

function endSpan(spanId: string) {
    const entry = activeSpans.get(spanId);

    if (!entry) {
        return;
    }
    const {span, spanName, startTimeForLog, frameDropFlowID, isCanceled} = entry;
    endFlow(frameDropFlowID);
    const performanceTimestamp = performance.now();
    const durationMs = Math.round(performanceTimestamp - startTimeForLog);
    if (__DEV__) {
        const attributes = Sentry.spanToJSON(span).data ?? {};
        console.debug(`[Sentry][${spanId}] Ending span (${durationMs}ms)`, {spanId, durationMs, timestamp: Date.now(), attributes});
    }
    if (!isCanceled) {
        logBenchmarkSpanEnd(spanName, durationMs);
    }
    span.setStatus({code: SPAN_STATUS_OK});

    span.setAttribute(CONST.TELEMETRY.ATTRIBUTE_FINISHED_MANUALLY, true);
    span.end();
    activeSpans.delete(spanId);
}

function cancelSpan(spanId: string) {
    const entry = activeSpans.get(spanId);
    if (!entry) {
        return;
    }
    entry.span.setAttribute(CONST.TELEMETRY.ATTRIBUTE_CANCELED, true);
    entry.isCanceled = true;
    // In Sentry there are only OK or ERROR status codes.
    // We treat canceled spans as OK, so we can properly track spans that are not finished at all (their status would be different)
    entry.span.setStatus({code: SPAN_STATUS_OK});
    endSpan(spanId);
}

// Reverse insertion order is children-first. Sentry's isFullFinishedSpan filter drops any descendant that has not ended when the root span does.
function cancelAllSpans() {
    for (const spanId of [...activeSpans.keys()].reverse()) {
        cancelSpan(spanId);
    }
}

function cancelSpansByPrefix(prefix: string) {
    const spanIDs = [...activeSpans.keys()].filter((spanID) => spanID.startsWith(prefix));
    for (const spanID of spanIDs.reverse()) {
        cancelSpan(spanID);
    }
}

function getSpanID(target: Span) {
    for (const [spanID, entry] of activeSpans.entries()) {
        if (entry.span === target) {
            return spanID;
        }
    }
}

/**
 * Cancel a tracked span by its Sentry span instance rather than its id (e.g. from a lifecycle listener that
 * only has the raw span). Optionally stamps attributes first. No-op if the span isn't tracked.
 */
function cancelSpanByInstance(target: Span, attributes?: Record<string, SpanAttributeValue>) {
    const spanID = getSpanID(target);
    if (!spanID) {
        return;
    }
    if (attributes) {
        activeSpans.get(spanID)?.span.setAttributes(attributes);
    }
    cancelSpan(spanID);
}

/** When the span started, on the `performance.now()` clock, so callers can split its duration into phases. */
function getSpanStartTime(spanId: string) {
    return activeSpans.get(spanId)?.startTimeForLog;
}

function getSpan(spanId: string) {
    return activeSpans.get(spanId)?.span;
}

/** Look up a span whose id is suffixed (e.g. per-attempt spans stored as `${name}_${attempt}`). */
function getSpanByPrefix(prefix: string) {
    for (const [spanID, entry] of activeSpans.entries()) {
        if (spanID.startsWith(prefix)) {
            return entry.span;
        }
    }
}

function getUniqueSpanByPrefix(prefix: string) {
    let uniqueSpan: Span | undefined;
    for (const [spanID, entry] of activeSpans.entries()) {
        if (!spanID.startsWith(prefix)) {
            continue;
        }
        if (uniqueSpan) {
            return undefined;
        }
        uniqueSpan = entry.span;
    }
    return uniqueSpan;
}

function endSpanWithAttributes(spanId: string, attributes: Record<string, SpanAttributeValue | undefined>) {
    const span = getSpan(spanId);
    span?.setAttributes(attributes);
    endSpan(spanId);
}

export {
    startSpan,
    endSpan,
    endSpanWithAttributes,
    getSpan,
    getSpanStartTime,
    getSpanByPrefix,
    getUniqueSpanByPrefix,
    getSpanID,
    cancelSpan,
    cancelSpanByInstance,
    cancelAllSpans,
    cancelSpansByPrefix,
};
