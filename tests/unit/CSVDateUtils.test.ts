import parseCSVDate, {createInvalidCSVCalendarDateChecker, hasInvalidCSVCalendarDate, memoizeCSVDate} from '@libs/CSVDateUtils';

describe('CSVDateUtils', () => {
    it('keeps repeated dates scoped to the column and still rejects a later impossible date', () => {
        // Given original dates allow zero placeholders while posted dates must reject them.
        const isInvalidOriginalDate = createInvalidCSVCalendarDateChecker(true);
        const isInvalidPostedDate = createInvalidCSVCalendarDateChecker(false);

        // When an import repeats a date before reaching a malformed final row.
        const results = ['00/00/0000', '10/01/26', ' 10/01/26 ', '02/30/2026'].map(isInvalidOriginalDate);

        // Then the final row fails and the original column cannot make a zero posted date valid.
        expect(results).toEqual([false, false, false, true]);
        expect(isInvalidPostedDate('00/00/0000')).toBe(true);
        expect(isInvalidOriginalDate('02/30/2026')).toBe(true);
    });

    it('parses each distinct date once per pass, including unrecognized values', () => {
        // Given both columns use the same normalization rules.
        const parseDate = jest.fn(parseCSVDate);
        const parseOnce = memoizeCSVDate(parseDate);

        // When both columns contain repeated dates and unrecognized values.
        const results = ['2026-10-01', 'unknown', '2026-10-01', 'unknown'].map(parseOnce);

        // Then cached null results stay distinct from missing entries and a new import starts fresh.
        expect(results).toEqual(['2026-10-01', null, '2026-10-01', null]);
        expect(parseDate).toHaveBeenCalledTimes(2);
        memoizeCSVDate(parseDate)('2026-10-01');
        expect(parseDate).toHaveBeenCalledTimes(3);
    });

    it.each([
        '0000-00-00',
        '0000-00-00 00:00:00',
        '00/00/0000',
        '0000/00/00',
        '00-00-0000',
        '0000.00.00',
        '0/0/0',
        '00/00/00',
        '0000-00-00T00:00:00',
        '0000-00-00T00:00:00Z',
        '0000-00-00T00:00:00.000Z',
        '0000-00-00 00:00:00.000',
        '0000-00-00T00:00:00+00:00',
        '0000-00-00T00:00:00-0000',
        '0000-00-00Z',
        ' 0000-00-00 00:00:00 ',
    ])('preserves the optional zero-date placeholder %s for backend validation', (input) => {
        // Given an optional original date whose date, time and offset components are all zero.
        // When validating it as an optional field instead of a required posted date.
        const optionalInvalid = hasInvalidCSVCalendarDate(input, true);
        // Then only the optional field retains its backend-validation path; Wallet and required dates stay strict.
        expect(optionalInvalid).toBe(false);
        expect(hasInvalidCSVCalendarDate(input)).toBe(true);
        expect(parseCSVDate(input)).toBeNull();
        expect(hasInvalidCSVCalendarDate('02/30/2026', true)).toBe(true);
    });

    it.each(['0000-01-01', '02/00/2026', '0000-00-00T00:00:01Z', '0000-00-00T00:00:00.001Z', '0000-00-00T00:00:00+08:00'])('does not exempt nonzero date components in %s', (input) => {
        // Given an invalid date that is not an all-zero no-date placeholder.
        // When validating it even as an optional original date.
        const isInvalid = hasInvalidCSVCalendarDate(input, true);
        // Then the placeholder exception cannot weaken calendar validation.
        expect(isInvalid).toBe(true);
    });

    it.each([
        ['Jan 2026, 10:00', '2026-01-01'],
        ['February 2026, 10:00 AM', '2026-02-01'],
        ['Jan 2026 GMT+0000', '2026-01-01'],
        ['Jan 2026 UTC+00:00', '2026-01-01'],
        ['Jan 2026 (GMT+0800)', '2026-01-01'],
        ['Feb 2024 GMT+0800', '2024-01-31'],
        ['Feb 2026 GMT-0800', '2026-02-01'],
        ['Jan 2026, 10:00 GMT+0000', '2026-01-01'],
        ['Feb 30 2026, 10:30', null],
        ['Feb 30 2026 GMT+0000', null],
        ['Feb 2026 30 GMT+0000', null],
    ])('handles month/year suffixes in %s without allowing rollover', (input, expected) => {
        // Given a month/year date with a clock or timezone, or an explicit impossible day.
        // When parsing it through the shared CSV parser and company-card guard.
        const date = parseCSVDate(input);
        // Then suffix digits do not become calendar days or bypass calendar checks.
        expect(date).toBe(expected);
        expect(hasInvalidCSVCalendarDate(input)).toBe(expected === null);
    });

    it.each(['15 Okt 2024', '15 Mai 2024', '15 Okt. 2024', 'Q1 2024'])('leaves %s to company-card backend validation', (input) => {
        // Given an unrecognized month or non-date label that was previously sent unchanged.
        // When the company-card guard checks only recognized impossible calendar dates.
        const isInvalid = hasInvalidCSVCalendarDate(input);
        // Then a local parser limitation does not reject the entire upload.
        expect(isInvalid).toBe(false);
    });

    it('leaves unrecognized company-card formats to backend validation', () => {
        // Given formats that the native engine may not support, backend validation must remain reachable.
        const dates = ['unrecognized format', 'Thu Feb 29 13:00:00 2024', 'Feb 28 2026 23:30:00 GMT-1200'];
        // When validating calendar fields without requiring local date parsing.
        const invalidDates = dates.map((date) => hasInvalidCSVCalendarDate(date));
        // Then unsupported formats are preserved, but recognized impossible days are blocked.
        expect(invalidDates).toEqual([false, false, false]);
        expect(hasInvalidCSVCalendarDate('Mon Feb 30 2026 12:00:00 GMT+0000')).toBe(true);
    });
    describe('parseCSVDate', () => {
        it.each([
            ['Tue. 28 Feb 2026', '2026-02-28'],
            ['Sa 28 Feb 2026', '2026-02-28'],
            ['Mo 2 Mar 2026', '2026-03-02'],
            ['Jan 2026 10:00', '2026-01-01'],
            ['March 2026 00:00:00', '2026-03-01'],
            ['Feb 29th 2024', '2024-02-29'],
            ['Thursday, February 29th, 2024', '2024-02-29'],
            ['Tues. 28 Feb 2026', '2026-02-28'],
            ['Thurs., 28 Feb 2026', '2026-02-28'],
            ['Sept 28, 2026', '2026-09-28'],
        ])('preserves the valid calendar date in %s', (input, expected) => {
            // Given valid legacy weekday, month/year or ordinal-day input.
            // When parsing it and checking whether a company-card file must be rejected.
            const date = parseCSVDate(input);
            const isInvalid = hasInvalidCSVCalendarDate(input);
            // Then valid rows are retained rather than skipped or causing the whole file to fail.
            expect(date).toBe(expected);
            expect(isInvalid).toBe(false);
        });

        it.each(['Feb 29th 2026', 'February 30th 2026', 'Sept 31, 2026', 'Tues. 30 Feb 2026', 'Thurs., 30 Feb 2026'])('rejects impossible dates in %s', (input) => {
            // Given the same legacy syntax with an impossible calendar day.
            // When checking both personal and company-card date validation.
            const date = parseCSVDate(input);
            const isInvalid = hasInvalidCSVCalendarDate(input);
            // Then syntax normalization cannot allow rollover into another month.
            expect(date).toBeNull();
            expect(isInvalid).toBe(true);
        });

        it('parses common date formats to yyyy-MM-dd', () => {
            // `2024-01-15` is the canary for the UTC-midnight regression: a buggy
            // implementation that runs `new Date('2024-01-15')` before the explicit
            // yyyy-MM-dd format would round-trip to `2024-01-14` in any zone west of UTC.
            expect(parseCSVDate('2024-01-15')).toBe('2024-01-15');
            expect(parseCSVDate('01/20/2024')).toBe('2024-01-20');
            expect(parseCSVDate('20-01-2024')).toBe('2024-01-20');
            expect(parseCSVDate('Jan 25, 2024')).toBe('2024-01-25');
            expect(parseCSVDate('20251102')).toBe('2025-11-02');
        });

        it('parses Excel date serial numbers', () => {
            // XLSX date cells arrive as serial numbers counted from 1900-01-01, offset by Excel's phantom 1900-02-29.
            // These are formatted in local time, so a `toISOString()`-based implementation would report the previous
            // day east of UTC. The suite runs under TZ=utc, so only the values themselves are asserted here.
            expect(parseCSVDate('45678')).toBe('2025-01-21');
            expect(parseCSVDate('45658')).toBe('2025-01-01');
            expect(parseCSVDate('44927')).toBe('2023-01-01');
        });

        it('does not treat a year-only value as an Excel serial number', () => {
            // Only 5-digit values are serial numbers, so `2025` stays a year instead of becoming 1905-07-09.
            expect(parseCSVDate('2025')).toBe('2025-01-01');
        });

        it('parses two-digit years into the current century instead of years 1-99', () => {
            // Given CSV dates with two-digit years in every supported separator and month-name layout, since bank exports
            // commonly shorten years and the `yyyy` formats would otherwise read `26` as AD 26, which the backend drops
            const twoDigitYearDates = ['9/22/26', '09/22/26', '22/09/26', '09-22-26', '22-09-26', 'Sep 22, 26', '22 Sep 26'];

            // When each value is parsed
            const parsedDates = twoDigitYearDates.map((date) => parseCSVDate(date));
            const parsedShortDate = parseCSVDate('1/2/25');

            // Then every value resolves to the same date in the current century, including day and month values without leading zeros
            for (const parsedDate of parsedDates) {
                expect(parsedDate).toBe('2026-09-22');
            }
            expect(parsedShortDate).toBe('2025-01-02');
        });

        it('rejects dates with implausibly old years', () => {
            // Given dates just before, well before, and exactly at the minimum year of 1900, because years that old are never
            // real transaction dates and only come from misread short years
            const ancientDate = '0026-09-22';
            const dayBeforeMinimumYear = '1899-12-31';
            const firstDayOfMinimumYear = '1900-01-01';

            // When each value is parsed
            const parsedAncientDate = parseCSVDate(ancientDate);
            const parsedDayBeforeMinimumYear = parseCSVDate(dayBeforeMinimumYear);
            const parsedFirstDayOfMinimumYear = parseCSVDate(firstDayOfMinimumYear);

            // Then dates before 1900 are rejected so they are never sent to the backend, while 1900 itself is still accepted
            expect(parsedAncientDate).toBeNull();
            expect(parsedDayBeforeMinimumYear).toBeNull();
            expect(parsedFirstDayOfMinimumYear).toBe('1900-01-01');
        });

        it('returns null for invalid input', () => {
            expect(parseCSVDate('not a date')).toBeNull();
            expect(parseCSVDate('')).toBeNull();
        });

        it('rejects impossible calendar dates without dropping valid legacy dates', () => {
            // Given impossible dates with suffixes and valid legacy dates whose native century must be preserved.
            const inputs = ['2026-02-30', '2026-02-30Z', '2026-02-30t12:00:00z', '04/31/2026', '99/02/30', '99/12/31', '099/12/31', '00/01/01', '50-01-01', '01/13/0001', '00-02-29'];
            // When the CSV parser reads them, including a timestamp with an invalid date.
            const dates = inputs.map(parseCSVDate);
            // Then impossible days stay rejected while valid dates retain their existing calendar date.
            expect(dates).toEqual([null, null, null, null, null, '1999-12-31', '1999-12-31', '2000-01-01', '1950-01-01', '2001-01-13', '2000-02-29']);
        });

        it.each([
            ['Feb 28 2026', 'Feb 30 2026'],
            ['February 28 2026', 'February 30 2026'],
            ['Feb 28 26', 'Feb 30 26'],
            ['Feb 28,2026', 'Feb 30,2026'],
            ['28 February 2026', '30 February 2026'],
            ['2026 Feb 28', '2026 Feb 30'],
            ['28-Feb-2026', '30-Feb-2026'],
            ['Feb-28-2026', 'Feb-30-2026'],
            ['2026-Feb-28', '2026-Feb-30'],
            ['Sat Feb 28 2026 12:00:00 GMT+0000', 'Mon Feb 30 2026 12:00:00 GMT+0000'],
            ['28Feb2026', '30Feb2026'],
            ['2026Feb28', '2026Feb30'],
            ['Feb. 28, 2026', 'Feb. 30, 2026'],
            ['28/Feb/2026', '30/Feb/2026'],
            ['2026/Feb/28', '2026/Feb/30'],
            ['FEBRUARY 28 2026', 'FEBRUARY 30 2026'],
            ['Feb,28,2026', 'Feb,30,2026'],
            ['2026 28 Feb', '2026 30 Feb'],
            ['28 2026 Feb', '30 2026 Feb'],
            ['2026 Feb 28 13:00:00', '2026 Feb 30 13:00:00'],
        ])('preserves %s but rejects %s', (validInput, invalidInput) => {
            // Given matching native-supported date formats, only the impossible day should fail.
            // When both values pass through the same CSV parser used by personal and company-card imports.
            const dates = [validInput, invalidInput].map(parseCSVDate);
            // Then format differences do not discard valid rows or allow an impossible date to roll forward.
            expect(dates).toEqual(['2026-02-28', null]);
        });

        it.each<[string, string | null]>([
            ['Feb 29 2000', '2000-02-29'],
            ['Feb 29 1900', null],
            ['Feb 29 2100', null],
            ['Feb 29 2400', '2400-02-29'],
            ['March 2026', '2026-03-01'],
            ['Feb 32', '2032-02-01'],
            ['February 2100', '2100-02-01'],
            ['Thu Feb 29 13:00:00 2024', '2024-02-29'],
            ['Thu Feb 29 13:00:00 2026', null],
            ['February 32 2026', null],
            ['Feb 28 2026 23:30:00 GMT-1200', '2026-03-01'],
            ['Mar 1 2026 00:30:00 GMT+1400', '2026-02-28'],
            ['Feb 30, 2026', null],
            ['30 Feb 2026', null],
            ['February 30, 2026', null],
            ['Feb 30,2026', null],
            ['Feb 29, 2026', null],
            ['2026.02.30', null],
            ['02.30.2026', null],
            ['2026 / 02 / 30', null],
            ['2026/02-30', null],
            ['2026-02/30', null],
            ['2026-02-030', null],
            ['2026-02-031', null],
            ['2026-02-3012:00:00', null],
            ['2024-01-1510:30', '2024-01-15'],
            ['2026-02-2812:00:00', '2026-02-28'],
            ['Feb 29, 2024', '2024-02-29'],
            ['2026-02-028', '2026-02-28'],
            ['Feb 28 26 garbage', '2026-02-28'],
            ['28 Feb 26 garbage', '2026-02-28'],
            ['Feb 28 99 garbage', '1999-02-28'],
            ['Feb 28 26 99:00:00', '2026-02-28'],
            ['Feb 30 26 garbage', null],
        ])('validates the calendar portion of %s', (input, expected) => {
            // Given a legacy date format that native Date may normalize or that includes an adjacent time.
            // When the parser validates the calendar portion before falling back to native parsing.
            const date = parseCSVDate(input);
            // Then impossible days are rejected while valid timestamps and padded days retain their dates.
            expect(date).toBe(expected);
        });

        it('preserves month-name dates when the native engine rejects their date-only formats', () => {
            // Given Hermes accepts a full RFC date but does not support the stripped month-name date.
            const NativeDate = Date;
            global.Date = new Proxy(NativeDate, {
                construct(target, args) {
                    const unsupportedDates = ['Feb 28 2026', '28 February 2026', 'Feb 28,2026', 'March 2026'];
                    const date: unknown = Reflect.construct(target, unsupportedDates.includes(String(args[0])) ? [NaN] : args);
                    if (!(date instanceof NativeDate)) {
                        throw new Error('Expected a native Date instance');
                    }
                    return date;
                },
            });
            try {
                // When the calendar guard validates a supported native timestamp.
                const date = parseCSVDate('Sat Feb 28 2026 12:00:00 GMT+0000');
                // Then validation does not reject a valid row merely because the shortened format is unsupported.
                expect(date).toBe('2026-02-28');
                expect(parseCSVDate('Feb 28 2026')).toBe('2026-02-28');
                expect(parseCSVDate('28 February 2026')).toBe('2026-02-28');
                expect(parseCSVDate('Feb 28,2026')).toBe('2026-02-28');
                expect(parseCSVDate('March 2026')).toBeNull();
                expect(hasInvalidCSVCalendarDate('March 2026')).toBe(false);
            } finally {
                global.Date = NativeDate;
            }
        });
    });
});
