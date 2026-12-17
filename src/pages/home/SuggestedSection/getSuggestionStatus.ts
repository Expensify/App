import type {HomeSuggestionState} from '@src/types/onyx/HomeSuggestions';

import {addDays} from 'date-fns';

/** How long a suggestion shows without interaction, and how long it waits before it can show again */
const SUGGESTION_PERIOD_DAYS = 30;

/** A suggestion can show for one more period after it's dismissed or expires, then never again */
const MAX_TIMES_SHOWN = 2;

/**
 * - `new`: hasn't started a period yet, or can show again, so showing it starts a new period
 * - `active`: is in its period
 * - `hidden`: was dismissed or expired, and can't show again yet or ever
 */
type SuggestionStatus = 'new' | 'active' | 'hidden';

function getSuggestionStatus(state: HomeSuggestionState | undefined, now: Date): SuggestionStatus {
    if (!state?.shownAt) {
        return 'new';
    }
    const shownAt = new Date(state.shownAt);
    const dismissedAt = state.dismissedAt ? new Date(state.dismissedAt) : undefined;
    // A dismissal from an earlier period doesn't end the current one
    const isDismissed = !!dismissedAt && dismissedAt >= shownAt;
    const endedAt = isDismissed ? dismissedAt : addDays(shownAt, SUGGESTION_PERIOD_DAYS);
    if (!isDismissed && now < endedAt) {
        return 'active';
    }
    if ((state.timesShown ?? 1) >= MAX_TIMES_SHOWN) {
        return 'hidden';
    }
    return now >= addDays(endedAt, SUGGESTION_PERIOD_DAYS) ? 'new' : 'hidden';
}

export default getSuggestionStatus;
export {SUGGESTION_PERIOD_DAYS};
export type {SuggestionStatus};
