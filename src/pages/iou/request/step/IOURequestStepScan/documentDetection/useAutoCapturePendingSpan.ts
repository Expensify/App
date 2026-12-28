/**
 * Times how long a receipt waits for auto-capture, from the moment it is held still until the photo fires. A wait that ends
 * without a photo is cancelled, so only the stretches that fired count.
 */
import {cancelSpan, startSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import {useEffect} from 'react';

function useAutoCapturePendingSpan(isPending: boolean) {
    useEffect(() => {
        if (!isPending) {
            return;
        }
        startSpan(CONST.TELEMETRY.SPAN_RECEIPT_AUTO_CAPTURE_PENDING, {
            name: CONST.TELEMETRY.SPAN_RECEIPT_AUTO_CAPTURE_PENDING,
            op: CONST.TELEMETRY.SPAN_RECEIPT_AUTO_CAPTURE_PENDING,
            attributes: {[CONST.TELEMETRY.ATTRIBUTE_PLATFORM]: CONST.TELEMETRY.SPAN_PLATFORM.NATIVE},
        });
        // Firing ends the span before this cleanup runs, so cancelling here only marks the stretches that never fired.
        return () => cancelSpan(CONST.TELEMETRY.SPAN_RECEIPT_AUTO_CAPTURE_PENDING);
    }, [isPending]);
}

export default useAutoCapturePendingSpan;
