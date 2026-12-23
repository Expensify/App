/**
 * Verifies month labels where the first local day falls in the previous month in UTC.
 * @jest-environment ./jest/TimezoneEnvironment.ts
 * @jest-environment-options {"timezone": "Asia/Tokyo"}
 */
import DateUtils from '@libs/DateUtils';

import {enUS} from 'date-fns/locale/en-US';

describe('Search month labels east of UTC', () => {
    test.each([
        [2026, 1, 'January 2026', 'Jan 26'],
        [2025, 12, 'December 2025', 'Dec 25'],
    ] as const)('preserves calendar month %s-%s', (year, month, full, compact) => {
        // Given a month starting at local midnight, still in the previous month in UTC
        // When it is displayed using the shared UTC formatter cache
        const fullLabel = DateUtils.getFormattedMonthForSearch(year, month, enUS);
        const compactLabel = DateUtils.getShortFormattedMonthForSearch(year, month, enUS);

        // Then neither the month nor the year shifts to the previous calendar month
        expect(fullLabel).toBe(full);
        expect(compactLabel).toBe(compact);
    });
});
