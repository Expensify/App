/**
 * The day the Insights charts count expenses through, kept current while a screen stays mounted across midnight.
 * Reading the day straight in render doesn't work: React Compiler sees a call with no reactive inputs and caches its
 * result for the life of the component, so the charts would keep the day they mounted on.
 */
import {startOfTomorrow} from 'date-fns';
import {useSyncExternalStore} from 'react';

import getInsightsLastDay from './getInsightsLastDay';

function getToday(): string {
    return getInsightsLastDay(undefined);
}

/** Tells React to read the day again at each local midnight. */
function subscribeToDayChange(onDayChange: () => void): () => void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const scheduleNextDay = () => {
        // A timer can fire a little early, which only reads the same day again before the next one is scheduled
        timer = setTimeout(() => {
            onDayChange();
            scheduleNextDay();
        }, startOfTomorrow().getTime() - Date.now());
    };
    scheduleNextDay();
    return () => clearTimeout(timer);
}

/**
 * Returns today as a yyyy-MM-dd string. The day is also read on every render, so a screen that re-renders after its
 * midnight timer was held back, such as when the app returns from the background, still gets the new day.
 */
function useInsightsLastDay(): string {
    return useSyncExternalStore(subscribeToDayChange, getToday);
}

export default useInsightsLastDay;
