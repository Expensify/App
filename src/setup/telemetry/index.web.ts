import {startSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import reportModuleInitTimes from './reportModuleInitTimes';
import setupSentry from './setupSentry';

export default function (): void {
    setupSentry();

    startSpan(CONST.TELEMETRY.SPAN_APP_STARTUP, {
        name: CONST.TELEMETRY.SPAN_APP_STARTUP,
        op: CONST.TELEMETRY.SPAN_APP_STARTUP,
    });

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
