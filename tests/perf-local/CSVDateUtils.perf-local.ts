import {createCSVCalendarDateValidator} from '@libs/CSVDateUtils';

import {measureFunction} from 'reassure';

test('Company card CSV validation with repeated transaction dates', async () => {
    // Given a monthly statement with many card purchases on each day and an invalid final date.
    const dates = Array.from({length: 5000}, (_, index) => `10/${String((index % 31) + 1).padStart(2, '0')}/26`);
    dates[dates.length - 1] = '02/30/2026';

    // When validating the original transaction date column, start each pass with a fresh validator.
    const hasInvalidDate = () => dates.some(createCSVCalendarDateValidator(true));

    // Then the full scan must still catch the invalid last row.
    expect(hasInvalidDate()).toBe(true);
    await measureFunction(hasInvalidDate);
});
