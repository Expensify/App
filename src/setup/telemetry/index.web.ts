import Log from '@libs/Log';
import {isRecord} from '@libs/ObjectUtils';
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
        const initTimes = typeof __moduleInitTimes !== 'undefined' ? __moduleInitTimes : undefined;

        // Fetch the moduleId → path map emitted at build time as a separate asset.
        // This avoids embedding the map in the runtime chunk (no startup cost).
        (async () => {
            try {
                const res = await fetch('/module-names.json');
                const rawModuleNames: unknown = await res.json();
                let moduleNames: Record<string, string> | undefined;
                if (initTimes && isRecord(rawModuleNames)) {
                    moduleNames = {};
                    for (const id of Object.keys(initTimes)) {
                        const name = Object.hasOwn(rawModuleNames, id) ? rawModuleNames[id] : undefined;
                        if (typeof name === 'string') {
                            moduleNames[id] = name;
                        }
                    }
                }
                reportModuleInitTimes(initTimes, moduleNames, 1);
            } catch (error: unknown) {
                // Map unavailable (e.g. Storybook, local dev without asset) — fall back to numeric IDs.
                Log.warn('[Telemetry] Failed to fetch module-names.json, falling back to numeric IDs', {error});
                reportModuleInitTimes(initTimes, undefined, 1);
            }
        })();
    });
}
