import CONST from '@src/CONST';

import {startSpan} from './activeSpans';

/**
 * Starts timing how long the violation fixer takes to show its first card, from the tap on Home's "Review expenses"
 * row. The fixer ends the span once the first card lays out, or cancels it if the fixer closes first.
 */
function startOpenViolationFixerSpan() {
    startSpan(CONST.TELEMETRY.SPAN_OPEN_VIOLATION_FIXER, {
        name: CONST.TELEMETRY.SPAN_OPEN_VIOLATION_FIXER,
        op: CONST.TELEMETRY.SPAN_OPEN_VIOLATION_FIXER,
    });
}

export default startOpenViolationFixerSpan;
