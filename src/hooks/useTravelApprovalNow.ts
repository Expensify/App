import CONST from '@src/CONST';

import {useState} from 'react';

import usePolling from './usePolling';

/** The current time, refreshed every minute so deadline lines count down and buttons hide when a deadline passes */
function useTravelApprovalNow(enabled = true): Date {
    const [now, setNow] = useState(() => new Date());
    usePolling(() => setNow(new Date()), CONST.TRAVEL.BOOKING_APPROVAL.DEADLINE_REFRESH_INTERVAL_MS, enabled);
    return now;
}

export default useTravelApprovalNow;
