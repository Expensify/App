/**
 * Verifies compact Search ranges when local midnight falls on the previous UTC day.
 * @jest-environment ./jest/TimezoneEnvironment.ts
 * @jest-environment-options {"timezone": "Asia/Tokyo"}
 */
import DateUtils from '@libs/DateUtils';

import {enUS} from 'date-fns/locale/en-US';

describe('compact Search ranges east of UTC', () => {
    test.each([
        ['2026-01-01', '2026-01-07', false, false],
        ['2024-02-29', '2024-03-02', true, true],
        ['2025-12-29', '2026-01-04', false, true],
    ] as const)('preserves %s to %s with shouldShowYear=%s', (start, end, shouldShowYear, shouldIncludeYear) => {
        // Given calendar dates whose local midnight belongs to the previous UTC day
        const formatter = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: shouldIncludeYear ? '2-digit' : undefined, timeZone: 'UTC'});
        const expected = formatter.formatRange(new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`));

        // When parsed local dates reach a cached UTC formatter
        const label = DateUtils.getShortFormattedDateRangeForSearch(start, end, enUS, shouldShowYear);

        // Then both calendar endpoints and the appropriate years remain intact
        expect(label).toBe(expected);
    });
});
