/** Keeps date-dependent UI current across server clock corrections and time boundaries. */
import Visibility from '@libs/Visibility';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useState} from 'react';

import useOnyx from './useOnyx';

/**
 * Refreshes at the start/end of a window, optionally at intervals counting back from its end.
 * Times and intervals are milliseconds. Unknown server skew falls back to the device clock.
 */
function useServerTime(startTime: number, endTime: number, interval?: number) {
    const [timeSkew] = useOnyx(ONYXKEYS.NETWORK, {selector: (network) => network?.timeSkew});
    const skew = timeSkew !== undefined && Number.isFinite(timeSkew) ? timeSkew : 0;
    const [clientTime, setClientTime] = useState(Date.now);
    const currentTime = clientTime + skew;
    const refreshTime = () => setClientTime(Date.now());

    useEffect(() => {
        let timeoutID: ReturnType<typeof setTimeout> | undefined;

        const scheduleUpdate = () => {
            clearTimeout(timeoutID);
            const now = Date.now();
            setClientTime(now);
            const serverTime = now + skew;
            if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || serverTime >= endTime) {
                return;
            }

            let delay = serverTime < startTime ? startTime - serverTime : endTime - serverTime;
            if (serverTime >= startTime && interval !== undefined && interval > 0) {
                // Align daily updates with the trial end so the remaining-day count changes on time.
                delay = delay % interval || interval;
            }
            timeoutID = setTimeout(scheduleUpdate, Math.min(Math.max(1, Math.ceil(delay)), CONST.LIMIT_TIMEOUT));
        };

        scheduleUpdate();
        const unsubscribe = Visibility.onVisibilityChange(() => {
            if (!Visibility.isVisible()) {
                return;
            }
            scheduleUpdate();
        });

        return () => {
            clearTimeout(timeoutID);
            unsubscribe();
        };
    }, [startTime, endTime, interval, skew]);

    return {currentTime, refreshTime};
}

export default useServerTime;
