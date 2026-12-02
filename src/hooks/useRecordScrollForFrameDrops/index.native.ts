import {isRecordingEnabled, recordScroll} from '@libs/telemetry/frameDrops/frameDropTimeline';

import CONST from '@src/CONST';

import {useEffect, useRef} from 'react';

/**
 * Records scrolling of a list that doesn't emit CONST.EVENTS.SCROLLING, so frames dropped while it scrolls are
 * attributed to the scroll. It writes to the frame drop timeline directly instead of emitting that event, because
 * other components react to it (e.g. educational tooltips hide while scrolling).
 * Returns a function to call from the list's onScroll.
 */
function useRecordScrollForFrameDrops() {
    const scrollEndTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

    useEffect(
        () => () => {
            if (!scrollEndTimeoutRef.current) {
                return;
            }
            clearTimeout(scrollEndTimeoutRef.current);
            recordScroll(false);
        },
        [],
    );

    return () => {
        // Scroll events arrive every frame, so they do nothing while not recording (most sessions).
        // Pausing already ended the scroll on the timeline, so a pending end timer is dropped.
        if (!isRecordingEnabled()) {
            clearTimeout(scrollEndTimeoutRef.current);
            scrollEndTimeoutRef.current = undefined;
            return;
        }
        if (scrollEndTimeoutRef.current) {
            clearTimeout(scrollEndTimeoutRef.current);
        } else {
            recordScroll(true);
        }
        scrollEndTimeoutRef.current = setTimeout(() => {
            scrollEndTimeoutRef.current = undefined;
            recordScroll(false);
        }, CONST.TELEMETRY.FRAME_DROPS.SCROLL_END_DELAY_MS);
    };
}

export default useRecordScrollForFrameDrops;
