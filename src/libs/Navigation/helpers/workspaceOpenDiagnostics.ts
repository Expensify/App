/** Temporary local timings for a single return from Spend. Buffer events so console output doesn't slow down the transition. */
const TRACE_LIMIT_MS = 5000;
let trace: {start: number; events: string[]; timeout: ReturnType<typeof setTimeout>} | undefined;

function markWorkspaceOpen(event: string) {
    if (!trace) {
        return;
    }
    trace.events.push(`${event}=${(performance.now() - trace.start).toFixed(1)}`);
}

function finishWorkspaceOpen(event: string) {
    if (!trace) {
        return;
    }
    markWorkspaceOpen(event);
    clearTimeout(trace.timeout);
    const summary = trace.events.join(' ');
    trace = undefined;
    // eslint-disable-next-line no-console -- Keep temporary diagnostics local to DevTools and out of the app logger.
    console.info(`[WS_PERF] elapsed_ms press=0 ${summary}`);
}

function startWorkspaceOpen(start: number) {
    finishWorkspaceOpen('interrupted');
    trace = {start, events: [], timeout: setTimeout(() => finishWorkspaceOpen('incomplete'), TRACE_LIMIT_MS)};
}

export {startWorkspaceOpen, markWorkspaceOpen, finishWorkspaceOpen};
