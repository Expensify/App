/**
 * Verifies compact Search calendar labels where local midnight falls on the previous UTC day.
 * @jest-environment ./jest/TimezoneEnvironment.ts
 * @jest-environment-options {"timezone": "Asia/Tokyo"}
 */
import DateUtils from '@libs/DateUtils';

import {enUS} from 'date-fns/locale/en-US';

describe('compact Search day labels east of UTC', () => {
    test.each([
        ['2026-01-01', 'Jan 1', 'Jan 1, 26'],
        ['2025-12-31', 'Dec 31', 'Dec 31, 25'],
        ['2024-02-29', 'Feb 29', 'Feb 29, 24'],
    ])('preserves the calendar day and year choice for %s', (day, withoutYear, withYear) => {
        // Given a calendar date whose local midnight belongs to the previous day in UTC
        // When it becomes a display label in either year mode
        const shortLabel = DateUtils.getShortFormattedDayForSearch(day, enUS, false);
        const shortLabelWithYear = DateUtils.getShortFormattedDayForSearch(day, enUS, true);

        // Then formatting never shifts the calendar date or chooses a different year mode
        expect(shortLabel).toBe(withoutYear);
        expect(shortLabelWithYear).toBe(withYear);
    });
});
