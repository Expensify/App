import {createInvalidCSVCalendarDateChecker} from '@libs/CSVDateUtils';

import {measureFunction} from 'reassure';

test('Company card CSV validation with repeated transaction dates', async () => {
    // Given a monthly statement with many card purchases on each day and valid dates throughout.
    const dates = Array.from({length: 5000}, (_, index) => `10/${String((index % 31) + 1).padStart(2, '0')}/26`);

    // When validating the original transaction date column, start each pass with a fresh validator.
    const hasInvalidDate = () => dates.some(createInvalidCSVCalendarDateChecker(true));

    // Then validation must scan the entire column without rejecting any date.
    expect(hasInvalidDate()).toBe(false);
    await measureFunction(hasInvalidDate);
});
