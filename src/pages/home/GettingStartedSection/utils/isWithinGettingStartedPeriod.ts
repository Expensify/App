import CONST from '@src/CONST';

import {fromZonedTime} from 'date-fns-tz';

const SIXTY_DAYS_MS = 60 * CONST.DATE.SECONDS_PER_DAY * CONST.MILLISECONDS_PER_SECOND;

/**
 * Whether no more than 60 days have passed since the trial start, or since the workspace was created on free plans, which have no trial.
 * A start date in the future also counts, because the device clock can be behind. `hasTrialStarted` decides whether a trial has started.
 */
function isWithinGettingStartedPeriod(onboardingStartDate: string | undefined): boolean {
    if (!onboardingStartDate) {
        return false;
    }

    // These are UTC DB timestamps without a timezone suffix, so parse them as UTC.
    const startMs = fromZonedTime(onboardingStartDate, 'UTC').getTime();
    if (Number.isNaN(startMs)) {
        return false;
    }

    return Date.now() - startMs <= SIXTY_DAYS_MS;
}

export default isWithinGettingStartedPeriod;
