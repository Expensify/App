import logBenchmarkSpanEnd from '@libs/telemetry/logBenchmarkSpanEnd';

import CONST from '@src/CONST';

import {generateSpanId} from '@sentry/core';

import type {TelemetryBeforeSend} from './index';

/**
 * Adds ManualAppStartup to Sentry's own app start transaction, which only Android sends (see libs/telemetry/appStart).
 * The start time is only known here, because the SDK reads it from the native side right before sending.
 */
const addManualAppStartupSpan: TelemetryBeforeSend = (event) => {
    const trace = event.contexts?.trace;
    const appStartData: Record<string, unknown> | undefined = trace?.data;
    if (trace?.op !== CONST.TELEMETRY.SENTRY_APP_START.OP) {
        return event;
    }

    // Sentry closes spans that are still running when the app start is sent and marks them cancelled, so their end time is wrong.
    const spans = event.spans?.filter((span) => span.status !== CONST.TELEMETRY.SENTRY_APP_START.STATUS_CUT_OFF) ?? [];
    const isClassicTransition = spans.some((span) => span.data[CONST.TELEMETRY.ATTRIBUTE_IS_CLASSIC_TRANSITION]);
    const bootsplashSpan = spans.find((span) => span.op === CONST.TELEMETRY.SPAN_BOOTSPLASH.ROOT);
    // These app starts say nothing about how long startup takes: one that began in Classic includes the time spent there, one the
    // user left ends when they left, and one without a finished bootsplash span ends before the splash screen was hidden.
    if (isClassicTransition || !bootsplashSpan || bootsplashSpan.data[CONST.TELEMETRY.ATTRIBUTE_CANCELED]) {
        return null;
    }

    // Sentry leaves the duration out when the app start hits its 30 s deadline.
    if (appStartData?.[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_DURATION] === undefined || event.start_timestamp === undefined || event.timestamp === undefined) {
        return {...event, spans};
    }

    const isColdStart = appStartData[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_TYPE] === CONST.TELEMETRY.SENTRY_APP_START.TYPE_COLD;
    logBenchmarkSpanEnd(CONST.TELEMETRY.SPAN_APP_STARTUP, Math.round((event.timestamp - event.start_timestamp) * 1000));

    return {
        ...event,
        spans: [
            ...spans,
            {
                /* eslint-disable @typescript-eslint/naming-convention -- Sentry protocol field names */
                span_id: generateSpanId(),
                trace_id: trace.trace_id,
                parent_span_id: trace.span_id,
                start_timestamp: event.start_timestamp,
                /* eslint-enable @typescript-eslint/naming-convention */
                timestamp: event.timestamp,
                op: CONST.TELEMETRY.SPAN_APP_STARTUP,
                description: CONST.TELEMETRY.SPAN_APP_STARTUP,
                status: 'ok',
                data: {
                    [CONST.TELEMETRY.ATTRIBUTE_STARTUP_START_POINT]: isColdStart ? CONST.TELEMETRY.STARTUP_START_POINT.PROCESS_START : CONST.TELEMETRY.STARTUP_START_POINT.ACTIVITY_CREATE,
                    [CONST.TELEMETRY.ATTRIBUTE_FINISHED_MANUALLY]: true,
                },
            },
        ],
    };
};

export default addManualAppStartupSpan;
