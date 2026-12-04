/**
 * A user's local time with their timezone abbreviation, e.g. `2:48 PM CST`, re-rendered each time the minute changes.
 */
import DateUtils from '@libs/DateUtils';

import type {Timezone} from '@src/types/onyx/PersonalDetails';

import {useEffect, useRef, useState} from 'react';

import useLocalize from './useLocalize';

function useLiveLocalTime(timezone: Timezone): string {
    const {getLocalDateFromDatetime, dateFnsLocale} = useLocalize();

    const [, setTick] = useState(0);
    const minuteRef = useRef<number | null>(null);
    const localTime = getLocalDateFromDatetime(undefined, timezone.selected);
    const timezoneName = timezone.selected ? DateUtils.getZoneAbbreviation(localTime, timezone.selected, dateFnsLocale) : '';

    useEffect(() => {
        minuteRef.current = new Date().getMinutes();
        const interval = setInterval(() => {
            if (new Date().getMinutes() === minuteRef.current) {
                return;
            }
            setTick((t) => t + 1);
            minuteRef.current = new Date().getMinutes();
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    return `${DateUtils.formatToLocalTime(localTime, dateFnsLocale)} ${timezoneName}`;
}

export default useLiveLocalTime;
