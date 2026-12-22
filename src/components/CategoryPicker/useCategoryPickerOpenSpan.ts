/** Ties picker-open telemetry to the open attempt so search resets do not affect the measurement. */
import {cancelSpanByInstance, endSpanWithAttributes, getSpan, getSpanID} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import {useEffect, useEffectEvent, useRef} from 'react';

function useCategoryPickerOpenSpan(isLoading: boolean, isFiltered: boolean, openKey?: number) {
    const spanRef = useRef<ReturnType<typeof getSpan>>(undefined);
    const endOpenSpan = useEffectEvent(() => {
        const spanID = spanRef.current ? getSpanID(spanRef.current) : undefined;
        if (!spanID) {
            return;
        }
        endSpanWithAttributes(spanID, {[CONST.TELEMETRY.ATTRIBUTE_IS_FILTERED]: isFiltered});
    });

    useEffect(() => {
        // The modal starts the span in its layout effect before the list's passive effects run.
        const span = getSpan(CONST.TELEMETRY.SPAN_OPEN_CATEGORY_PICKER);
        spanRef.current = span;
        return () => {
            if (!span) {
                return;
            }
            cancelSpanByInstance(span);
        };
    }, [openKey]);

    useEffect(() => {
        if (isLoading) {
            return;
        }
        endOpenSpan();
    }, [isLoading, openKey]);
}

export default useCategoryPickerOpenSpan;
