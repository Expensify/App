// cspell:ignore Montag Dienstag Freitag Sonntag März Τρίτη Κυριακή Januar Februar grudzień janv styczeń stycznia dnia godziny godzin minut
// cspell:ignore Ιανουάριος Ιανουαρίου lundi novembre Δευτέρα Νοεμβρίου Νοέμβριος -- German, Polish, French and Greek weekday and month
// names, asserted verbatim so the locale-driven formatters are covered rather than only the English path.
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import DateUtils from '@libs/DateUtils';
import {translate} from '@libs/Localize';
import {format as formatNumber} from '@libs/NumberFormatUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';

/* eslint-disable @typescript-eslint/naming-convention */
import {addDays, addMinutes, endOfDay, format, set, setHours, setMinutes, startOfDay, subDays, subHours, subMinutes, subSeconds} from 'date-fns';
import {fromZonedTime, toZonedTime, format as tzFormat} from 'date-fns-tz';
import {de} from 'date-fns/locale/de';
import {el} from 'date-fns/locale/el';
import {enUS} from 'date-fns/locale/en-US';
import {es} from 'date-fns/locale/es';
import {fr} from 'date-fns/locale/fr';
import {ja} from 'date-fns/locale/ja';
import {nl} from 'date-fns/locale/nl';
import {pl} from 'date-fns/locale/pl';
import {zhCN} from 'date-fns/locale/zh-CN';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Log');

const LOCALE = CONST.LOCALES.EN;
const UTC = 'UTC';
describe('DateUtils', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {
                    accountID: 999,
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    '999': {
                        accountID: 999,
                        timezone: {
                            // UTC is not recognized as a valid timezone but
                            // in these tests we want to use it to avoid issues
                            // because of daylight saving time
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                            selected: UTC as SelectedTimezone,
                        },
                    },
                },
            },
        });
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        IntlStore.load(LOCALE);
        return waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
        Onyx.clear();
    });

    const datetime = '2022-11-07 00:00:00';
    const timezone = 'Atlantic/Reykjavik';

    describe('formatToReadableString', () => {
        it.each(['', 'unknown-preset', '2026-02-30', '2026-13-01', '2026-11-08T00:00:00.000Z'])('returns an empty label for the invalid calendar date %s', (date) => {
            // Given an invalid calendar date or a value outside the date-only contract
            // When it reaches the shared formatter
            const label = DateUtils.formatToReadableString(date, enUS);

            // Then formatting cannot throw during render or display the unsupported raw value
            expect(label).toBe('');
        });

        it('preserves a valid leap day and localized date output', () => {
            // Given a valid custom day and locales with different component ordering
            const date = '2024-02-29';

            // When the shared formatter renders the date
            const english = DateUtils.formatToReadableString(date, enUS);
            const german = DateUtils.formatToReadableString(date, de);

            // Then the day stays intact and formatting continues to respect each locale
            expect(english).toBe('February 29, 2024');
            expect(german).toBe('29. Februar 2024');
        });
    });

    it('getZoneAbbreviation should show zone abbreviation from the datetime', () => {
        const zoneAbbreviation = DateUtils.getZoneAbbreviation(datetime, timezone, enUS);
        expect(zoneAbbreviation).toBe('GMT+0');
    });

    it('formatToLongDateWithWeekday should return a long date with a weekday', () => {
        // Given a date and no locale, which falls back to en-US
        // When it is rendered as a full date
        // Then English keeps the output it had before the component order was localized, with no ordinal day
        expect(DateUtils.formatToLongDateWithWeekday(datetime, undefined)).toBe('Monday, November 7, 2022');
    });

    it('formatToLongDateWithWeekday should order the components the way the language does', () => {
        // Given languages that do not write a full date in the US order
        // When the same date is rendered in each
        // Then the day moves ahead of the month, German adds the period its ordinal needs, and Japanese leads with
        // the year and puts the weekday last. None of that is reachable by reordering a fixed pattern.
        expect(DateUtils.formatToLongDateWithWeekday(datetime, de)).toBe('Montag, 7. November 2022');
        expect(DateUtils.formatToLongDateWithWeekday(datetime, ja)).toBe('2022年11月7日月曜日');
        expect(DateUtils.formatToLongDateWithWeekday(datetime, fr)).toBe('lundi 7 novembre 2022');
    });

    it('formatToLongDateWithWeekdayWithoutYear should drop the year but keep the locale ordering', () => {
        // Given the same date its sibling `formatToLongDateWithWeekday` renders with a year
        // When it is rendered without one
        // Then only the year is missing. The two helpers sit next to each other and feed the same kind of label, so
        // they have to agree on component order; this is the assertion that catches them drifting apart.
        expect(DateUtils.formatToLongDateWithWeekdayWithoutYear(datetime, undefined)).toBe('Monday, November 7');
        expect(DateUtils.formatToLongDateWithWeekdayWithoutYear(datetime, de)).toBe('Montag, 7. November');
        expect(DateUtils.formatToLongDateWithWeekdayWithoutYear(datetime, fr)).toBe('lundi 7 novembre');
    });

    it('formatToLongDateWithWeekdayWithoutYear places the weekday where the language puts it', () => {
        // Given languages that do not lead with the weekday
        // When the date is rendered in each
        // Then the weekday moves to the end with no comma, which no reordering of a date-fns pattern can produce
        // because none of its canned date patterns omits the year
        expect(DateUtils.formatToLongDateWithWeekdayWithoutYear(datetime, ja)).toBe('11月7日月曜日');
        expect(DateUtils.formatToLongDateWithWeekdayWithoutYear(datetime, el)).toBe('Δευτέρα 7 Νοεμβρίου');
    });

    it('formatToDayOfWeek should return a weekday', () => {
        const weekDay = DateUtils.formatToDayOfWeek(new Date(datetime), undefined);
        expect(weekDay).toBe('Monday');
    });
    it('formatToLocalTime should return a date in a local format', () => {
        const localTime = DateUtils.formatToLocalTime(datetime, undefined);
        expect(localTime).toBe('12:00 AM');
    });

    it('formatToLocalTime should follow the given locale clock convention', () => {
        // `LOCAL_TIME_FORMAT` is now `p`, so the clock comes from the locale rather than a fixed 12-hour pattern.
        expect(DateUtils.formatToLocalTime(datetime, de)).toBe('00:00');
        expect(DateUtils.formatToLocalTime(datetime, ja)).toBe('0:00');
        expect(DateUtils.formatToLocalTime(datetime, el)).toBe('12:00 π.μ.');
    });

    it('should return a date object with the formatted datetime when calling getLocalDateFromDatetime', () => {
        const localDate = DateUtils.getLocalDateFromDatetime(LOCALE, timezone, datetime);
        expect(tzFormat(localDate, CONST.DATE.FNS_TIMEZONE_FORMAT_STRING, {timeZone: timezone})).toEqual('2022-11-07T00:00:00Z');
    });

    it('should fallback to current date when getLocalDateFromDatetime is failing', () => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const localDate = DateUtils.getLocalDateFromDatetime(LOCALE, 'InvalidTimezone' as SelectedTimezone, undefined);
        expect(localDate.getTime()).not.toBeNaN();
    });

    it.each(['constructor', '__proto__', 'toString'])('should fallback to current date for the timezone %p instead of throwing', (objectKeyTimezone) => {
        // Given another user's timezone that matches a property every object has, which date-fns-tz finds in its caches
        // and calls as a formatter
        // When their current local time is read
        const localDate = DateUtils.getLocalDateFromDatetime(LOCALE, objectKeyTimezone, undefined);

        // Then a valid date is returned instead of a TypeError crashing the profile and the chat composer
        expect(localDate.getTime()).not.toBeNaN();
    });

    it.each(['constructor', '__proto__', 'toString', 'Not/AZone'])(
        'getCurrentDateInTimezone should fall back to the current date for the timezone %p instead of throwing',
        (unknownTimezone) => {
            // Given a card assignee's timezone that the platform doesn't know
            // When an admin opens a card page that reads the assignee's current date
            const before = Date.now();
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const currentDate = DateUtils.getCurrentDateInTimezone(unknownTimezone as SelectedTimezone);

            // Then the device's current date is returned instead of a TypeError crashing the page
            expect(currentDate.getTime()).toBeGreaterThanOrEqual(before);
            expect(currentDate.getTime()).toBeLessThanOrEqual(Date.now());
        },
    );

    it('getCurrentDateInTimezone should return the device date when no timezone is given', () => {
        // Given a card assignee with no timezone
        const before = Date.now();

        // When their current date is read
        const currentDate = DateUtils.getCurrentDateInTimezone(undefined);

        // Then the device's current date is used
        expect(currentDate.getTime()).toBeGreaterThanOrEqual(before);
        expect(currentDate.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('getCurrentDateInTimezone should return the wall clock of a supported timezone', () => {
        // Given a fixed instant on a device in UTC, which is already the next day in Tokyo
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2024-01-15T20:00:00Z'));

        try {
            // When the current date is read for an assignee in Tokyo
            const currentDate = DateUtils.getCurrentDateInTimezone('Asia/Tokyo');

            // Then it is Tokyo's date and time, so the card's minimum date is the assignee's today
            expect(format(currentDate, 'yyyy-MM-dd HH:mm')).toBe('2024-01-16 05:00');
        } finally {
            jest.useRealTimers();
        }
    });

    it.each(['constructor', '__proto__', 'toString', 'Not/AZone'])('datetimeToCalendarTime should fall back to UTC for the timezone %p', (unknownTimezone) => {
        // Given the current user's timezone is one the platform doesn't know
        const today = setMinutes(setHours(new Date(), 14), 32).toString();

        // When a message's time is shown
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const calendarTime = DateUtils.datetimeToCalendarTime(LOCALE, today, unknownTimezone as SelectedTimezone);

        // Then it is shown in UTC instead of throwing from the today/tomorrow/yesterday checks
        expect(calendarTime).toBe('Today at 2:32 PM');
    });

    it('should return the date in calendar time when calling datetimeToCalendarTime', () => {
        const today = setMinutes(setHours(new Date(), 14), 32).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToCalendarTime(LOCALE, today, UTC as SelectedTimezone, false)).toBe('Today at 2:32 PM');

        const tomorrow = addDays(setMinutes(setHours(new Date(), 14), 32), 1).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToCalendarTime(LOCALE, tomorrow, UTC as SelectedTimezone, false)).toBe('Tomorrow at 2:32 PM');

        const yesterday = setMinutes(setHours(subDays(new Date(), 1), 7), 43).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToCalendarTime(LOCALE, yesterday, UTC as SelectedTimezone, false)).toBe('Yesterday at 7:43 AM');

        const date = setMinutes(setHours(new Date('2022-11-05'), 10), 17).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToCalendarTime(LOCALE, date, UTC as SelectedTimezone, false)).toBe('Nov 5, 2022 at 10:17 AM');

        const todayLowercaseDate = setMinutes(setHours(new Date(), 14), 32).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToCalendarTime(LOCALE, todayLowercaseDate, UTC as SelectedTimezone, false, true)).toBe('today at 2:32 PM');
    });

    it('should update timezone if automatic and selected timezone do not match', async () => {
        jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
            () =>
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                ({
                    resolvedOptions: () => ({timeZone: 'America/Chicago'}),
                }) as Intl.DateTimeFormat,
        );
        Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {'999': {accountID: 999, timezone: {selected: 'Europe/London', automatic: true}}});
        await waitForBatchedUpdates();
        const result = DateUtils.getCurrentTimezone({selected: 'Europe/London', automatic: true});
        expect(result).toEqual({
            selected: 'America/Chicago',
            automatic: true,
        });
    });

    it('should not update timezone if automatic and selected timezone match', async () => {
        jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
            () =>
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                ({
                    resolvedOptions: () => ({timeZone: UTC}),
                }) as Intl.DateTimeFormat,
        );
        Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {'999': {accountID: 999, timezone: {selected: 'Europe/London', automatic: true}}});
        await waitForBatchedUpdates();
        const result = DateUtils.getCurrentTimezone({selected: 'Europe/London', automatic: true});
        expect(result).toEqual({
            selected: UTC,
            automatic: true,
        });
    });

    it('should normalize a legacy timezone alias from Intl to its supported timezone', async () => {
        jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
            () =>
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                ({
                    resolvedOptions: () => ({timeZone: 'Asia/Calcutta'}),
                }) as Intl.DateTimeFormat,
        );
        Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {'999': {accountID: 999, timezone: {selected: 'Asia/Kolkata', automatic: true}}});
        await waitForBatchedUpdates();

        // Given the stored timezone is already the supported equivalent of the Intl alias, it should stay unchanged
        expect(DateUtils.getCurrentTimezone({selected: 'Asia/Kolkata', automatic: true})).toEqual({
            selected: 'Asia/Kolkata',
            automatic: true,
        });

        // Given a stored timezone that differs, it should be updated to the supported timezone rather than the alias
        expect(DateUtils.getCurrentTimezone({selected: 'Europe/London', automatic: true})).toEqual({
            selected: 'Asia/Kolkata',
            automatic: true,
        });
    });

    it('canUpdateTimezone should return true when lastUpdatedTimezoneTime is more than 5 minutes ago', () => {
        // Use fake timers to control the current time
        jest.useFakeTimers();
        jest.setSystemTime(addMinutes(new Date(), 6));
        const isUpdateTimezoneAllowed = DateUtils.canUpdateTimezone();
        expect(isUpdateTimezoneAllowed).toBe(true);
    });

    it('canUpdateTimezone should return false when lastUpdatedTimezoneTime is less than 5 minutes ago', () => {
        // Use fake timers to control the current time
        jest.useFakeTimers();
        DateUtils.setTimezoneUpdated();
        jest.setSystemTime(addMinutes(new Date(), 4));
        const isUpdateTimezoneAllowed = DateUtils.canUpdateTimezone();
        expect(isUpdateTimezoneAllowed).toBe(false);
    });

    it('should return the date in calendar time when calling datetimeToRelative', () => {
        const aFewSecondsAgo = subSeconds(new Date(), 10).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToRelative(LOCALE, aFewSecondsAgo, UTC as SelectedTimezone)).toBe('less than a minute ago');

        const aMinuteAgo = subMinutes(new Date(), 1).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToRelative(LOCALE, aMinuteAgo, UTC as SelectedTimezone)).toBe('1 minute ago');

        const anHourAgo = subHours(new Date(), 1).toString();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        expect(DateUtils.datetimeToRelative(LOCALE, anHourAgo, UTC as SelectedTimezone)).toBe('about 1 hour ago');
    });

    it('subtractMillisecondsFromDateTime should subtract milliseconds from a given date and time', () => {
        const initialDateTime = '2023-07-18T10:30:00Z';
        const millisecondsToSubtract = 5000; // 5 seconds
        const expectedDateTime = '2023-07-18 10:29:55.000';
        const result = DateUtils.subtractMillisecondsFromDateTime(initialDateTime, millisecondsToSubtract);
        expect(result).toBe(expectedDateTime);
    });

    describe('Date Comparison Functions', () => {
        const today = new Date();
        const tomorrow = addDays(today, 1);
        const yesterday = subDays(today, 1);

        const todayInTimezone = toZonedTime(today, timezone);
        const tomorrowInTimezone = toZonedTime(tomorrow, timezone);
        const yesterdayInTimezone = toZonedTime(yesterday, timezone);

        it('isToday should correctly identify today', () => {
            expect(DateUtils.isToday(todayInTimezone, timezone)).toBe(true);
            expect(DateUtils.isToday(tomorrowInTimezone, timezone)).toBe(false);
            expect(DateUtils.isToday(yesterdayInTimezone, timezone)).toBe(false);
        });

        it('isTomorrow should correctly identify tomorrow', () => {
            expect(DateUtils.isTomorrow(tomorrowInTimezone, timezone)).toBe(true);
            expect(DateUtils.isTomorrow(todayInTimezone, timezone)).toBe(false);
            expect(DateUtils.isTomorrow(yesterdayInTimezone, timezone)).toBe(false);
        });

        it('isYesterday should correctly identify yesterday', () => {
            expect(DateUtils.isYesterday(yesterdayInTimezone, timezone)).toBe(true);
            expect(DateUtils.isYesterday(todayInTimezone, timezone)).toBe(false);
            expect(DateUtils.isYesterday(tomorrowInTimezone, timezone)).toBe(false);
        });
    });

    describe('getDBTime', () => {
        it('should return the date in the format expected by the database', () => {
            const getDBTime = DateUtils.getDBTime();
            expect(getDBTime).toBe(format(new Date(getDBTime), CONST.DATE.FNS_DB_FORMAT_STRING));
        });

        it('should represent the correct date in utc when used with a standard datetime string', () => {
            const timestamp = 'Mon Nov 21 2022 19:04:14 GMT-0800 (Pacific Standard Time)';
            const getDBTime = DateUtils.getDBTime(timestamp);
            expect(getDBTime).toBe('2022-11-22 03:04:14.000');
        });

        it('should represent the correct date in time when used with an ISO string', () => {
            const timestamp = '2022-11-22T03:08:04.326Z';
            const getDBTime = DateUtils.getDBTime(timestamp);
            expect(getDBTime).toBe('2022-11-22 03:08:04.326');
        });

        it('should represent the correct date in time when used with a unix timestamp', () => {
            const timestamp = 1669086850792;
            const getDBTime = DateUtils.getDBTime(timestamp);
            expect(getDBTime).toBe('2022-11-22 03:14:10.792');
        });
    });

    describe('formatWithUTCTimeZone', () => {
        describe('when the date is invalid', () => {
            it('returns an empty string', () => {
                const invalidDateStr = '';

                const formattedDate = DateUtils.formatMachineDateWithUTCTimeZone(invalidDateStr);

                expect(formattedDate).toEqual('');
            });
        });

        describe('when the date is valid', () => {
            const scenarios = [
                {dateFormat: CONST.DATE.FNS_FORMAT_STRING, expectedResult: '2022-11-07'},
                {dateFormat: CONST.DATE.FNS_TIMEZONE_FORMAT_STRING, expectedResult: '2022-11-07T00:00:00Z'},
                {dateFormat: CONST.DATE.FNS_DB_FORMAT_STRING, expectedResult: '2022-11-07 00:00:00.000'},
            ];

            test.each(scenarios)('returns the date as string with the format "$dateFormat"', ({dateFormat, expectedResult}) => {
                const formattedDate = DateUtils.formatWithUTCTimeZone(datetime, dateFormat, undefined);

                expect(formattedDate).toEqual(expectedResult);
            });
        });

        it('returns the correct date when the date with time is used', () => {
            const datetimeStr = '2022-11-07 17:48:00';
            const expectedResult = '2022-11-07';
            expect(DateUtils.formatMachineDateWithUTCTimeZone(datetimeStr)).toEqual(expectedResult);
        });

        it('formats locale-sensitive tokens in the locale it is given', () => {
            // The suite runs in English, so a Greek month name can only come from the locale argument.
            expect(DateUtils.formatWithUTCTimeZone(datetime, CONST.DATE.MONTH_FORMAT, el)).toEqual('Νοέμβριος');
        });
    });

    describe('getLastBusinessDayOfMonth', () => {
        const scenarios = [
            {
                // Last business day of May in 2025
                inputDate: new Date(2025, 4),
                expectedResult: 30,
            },
            {
                // Last business day  of February in 2024
                inputDate: new Date(2024, 2),
                expectedResult: 29,
            },
            {
                // Last business day of January in 2024
                inputDate: new Date(2024, 0),
                expectedResult: 31,
            },
            {
                // Last business day of September in 2023
                inputDate: new Date(2023, 8),
                expectedResult: 29,
            },
        ];

        test.each(scenarios)('returns a last business day based on the input date', ({inputDate, expectedResult}) => {
            const lastBusinessDay = DateUtils.getLastBusinessDayOfMonth(inputDate);

            expect(lastBusinessDay).toEqual(expectedResult);
        });
    });

    describe('isCardExpired', () => {
        it('should return true when the card is expired', () => {
            const cardMonth = 1;
            const cardYear = new Date().getFullYear() - 1;
            expect(DateUtils.isCardExpired(cardMonth, cardYear)).toBe(true);
        });

        it('should return false when the card is not expired', () => {
            const cardMonth = 1;
            const cardYear = new Date().getFullYear() + 1;
            expect(DateUtils.isCardExpired(cardMonth, cardYear)).toBe(false);
        });
    });

    describe('parseCalendarDate', () => {
        it('reads a stored date as local midnight', () => {
            // Given a date as forms and Search store it
            const storedDate = '2008-10-06';

            // When it is parsed for the calendar
            const date = DateUtils.parseCalendarDate(storedDate);

            // Then it is midnight of that day in local time, not UTC midnight, which would be the previous day west of UTC
            expect(date).toEqual(new Date(2008, 9, 6));
        });

        it('keeps the day and time of a stored date with a time', () => {
            // Given a transaction date that includes a time after a space
            const storedDate = '2025-02-05 10:30:00';

            // When it is parsed for the calendar
            const date = DateUtils.parseCalendarDate(storedDate);

            // Then the calendar day and time are kept in local time
            expect(date).toEqual(new Date(2025, 1, 5, 10, 30));
        });

        it('reads a date without leading zeros, as Search accepts it', () => {
            // Given a date typed in a Search query without leading zeros, which Search's date validation accepts
            const typedDate = '2025-2-5';

            // When it is parsed for the calendar
            const date = DateUtils.parseCalendarDate(typedDate);

            // Then it is February 5, 2025 at local midnight, so the calendar can show it and limit other days by it
            expect(date).toEqual(new Date(2025, 1, 5));
        });

        it('returns undefined when there is no date to parse', () => {
            // Given a missing value, a cleared form value and text that isn't a date
            // When each is parsed for the calendar
            // Then none of them becomes an invalid Date, so the calendar treats them all as "nothing selected"
            expect(DateUtils.parseCalendarDate(undefined)).toBeUndefined();
            expect(DateUtils.parseCalendarDate('')).toBeUndefined();
            expect(DateUtils.parseCalendarDate('not-a-date')).toBeUndefined();
        });
    });

    describe('isWithinCalendarPickerRange', () => {
        it('includes the first and last days of the range', () => {
            // Given the first and last days of CONST.CALENDAR_PICKER.MIN_DATE..MAX_DATE, at local midnight like the calendar's days
            const firstDay = startOfDay(CONST.CALENDAR_PICKER.MIN_DATE);
            const lastDay = startOfDay(CONST.CALENDAR_PICKER.MAX_DATE);

            // When each is checked
            // Then both can be selected, because the range includes its end days
            expect(DateUtils.isWithinCalendarPickerRange(firstDay)).toBe(true);
            expect(DateUtils.isWithinCalendarPickerRange(lastDay)).toBe(true);
        });

        it('excludes the days just outside the range', () => {
            // Given the day before MIN_DATE and the day after MAX_DATE
            const dayBefore = subDays(startOfDay(CONST.CALENDAR_PICKER.MIN_DATE), 1);
            const dayAfter = addDays(startOfDay(CONST.CALENDAR_PICKER.MAX_DATE), 1);

            // When each is checked
            // Then neither can be selected
            expect(DateUtils.isWithinCalendarPickerRange(dayBefore)).toBe(false);
            expect(DateUtils.isWithinCalendarPickerRange(dayAfter)).toBe(false);
        });
    });

    describe('getMonthNames', () => {
        it('returns twelve months in the given language', () => {
            const englishMonths = DateUtils.getMonthNames(undefined);
            expect(englishMonths).toHaveLength(12);
            expect(englishMonths.at(0)).toBe('January');
            expect(englishMonths.at(11)).toBe('December');
            expect(DateUtils.getMonthNames(de).at(0)).toBe('Januar');
        });

        it('uses the standalone month, which Greek and Polish inflect differently from the one beside a day', () => {
            // `MONTH_FORMAT` is `LLLL`, not `MMMM`. With `MMMM` a picker list would read the genitive `Ιανουαρίου`
            // or `stycznia`, meaning "of January", because those languages decline the month when a day number
            // follows it.
            expect(DateUtils.getMonthNames(el).at(0)).toBe('Ιανουάριος');
            expect(DateUtils.getMonthNames(pl).at(0)).toBe('styczeń');
            expect(DateUtils.getMonthNames(pl).at(11)).toBe('grudzień');
        });
    });

    describe('getFormattedQuarterForSearch', () => {
        it('covers each quarter with the right month boundaries', () => {
            // Given each quarter of 2026
            // When its label is built in English
            // Then the range inside the parentheses spans exactly that quarter's months, joined the way `Intl` writes a range
            expect(DateUtils.getFormattedQuarterForSearch(2026, 1, undefined)).toBe('Q1 2026 (Jan 1\u2009–\u2009Mar 31)');
            expect(DateUtils.getFormattedQuarterForSearch(2026, 2, undefined)).toBe('Q2 2026 (Apr 1\u2009–\u2009Jun 30)');
            expect(DateUtils.getFormattedQuarterForSearch(2026, 3, undefined)).toBe('Q3 2026 (Jul 1\u2009–\u2009Sep 30)');
            expect(DateUtils.getFormattedQuarterForSearch(2026, 4, undefined)).toBe('Q4 2026 (Oct 1\u2009–\u2009Dec 31)');
        });

        it('labels the quarter the way the locale does', () => {
            // Given the first quarter of 2026 in several languages
            // When its label is built
            // Then the quarter name comes from `QQQ` rather than a hardcoded `Q`, because `Intl.DateTimeFormat` has no
            // quarter option, and the day range in the parentheses is a localized `Intl` range, so French reads
            // `1 janv.` rather than `janv. 1`.
            expect(DateUtils.getFormattedQuarterForSearch(2026, 1, fr)).toBe('1er trim. 2026 (1 janv.\u2009–\u200931 mars)');
            expect(DateUtils.getFormattedQuarterForSearch(2026, 1, pl)).toBe('I kw. 2026 (1 sty–31 mar)');
            expect(DateUtils.getFormattedQuarterForSearch(2026, 1, nl)).toBe('K1 2026 (1 jan\u2009–\u200931 mrt)');
            expect(DateUtils.getFormattedQuarterForSearch(2026, 1, el)).toBe('Τ1 2026 (1 Ιαν – 31 Μαρ)');
            // German and Japanese keep the English-looking `Q1`, so a dropped locale would not show up there.
            expect(DateUtils.getFormattedQuarterForSearch(2026, 1, de)).toBe('Q1 2026 (1. Jan.\u2009–\u200931. März)');
        });
    });

    describe('getShortFormattedQuarterForSearch', () => {
        it('names every quarter of the year', () => {
            // Given the four quarters of 2026, whose boundaries the caller derives from the quarter number alone
            const quarters = [1, 2, 3, 4];

            // When each is rendered without a locale, which is the English default the search header shipped with
            const labels = quarters.map((quarter) => DateUtils.getShortFormattedQuarterForSearch(2026, quarter, undefined));

            // Then each label names its own quarter, so a wrong month offset would surface as a mislabelled group
            expect(labels).toEqual(['Q1 ’26', 'Q2 ’26', 'Q3 ’26', 'Q4 ’26']);
        });

        it('takes the quarter abbreviation from the language rather than hardcoding Q', () => {
            // Given a language that does not call a quarter "Q", which is what the previous `Q${quarter}` template
            // could never express
            // When the first quarter of 2026 is rendered in each
            // Then the abbreviation follows the language while the year suffix stays the same shape
            expect(DateUtils.getShortFormattedQuarterForSearch(2026, 1, fr)).toBe('1er trim. ’26');
            expect(DateUtils.getShortFormattedQuarterForSearch(2026, 1, pl)).toBe('I kw. ’26');
            expect(DateUtils.getShortFormattedQuarterForSearch(2026, 1, nl)).toBe('K1 ’26');
            expect(DateUtils.getShortFormattedQuarterForSearch(2026, 1, el)).toBe('Τ1 ’26');
        });

        it('leaves German and English alike, so a dropped locale would not show up in either', () => {
            // Given German, which happens to abbreviate quarters exactly as English does
            // When the same quarter is rendered in both
            // Then they match, which is why the assertions above use languages that differ instead
            expect(DateUtils.getShortFormattedQuarterForSearch(2026, 1, de)).toBe('Q1 ’26');
            expect(DateUtils.getShortFormattedQuarterForSearch(2026, 1, undefined)).toBe('Q1 ’26');
        });
    });

    describe('travel date formatters', () => {
        // Current year and a past year, to exercise both branches. `translate` stays English throughout, so the
        // assertions isolate `dateFnsLocale`: it drives the weekday, the month and the clock convention.
        const thisYear = new Date(2026, 2, 17, 8, 0);
        const pastYear = new Date(2023, 2, 17, 20, 30);

        beforeEach(() => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date(2026, 5, 1));
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it('getFormattedTransportDate uses the locale weekday, month, order and clock', () => {
            // Given a departure this year
            // When its label is formatted in English, German, Japanese and Greek
            // Then each language uses its own order and clock. German puts the day before the month and Japanese puts
            // the weekday last, which a fixed `EEEE, MMM d` could not do.
            expect(DateUtils.getFormattedTransportDate(translateLocal, undefined, thisYear)).toBe('Departs Tuesday, Mar 17 at 8:00 AM');
            expect(DateUtils.getFormattedTransportDate(translateLocal, de, thisYear)).toBe('Departs Dienstag, 17. März at 08:00');
            expect(DateUtils.getFormattedTransportDate(translateLocal, ja, thisYear)).toBe('Departs 3月17日火曜日 at 8:00');
            // Greek is the one shipped locale that keeps a 12-hour clock.
            expect(DateUtils.getFormattedTransportDate(translateLocal, el, thisYear)).toBe('Departs Τρίτη 17 Μαρ at 8:00 π.μ.');
        });

        it('getFormattedTransportDate adds the year outside the current year', () => {
            // Given a departure in a past year
            // When its label is formatted in German
            // Then the year is included, in German order, so the date is not mistaken for this year's
            expect(DateUtils.getFormattedTransportDate(translateLocal, de, pastYear)).toBe('Departs Freitag, 17. März 2023 at 20:30');
        });

        it('getFormattedTransportDateAndHour returns the date and hour separately, both localized', () => {
            // Given departures this year and in a past year
            // When the trip details split them into a date and an hour
            // Then both parts follow the language, and only the past-year date carries a year
            expect(DateUtils.getFormattedTransportDateAndHour(thisYear, undefined)).toEqual({date: 'Tuesday, Mar 17', hour: '8:00 AM'});
            expect(DateUtils.getFormattedTransportDateAndHour(thisYear, de)).toEqual({date: 'Dienstag, 17. März', hour: '08:00'});
            expect(DateUtils.getFormattedTransportDateAndHour(pastYear, de)).toEqual({date: 'Freitag, 17. März 2023', hour: '20:30'});
        });

        it('should leave the date and hour blank when a booking has no date', () => {
            // Given an incomplete reservation with an empty date from the travel parser
            const missingDate = new Date('');

            // When trip details format the unavailable departure or arrival
            const result = DateUtils.getFormattedTransportDateAndHour(missingDate, undefined);

            // Then opening the reservation does not throw or show an invented date
            expect(result).toEqual({date: '', hour: ''});
        });

        it('should leave trip-room departure labels blank when a booking has no date', () => {
            // Given a flight or rail reservation with no departure date
            const missingDate = new Date('');

            // When the trip room formats the departure label for each transit type
            const flightDate = DateUtils.getFormattedTransportDate(translateLocal, undefined, missingDate);
            const railDate = DateUtils.formatToLongDateWithWeekday(missingDate, undefined);

            // Then both labels remain blank rather than crashing the trip room
            expect(flightDate).toBe('');
            expect(railDate).toBe('');
        });

        it.each(['start', 'end'] as const)('should omit a reservation date range when its %s date is missing', (missingDate) => {
            // Given a hotel or car reservation with one unavailable date
            const start = missingDate === 'start' ? new Date('') : thisYear;
            const end = missingDate === 'end' ? new Date('') : thisYear;

            // When the trip room formats the booking date range
            const result = DateUtils.getFormattedReservationRangeDate(translateLocal, undefined, start, end);

            // Then no invalid date range is displayed
            expect(result).toBe('');
        });

        it.each(['start', 'end'] as const)('should omit a duration when the booking %s date is missing', (missingDate) => {
            // Given a train or connecting flight with one unavailable date
            const start = missingDate === 'start' ? new Date('') : thisYear;
            const end = missingDate === 'end' ? new Date('') : thisYear;

            // When trip details calculate the duration or layover
            const result = DateUtils.getFormattedDurationBetweenDates(translateLocal, start, end);

            // Then no invalid duration is displayed
            expect(result).toBeUndefined();
        });
    });

    describe('getStatusUntilDate', () => {
        const currentTimeZone = 'America/Los_Angeles' as SelectedTimezone;
        const inputTimeZoneNY = 'America/New_York' as SelectedTimezone;
        const inputTimeZoneParis = 'Europe/Paris' as SelectedTimezone;
        const inputTimeZoneTokyo = 'Asia/Tokyo' as SelectedTimezone;

        beforeEach(() => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2025-10-19T17:00:00Z'));
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it('formats every branch with the given locale clock', () => {
            // `translate` stays English so the assertion isolates what `dateFnsLocale` controls: German uses a
            // 24-hour clock, so each branch loses its meridiem, and it writes a numeric date day first with periods.
            const sameDay = tzFormat(toZonedTime(new Date('2025-10-19T22:34:00Z'), currentTimeZone), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: currentTimeZone});
            expect(DateUtils.getStatusUntilDate(translateLocal, de, sameDay, currentTimeZone, currentTimeZone)).toBe('Until 15:34');

            const sameYear = tzFormat(toZonedTime(new Date('2025-12-02T20:15:00Z'), currentTimeZone), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: currentTimeZone});
            expect(DateUtils.getStatusUntilDate(translateLocal, de, sameYear, currentTimeZone, currentTimeZone)).toBe('Until 02.12. 12:15');

            const otherYear = tzFormat(toZonedTime(new Date('2026-03-02T20:15:00Z'), currentTimeZone), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: currentTimeZone});
            expect(DateUtils.getStatusUntilDate(translateLocal, de, otherYear, currentTimeZone, currentTimeZone)).toBe('Until 02.03.2026 12:15');
        });

        it('returns empty string when input date is empty', () => {
            expect(DateUtils.getStatusUntilDate(translateLocal, undefined, '', inputTimeZoneNY, currentTimeZone)).toBe('');
        });

        it.each(['tomorrow', '+1 day', 'not a date', '2025-13-45 99:99:99'])('returns empty string for the clear-after value %p', (clearAfter) => {
            // Given a clear-after value the server accepts because PHP can parse it, but which is not a date here
            // When another user's status with that value is shown
            // Then nothing is shown instead of `format` throwing a RangeError that crashes the chat list
            expect(DateUtils.getStatusUntilDate(translateLocal, undefined, clearAfter, inputTimeZoneNY, currentTimeZone)).toBe('');
        });

        it.each(['Not/AZone', '', 'constructor'])('returns empty string for the timezone %p', (unknownTimezone) => {
            // Given a valid clear-after date and a timezone this platform doesn't know under any name, which another
            // user's personal details can hold
            const clearAfter = '2025-10-19 15:34:00';
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- other users' personal details can hold a timezone that isn't in the app's list
            const statusTimezone = unknownTimezone as SelectedTimezone;

            // When the status is shown with that timezone as the status owner's or the viewer's timezone
            // Then no expiry is shown, since there is no reliable time to show, instead of the error crashing the chat list
            expect(DateUtils.getStatusUntilDate(translateLocal, undefined, clearAfter, statusTimezone, currentTimeZone)).toBe('');
            expect(DateUtils.getStatusUntilDate(translateLocal, undefined, clearAfter, inputTimeZoneNY, statusTimezone)).toBe('');
        });

        it('reads the UTC offset timezone "Z" as UTC', () => {
            // Given a timezone that isn't in the app's list but that date-fns-tz reads as a UTC offset
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- other users' personal details can hold a timezone that isn't in the app's list
            const utcOffsetTimezone = 'Z' as SelectedTimezone;

            // When the status is shown with it as the status owner's or the viewer's timezone
            // Then the expiry is converted from or to UTC, such as 15:34 UTC being 8:34 AM in Los Angeles in October
            expect(DateUtils.getStatusUntilDate(translateLocal, undefined, '2025-10-19 15:34:00', utcOffsetTimezone, currentTimeZone)).toBe('Until 8:34 AM');
            expect(DateUtils.getStatusUntilDate(translateLocal, undefined, '2025-10-19 15:34:00', inputTimeZoneNY, utcOffsetTimezone)).toBe('Until 7:34 PM');
        });

        it('returns "Until h:mm a" when input and current timezone are same', () => {
            const nowInTZ = toZonedTime(new Date(), currentTimeZone);
            const targetTime = set(nowInTZ, {hours: 15, minutes: 34, seconds: 0, milliseconds: 0});
            const inputDateStr = tzFormat(targetTime, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: currentTimeZone});

            const result = DateUtils.getStatusUntilDate(translateLocal, undefined, inputDateStr, currentTimeZone, currentTimeZone);
            // eslint-disable-next-line rulesdir/require-locale-for-localized-date-format -- mirrors the undefined locale passed to getStatusUntilDate above, so the expectation matches what it produces.
            const expectedLabel = tzFormat(targetTime, CONST.DATE.LOCAL_TIME_FORMAT, {timeZone: currentTimeZone});

            expect(result).toBe(`Until ${expectedLabel}`);
        });

        it('returns "Until tomorrow" when end of day is in the same timezone', () => {
            const nowInCurrent = toZonedTime(new Date(), currentTimeZone);
            const endOfTodayCurrent = endOfDay(nowInCurrent);

            const inputDateStrNY = tzFormat(endOfTodayCurrent, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: inputTimeZoneNY});

            const result = DateUtils.getStatusUntilDate(translateLocal, undefined, inputDateStrNY, inputTimeZoneNY, inputTimeZoneNY);
            expect(result).toBe('Until tomorrow');
        });

        it('returns "Until h:mm a" for later today in a different timezone', () => {
            const targetTimeLA = set(toZonedTime(new Date(), currentTimeZone), {hours: 15, minutes: 34, seconds: 0, milliseconds: 0});
            const inputDateStrNY = tzFormat(targetTimeLA, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: inputTimeZoneNY});

            const result = DateUtils.getStatusUntilDate(translateLocal, undefined, inputDateStrNY, inputTimeZoneNY, currentTimeZone);

            const date = fromZonedTime(inputDateStrNY, inputTimeZoneNY);
            const converted = toZonedTime(date, currentTimeZone);
            // eslint-disable-next-line rulesdir/require-locale-for-localized-date-format -- mirrors the undefined locale passed to getStatusUntilDate above, so the expectation matches what it produces.
            const expectedLabel = tzFormat(converted, CONST.DATE.LOCAL_TIME_FORMAT, {timeZone: currentTimeZone});

            expect(result).toBe(`Until ${expectedLabel}`);
        });

        it('returns "Until MM/dd h:mm a" for future date within the same year in a different timezone', () => {
            const twoDaysLaterLA = addDays(set(toZonedTime(new Date(), currentTimeZone), {hours: 15, minutes: 0, seconds: 0, milliseconds: 0}), 2);
            const inputDateStrParis = tzFormat(twoDaysLaterLA, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: inputTimeZoneParis});

            const result = DateUtils.getStatusUntilDate(translateLocal, undefined, inputDateStrParis, inputTimeZoneParis, currentTimeZone);

            const date = fromZonedTime(inputDateStrParis, inputTimeZoneParis);
            const converted = toZonedTime(date, currentTimeZone);
            // With no locale the date falls back to en-US, which writes a short numeric date as MM/dd.
            // eslint-disable-next-line rulesdir/require-locale-for-localized-date-format -- mirrors the undefined locale passed to getStatusUntilDate above, so the expectation matches what it produces.
            const expectedLabel = tzFormat(converted, `MM/dd ${CONST.DATE.LOCAL_TIME_FORMAT}`, {timeZone: currentTimeZone});

            expect(result).toBe(`Until ${expectedLabel}`);
        });

        it('returns "Until MM/dd h:mm a" when "until today" crosses into next day in current timezone', () => {
            const endOfTodayTokyo = endOfDay(toZonedTime(new Date(), inputTimeZoneTokyo));
            const inputDateStrTokyo = tzFormat(endOfTodayTokyo, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: inputTimeZoneTokyo});

            const result = DateUtils.getStatusUntilDate(translateLocal, undefined, inputDateStrTokyo, inputTimeZoneTokyo, currentTimeZone);

            const date = fromZonedTime(inputDateStrTokyo, inputTimeZoneTokyo);
            const converted = toZonedTime(date, currentTimeZone);

            // With no locale the date falls back to en-US, which writes a short numeric date as MM/dd.
            // eslint-disable-next-line rulesdir/require-locale-for-localized-date-format -- mirrors the undefined locale passed to getStatusUntilDate above, so the expectation matches what it produces.
            const expectedLabel = tzFormat(converted, `MM/dd ${CONST.DATE.LOCAL_TIME_FORMAT}`, {timeZone: currentTimeZone});

            expect(result).toBe(`Until ${expectedLabel}`);
        });

        it('returns "Until MM/dd/yyyy h:mm a" for a date in a different year across timezones', () => {
            const laFutureDateStr = '2026-01-02 09:15:00';
            const inputDateStrTokyo = tzFormat(fromZonedTime(laFutureDateStr, currentTimeZone), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING, {timeZone: inputTimeZoneTokyo});

            const result = DateUtils.getStatusUntilDate(translateLocal, undefined, inputDateStrTokyo, inputTimeZoneTokyo, currentTimeZone);

            const date = fromZonedTime(inputDateStrTokyo, inputTimeZoneTokyo);
            const converted = toZonedTime(date, currentTimeZone);
            // With no locale the date falls back to en-US, which writes a numeric date with a year as MM/dd/yyyy.
            // eslint-disable-next-line rulesdir/require-locale-for-localized-date-format -- mirrors the undefined locale passed to getStatusUntilDate above, so the expectation matches what it produces.
            const expectedLabel = tzFormat(converted, `MM/dd/yyyy ${CONST.DATE.LOCAL_TIME_FORMAT}`, {timeZone: currentTimeZone});

            expect(result).toBe(`Until ${expectedLabel}`);
        });
    });

    describe('getFormattedSplitDateRange', () => {
        const translateEN = <TPath extends TranslationPaths>(path: TPath, ...params: TranslationParameters<TPath>) => translate(LOCALE, path, ...params);

        it('should return empty string when startDate is undefined', () => {
            const result = DateUtils.getFormattedSplitDateRange(translateEN, undefined, '2024-01-15', undefined);
            expect(result).toBe('');
        });

        it('should return empty string when endDate is undefined', () => {
            const result = DateUtils.getFormattedSplitDateRange(translateEN, '2024-01-10', undefined, undefined);
            expect(result).toBe('');
        });

        it('should return empty string when both dates are undefined', () => {
            const result = DateUtils.getFormattedSplitDateRange(translateEN, undefined, undefined, undefined);
            expect(result).toBe('');
        });

        it('should show readable dates instead of the raw yyyy-MM-dd values', () => {
            // Given a split over a few days, shown to an English user
            // When its date range title is built
            // Then each date is an abbreviated date with a year, since nobody writes dates as the stored `yyyy-MM-dd`
            expect(DateUtils.getFormattedSplitDateRange(translateEN, '2024-01-10', '2024-01-15', undefined)).toBe('Jan 10, 2024 to Jan 15, 2024 (6 days)');
        });

        it('should order the dates the way the language does', () => {
            // Given the same split shown with German date formatting
            // When its date range title is built
            // Then the day comes before the month in each date
            expect(DateUtils.getFormattedSplitDateRange(translateEN, '2024-01-10', '2024-01-15', de)).toBe('10. Jan. 2024 to 15. Jan. 2024 (6 days)');
        });

        it('should return empty string when a date cannot be read', () => {
            // Given a split whose start date is not a valid date
            // When its date range title is built
            // Then nothing is shown instead of `Intl` throwing a RangeError
            expect(DateUtils.getFormattedSplitDateRange(translateEN, 'not a date', '2024-01-15', undefined)).toBe('');
        });

        it('should return plural form for multiple days', () => {
            // Given a split over six days
            // When its title is built
            // Then both dates and the plural day count are shown
            const result = DateUtils.getFormattedSplitDateRange(translateEN, '2024-01-10', '2024-01-15', undefined);
            expect(result).toContain('Jan 10, 2024');
            expect(result).toContain('to');
            expect(result).toContain('Jan 15, 2024');
            expect(result).toContain('6 days');
        });

        it('should return correct format for 2 days', () => {
            // Given a split over two consecutive days
            // When its title is built
            // Then the count includes both the first and last day
            const result = DateUtils.getFormattedSplitDateRange(translateEN, '2024-01-10', '2024-01-11', undefined);
            expect(result).toContain('Jan 10, 2024');
            expect(result).toContain('to');
            expect(result).toContain('Jan 11, 2024');
            expect(result).toContain('2 days');
        });

        it('should handle cross-month date ranges', () => {
            // Given a split that runs from January into February
            // When its title is built
            // Then the count spans the month boundary
            const result = DateUtils.getFormattedSplitDateRange(translateEN, '2024-01-25', '2024-02-05', undefined);
            expect(result).toContain('Jan 25, 2024');
            expect(result).toContain('to');
            expect(result).toContain('Feb 5, 2024');
            expect(result).toContain('12 days');
        });

        it('should handle cross-year date ranges', () => {
            // Given a split that runs over New Year
            // When its title is built
            // Then each date carries its own year
            const result = DateUtils.getFormattedSplitDateRange(translateEN, '2023-12-25', '2024-01-05', undefined);
            expect(result).toContain('Dec 25, 2023');
            expect(result).toContain('to');
            expect(result).toContain('Jan 5, 2024');
            expect(result).toContain('12 days');
        });
    });

    describe('formatCountdownTimer', () => {
        const mockTranslate: LocaleContextProps['translate'] = (path, ...params) => translate(LOCALE, path, ...params);

        it('should format hours, minutes, and seconds correctly', () => {
            const result = DateUtils.formatCountdownTimer(mockTranslate, 5, 30, 45);
            expect(result).toBe('5h : 30m : 45s');
        });

        it('should pad single digit minutes with leading zero', () => {
            const result = DateUtils.formatCountdownTimer(mockTranslate, 2, 5, 30);
            expect(result).toBe('2h : 05m : 30s');
        });

        it('should pad single digit seconds with leading zero', () => {
            const result = DateUtils.formatCountdownTimer(mockTranslate, 1, 15, 8);
            expect(result).toBe('1h : 15m : 08s');
        });

        it('should pad both minutes and seconds with leading zeros', () => {
            const result = DateUtils.formatCountdownTimer(mockTranslate, 0, 3, 7);
            expect(result).toBe('0h : 03m : 07s');
        });

        it('should handle zero values for all parameters', () => {
            const result = DateUtils.formatCountdownTimer(mockTranslate, 0, 0, 0);
            expect(result).toBe('0h : 00m : 00s');
        });

        it('should handle large hour values', () => {
            const result = DateUtils.formatCountdownTimer(mockTranslate, 23, 59, 59);
            expect(result).toBe('23h : 59m : 59s');
        });
    });

    describe('formatUTCDateTimeToDateInTimezone', () => {
        const originalTZ = process.env.TZ;

        beforeEach(() => {
            process.env.TZ = 'UTC';
        });

        afterEach(() => {
            process.env.TZ = originalTZ;
        });

        it('should return empty string when utcDateTime is empty', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            expect(DateUtils.formatUTCDateTimeToDateInTimezone('', UTC as SelectedTimezone)).toBe('');
        });

        it('should return empty string when timeZone is empty', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            expect(DateUtils.formatUTCDateTimeToDateInTimezone('2024-01-15 08:00:00', '' as SelectedTimezone)).toBe('');
        });

        it('should return date in yyyy-MM-dd format when timeZone is UTC', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.formatUTCDateTimeToDateInTimezone('2024-01-15 08:00:00', UTC as SelectedTimezone);
            expect(result).toBe('2024-01-15');
        });

        it('should convert UTC datetime to target timezone date', () => {
            // America/New_York is UTC-5 in January (EST), so 2024-01-15 08:00:00 UTC = 2024-01-15 03:00:00 EST
            const americaNewYork = 'America/New_York' as SelectedTimezone;
            const result = DateUtils.formatUTCDateTimeToDateInTimezone('2024-01-15 08:00:00', americaNewYork);
            expect(result).toBe('2024-01-15');
        });

        it('should handle UTC datetime that falls on previous day in target timezone', () => {
            // America/New_York is UTC-5, so 2024-01-15 02:00:00 UTC = 2024-01-14 21:00:00 EST
            const americaNewYork = 'America/New_York' as SelectedTimezone;
            const result = DateUtils.formatUTCDateTimeToDateInTimezone('2024-01-15 02:00:00', americaNewYork);
            expect(result).toBe('2024-01-14');
        });

        it('should handle UTC datetime with milliseconds', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.formatUTCDateTimeToDateInTimezone('2024-01-15 08:00:00.000', UTC as SelectedTimezone);
            expect(result).toBe('2024-01-15');
        });

        it('should handle date-only format (parses as midnight UTC)', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.formatUTCDateTimeToDateInTimezone('2024-01-15', UTC as SelectedTimezone);
            expect(result).toBe('2024-01-15');
        });

        it('should return empty string for invalid date', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.formatUTCDateTimeToDateInTimezone('invalid-date', UTC as SelectedTimezone);
            expect(result).toBe('');
        });
    });

    describe('formatViolationSnapshotStartedAtDate', () => {
        const originalTZ = process.env.TZ;

        beforeEach(() => {
            process.env.TZ = 'UTC';
        });

        afterEach(() => {
            process.env.TZ = originalTZ;
        });

        it('should return empty string when violationSnapshotStartedAt is empty', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            expect(DateUtils.formatViolationSnapshotStartedAtDate('', UTC as SelectedTimezone, undefined)).toBe('');
        });

        it('should return empty string when timeZone is undefined', () => {
            expect(DateUtils.formatViolationSnapshotStartedAtDate('2026-06-20', undefined, undefined)).toBe('');
        });

        it('should format a date-only value as its calendar date', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.formatViolationSnapshotStartedAtDate('2026-06-20', UTC as SelectedTimezone, undefined);
            expect(result).toBe('June 20th, 2026');
        });

        it('should keep a date-only value on its own day in a timezone behind UTC', () => {
            // Given a date-only snapshot boundary and a user whose timezone is behind UTC
            const americaNewYork: SelectedTimezone = 'America/New_York';

            // When the boundary is formatted for that user
            const result = DateUtils.formatViolationSnapshotStartedAtDate('2026-06-20', americaNewYork, undefined);

            // Then the stored day is shown. A date-only value is a calendar boundary, so moving it into the user's
            // timezone as if it were midnight UTC would wrongly show June 19.
            expect(result).toBe('June 20th, 2026');
        });

        it('should format a UTC datetime value in the target timezone', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.formatViolationSnapshotStartedAtDate('2026-06-20 00:00:00', UTC as SelectedTimezone, undefined);
            expect(result).toBe('June 20th, 2026');
        });

        it('should format a UTC datetime using the target timezone date', () => {
            const americaNewYork = 'America/New_York' as SelectedTimezone;
            const result = DateUtils.formatViolationSnapshotStartedAtDate('2026-06-20 02:00:00', americaNewYork, undefined);
            expect(result).toBe('June 19th, 2026');
        });

        it('should return empty string for invalid date', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.formatViolationSnapshotStartedAtDate('invalid-date', UTC as SelectedTimezone, undefined);
            expect(result).toBe('');
        });
    });

    describe('normalizeDateToStartOfDay', () => {
        const originalTZ = process.env.TZ;

        beforeEach(() => {
            process.env.TZ = 'UTC';
        });

        afterEach(() => {
            process.env.TZ = originalTZ;
        });

        it('should return midnight local time as UTC in DB format when timeZone is UTC', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.normalizeDateToStartOfDay('2024-01-15', UTC as SelectedTimezone);
            expect(result).toBe('2024-01-15 00:00:00');
        });

        it('should match getDBTime of startOfDay for the parsed date (without milliseconds)', () => {
            const dateStr = '2022-11-07';
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.normalizeDateToStartOfDay(dateStr, UTC as SelectedTimezone);
            const expected = DateUtils.getDBTime(fromZonedTime(startOfDay(new Date(`${dateStr}T00:00:00.000Z`)), UTC).valueOf()).replace(/\.\d{3}$/, '');
            expect(result).toBe(expected);
        });

        it('should return midnight in target timezone as UTC in DB format when timeZone is not UTC', () => {
            // America/New_York is UTC-5 in January (EST), so 2024-01-15 00:00:00 EST = 2024-01-15 05:00:00 UTC
            const americaNewYork = 'America/New_York' as SelectedTimezone;
            const result = DateUtils.normalizeDateToStartOfDay('2024-01-15', americaNewYork);
            expect(result).toBe('2024-01-15 05:00:00');
        });

        it.each(['constructor', '__proto__', 'toString', 'Not/AZone'])('should fall back to UTC for the timezone %p instead of throwing', (unknownTimezone) => {
            // Given a card assignee's timezone that the platform doesn't know
            // When an admin saves the card's validity dates
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.normalizeDateToStartOfDay('2024-01-15', unknownTimezone as SelectedTimezone);

            // Then the date is read as UTC, as when the assignee has no timezone, instead of throwing
            expect(result).toBe('2024-01-15 00:00:00');
        });
    });

    describe('normalizeDateToEndOfDay', () => {
        const originalTZ = process.env.TZ;

        beforeEach(() => {
            process.env.TZ = 'UTC';
        });

        afterEach(() => {
            process.env.TZ = originalTZ;
        });

        it('should return end of day local time as UTC in DB format when timeZone is UTC', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.normalizeDateToEndOfDay('2024-01-15', UTC as SelectedTimezone);
            expect(result).toBe('2024-01-15 23:59:59');
        });

        it('should match getDBTime of endOfDay for the parsed date (without milliseconds)', () => {
            const dateStr = '2022-11-07';
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.normalizeDateToEndOfDay(dateStr, UTC as SelectedTimezone);
            const expected = DateUtils.getDBTime(fromZonedTime(endOfDay(new Date(`${dateStr}T00:00:00.000Z`)), UTC).valueOf()).replace(/\.\d{3}$/, '');
            expect(result).toBe(expected);
        });

        it('should return end of day in target timezone as UTC in DB format when timeZone is not UTC', () => {
            // America/New_York is UTC-5 in January (EST), so 2024-01-15 23:59:59 EST = 2024-01-16 04:59:59 UTC
            const americaNewYork = 'America/New_York' as SelectedTimezone;
            const result = DateUtils.normalizeDateToEndOfDay('2024-01-15', americaNewYork);
            expect(result).toBe('2024-01-16 04:59:59');
        });

        it.each(['constructor', '__proto__', 'toString', 'Not/AZone'])('should fall back to UTC for the timezone %p instead of throwing', (unknownTimezone) => {
            // Given a card assignee's timezone that the platform doesn't know
            // When an admin saves the card's validity dates
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const result = DateUtils.normalizeDateToEndOfDay('2024-01-15', unknownTimezone as SelectedTimezone);

            // Then the date is read as UTC, as when the assignee has no timezone, instead of throwing
            expect(result).toBe('2024-01-15 23:59:59');
        });
    });

    describe('formatToLongDateInTimeZone', () => {
        // cspell:ignore Juni junio Samstag
        const NEW_YORK: SelectedTimezone = 'America/New_York';
        const TOKYO: SelectedTimezone = 'Asia/Tokyo';

        it('keeps the English long date unchanged', () => {
            // Given a date-only value and no locale, which falls back to en-US
            // When it is formatted, with and without the weekday
            // Then English keeps the `MMMM d, yyyy` and `eeee, MMMM d, yyyy` shapes the schedule call pages had before
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-20', NEW_YORK, undefined)).toBe('June 20, 2026');
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-20', NEW_YORK, undefined, true)).toBe('Saturday, June 20, 2026');
        });

        it('orders the date the way each language does', () => {
            // Given languages that do not write a long date in the US order
            // When the same date is formatted in each
            // Then German puts the day first and Spanish adds its `de` between the parts
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-20', NEW_YORK, de)).toBe('20. Juni 2026');
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-20', NEW_YORK, de, true)).toBe('Samstag, 20. Juni 2026');
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-20', NEW_YORK, es)).toBe('20 de junio de 2026');
        });

        it('keeps a date-only value on its own day in every timezone', () => {
            // Given a picked call date with no time, in timezones on both sides of UTC
            // When it is formatted in each
            // Then the picked day is shown, because a date-only value is a calendar day and is shown as stored
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-20', NEW_YORK, undefined)).toBe('June 20, 2026');
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-20', TOKYO, undefined)).toBe('June 20, 2026');
        });

        it.each([
            {timeZone: 'America/Santiago', date: '2026-09-06', expected: 'September 6, 2026'},
            {timeZone: 'Asia/Beirut', date: '2026-03-29', expected: 'March 29, 2026'},
            {timeZone: 'America/Havana', date: '2026-03-08', expected: 'March 8, 2026'},
        ] satisfies Array<{timeZone: SelectedTimezone; date: string; expected: string}>)(
            'keeps a date-only value on its own day when daylight saving time starts at midnight in $timeZone',
            ({timeZone, date, expected}) => {
                // Given a picked call date on the day daylight saving time starts at midnight, so that midnight does not exist
                // When it is formatted in that timezone
                // Then the picked day is still shown. Reading it as local midnight would land on 23:00 the day before.
                expect(DateUtils.formatToLongDateInTimeZone(date, timeZone, undefined)).toBe(expected);
            },
        );

        it('shows an instant on the day it falls on in the target timezone', () => {
            // Given a call time that is late on June 20 in New York, which is already June 21 in UTC
            // When it is formatted in New York
            // Then the New York day is shown
            expect(DateUtils.formatToLongDateInTimeZone('2026-06-21T02:00:00Z', NEW_YORK, undefined)).toBe('June 20, 2026');
        });

        it('returns an empty string for an invalid date', () => {
            // Given a value that is not a date
            // When it is formatted
            // Then nothing is shown instead of `Intl` throwing a RangeError into the render
            expect(DateUtils.formatToLongDateInTimeZone('not a date', NEW_YORK, undefined)).toBe('');
        });
    });

    describe('getFormattedCancellationDate', () => {
        it('should format the date using the venue timezone embedded in the ISO string', () => {
            // Pin "now" before 2026 so the 2026 date is treated as a non-current year and the year is shown.
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2025-01-01T00:00:00Z'));
            // 2026-04-19T15:00:00+07:00 — venue is UTC+7, device timezone is UTC
            const result = DateUtils.getFormattedCancellationDate('2026-04-19T15:00:00+07:00', undefined);
            // Should display 3:00 PM in the venue's +07:00 timezone, not converted to device-local time
            expect(result).toBe('Sunday, Apr 19, 2026 3:00 PM, GMT+7');
        });

        it('should format without year when date is in the current year', () => {
            // Pin "now" to 2026 so the 2026 date is treated as the current year and the year is omitted.
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2026-06-01T00:00:00Z'));
            const result = DateUtils.getFormattedCancellationDate('2026-06-15T10:30:00+00:00', undefined);
            expect(result).toBe('Monday, Jun 15 10:30 AM, UTC');
        });

        it('should return empty string for falsy input', () => {
            expect(DateUtils.getFormattedCancellationDate('', undefined)).toBe('');
        });

        it('should show the wall-clock time without a timezone label when no timezone offset is present in the ISO string', () => {
            // Given a wall-clock time with no offset, so its timezone is unknown.
            // Pin "now" before 2026 so the 2026 date is treated as a non-current year and the year is shown.
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2025-01-01T00:00:00Z'));

            // When it is formatted
            const result = DateUtils.getFormattedCancellationDate('2026-04-19T15:00:00', undefined);

            // Then the time is shown as-is with no guessed timezone label
            expect(result).toBe('Sunday, Apr 19, 2026 3:00 PM');
        });

        it('should append the local time label when no timezone offset is present in the ISO string', () => {
            // Given a hotel-local deadline with no offset, so the hotel page passes a label saying it is the hotel's local time
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2026-10-01T00:00:00Z'));

            // When it is formatted with the label
            const result = DateUtils.getFormattedCancellationDate('2026-10-19T23:59:00', undefined, "hotel's local time");

            // Then the label is shown at the end in place of a timezone label
            expect(result).toBe("Monday, Oct 19 11:59 PM, hotel's local time");
        });

        it('should keep the GMT offset label instead of the local time label when an offset is present', () => {
            // Given a hotel deadline with a known offset
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2026-10-01T00:00:00Z'));

            // When it is formatted with the local time label
            const result = DateUtils.getFormattedCancellationDate('2026-10-19T23:59:00+01:00', undefined, "hotel's local time");

            // Then the known offset is shown, since it is more precise than the label
            expect(result).toBe('Monday, Oct 19 11:59 PM, GMT+1');
        });

        it('should label a UTC time ending in Z as UTC', () => {
            // Given a deadline that ends in Z, so its timezone is known
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2025-01-01T00:00:00Z'));

            // When it is formatted
            const result = DateUtils.getFormattedCancellationDate('2026-04-19T15:00:00Z', undefined);

            // Then it keeps the UTC label
            expect(result).toBe('Sunday, Apr 19, 2026 3:00 PM, UTC');
        });

        it('should use the given locale for the weekday, the month, the order and the clock', () => {
            // Given a cancellation deadline in the venue's timezone, in a year other than the current one
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2025-01-01T00:00:00Z'));

            // When it is formatted in German, Japanese and Greek
            // Then each language orders the date its own way and uses its own clock. German and Japanese use a 24-hour
            // clock, so the time loses its meridiem; German puts the day first and Japanese leads with the year.
            expect(DateUtils.getFormattedCancellationDate('2026-04-19T15:00:00+07:00', de)).toBe('Sonntag, 19. Apr. 2026 15:00, GMT+7');
            expect(DateUtils.getFormattedCancellationDate('2026-04-19T15:00:00+07:00', ja)).toBe('2026年4月19日日曜日 15:00, GMT+7');
            // Greek is the one shipped locale that keeps a 12-hour clock, with its own marker.
            expect(DateUtils.getFormattedCancellationDate('2026-04-19T15:00:00+07:00', el)).toBe('Κυριακή 19 Απρ 2026 3:00 μ.μ., GMT+7');
        });
    });

    describe('getRemainingSecondsInWindow', () => {
        const windowMs = 30 * 1000;

        it('should return 0 when no timestamp is provided', () => {
            expect(DateUtils.getRemainingSecondsInWindow(undefined, windowMs)).toBe(0);
        });

        it('should return the full window when the request just happened', () => {
            expect(DateUtils.getRemainingSecondsInWindow(Date.now(), windowMs)).toBe(30);
        });

        it('should return the remaining seconds part-way through the window', () => {
            expect(DateUtils.getRemainingSecondsInWindow(Date.now() - 10 * 1000, windowMs)).toBe(20);
        });

        it('should clamp to 0 once the window has elapsed', () => {
            expect(DateUtils.getRemainingSecondsInWindow(Date.now() - 31 * 1000, windowMs)).toBe(0);
        });

        it('should clamp to the full window when the timestamp is in the future', () => {
            expect(DateUtils.getRemainingSecondsInWindow(Date.now() + 10 * 1000, windowMs)).toBe(30);
        });
    });

    describe('getTimeOfDayGreetingKey', () => {
        const atHour = (hour: number, minute = 0) => set(new Date(), {hours: hour, minutes: minute, seconds: 0, milliseconds: 0});

        it('should return goodMorning from 4am up to noon', () => {
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(4))).toBe('goodMorning');
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(8, 30))).toBe('goodMorning');
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(11, 59))).toBe('goodMorning');
        });

        it('should return goodAfternoon from noon up to 5pm', () => {
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(12))).toBe('goodAfternoon');
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(14, 15))).toBe('goodAfternoon');
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(16, 59))).toBe('goodAfternoon');
        });

        it('should return goodEvening from 5pm up to 4am', () => {
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(17))).toBe('goodEvening');
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(21))).toBe('goodEvening');
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(0))).toBe('goodEvening');
            expect(DateUtils.getTimeOfDayGreetingKey(atHour(3, 59))).toBe('goodEvening');
        });
    });

    describe('time picker helpers with a non-English date-fns locale', () => {
        beforeEach(() => IntlStore.load(CONST.LOCALES.DE));

        it('combineDateAndTime parses the picker-submitted English AM/PM value', () => {
            expect(DateUtils.combineDateAndTime('02:00 PM', '2026-08-04')).toBe('2026-08-04 14:00:00');
            expect(DateUtils.combineDateAndTime('08:00 AM', '2026-08-04 00:00:00')).toBe('2026-08-04 08:00:00');
        });

        it('extractTime12Hour emits an English AM/PM marker whatever the active language', () => {
            // This value is the picker's wire format, not display text, so it stays English for the same reason
            // `combineDateAndTime` parses English: the period is compared against `CONST.TIME_PERIOD`.
            expect(DateUtils.extractTime12Hour('2026-08-04 12:00:00')).toBe('12:00 PM');
            expect(DateUtils.extractTime12Hour('2026-08-04 08:00:00')).toBe('08:00 AM');
            expect(DateUtils.extractTime12Hour('2026-08-04 12:00:00.500', true)).toBe('12:00:00.500 PM');
        });

        it('get12HourTimeObjectFromDate reads back what extractTime12Hour wrote', () => {
            const noon = DateUtils.extractTime12Hour('2026-08-04 12:00:00');
            expect(DateUtils.get12HourTimeObjectFromDate(noon).period).toBe(CONST.TIME_PERIOD.PM);
            const morning = DateUtils.extractTime12Hour('2026-08-04 08:00:00');
            expect(DateUtils.get12HourTimeObjectFromDate(morning)).toEqual({hour: '08', minute: '00', seconds: '00', milliseconds: '000', period: CONST.TIME_PERIOD.AM});
        });

        it('per diem start/end range built from picker values validates', () => {
            const newStart = DateUtils.combineDateAndTime('08:00 AM', '2026-08-04');
            const newEnd = DateUtils.combineDateAndTime('02:00 PM', '2026-08-04');
            expect(DateUtils.isValidStartEndTimeRange({startTime: newStart, endTime: newEnd})).toBe(true);
        });
    });

    describe('Search day formatting', () => {
        test('formats a compact day label', () => {
            // Given no locale, which falls back to en-US
            // When the compact date includes a year by default
            const label = DateUtils.getShortFormattedDayForSearch('2026-09-15', undefined);

            // Then the year stays compact and uses the locale's punctuation
            expect(label).toBe('Sep 15, 26');
        });

        // cspell:ignore Juni
        test.each([
            {locale: enUS, withoutYear: 'Jun 20', withYear: 'Jun 20, 26'},
            {locale: de, withoutYear: '20. Juni', withYear: '20. Juni 26'},
            {locale: es, withoutYear: '20 jun', withYear: '20 jun 26'},
            {locale: ja, withoutYear: '6月20日', withYear: '26年6月20日'},
        ])('localizes compact day labels for $locale.code', ({locale, withoutYear, withYear}) => {
            // Given the same calendar date in languages with different date ordering
            const day = '2026-06-20';

            // When the caller chooses each year mode
            const shortLabel = DateUtils.getShortFormattedDayForSearch(day, locale, false);
            const shortLabelWithYear = DateUtils.getShortFormattedDayForSearch(day, locale, true);

            // Then order, suffixes, and punctuation follow the locale in both modes
            expect(shortLabel).toBe(withoutYear);
            expect(shortLabelWithYear).toBe(withYear);
        });

        test('formats compact labels without the year when asked to', () => {
            // Given a chart whose points all fall in one year, so the year is left out of each axis label
            // When each compact formatter is asked to leave the year out
            // Then only the day, month, quarter or range remains
            expect(DateUtils.getShortFormattedDayForSearch('2026-09-15', undefined, false)).toBe('Sep 15');
            expect(DateUtils.getShortFormattedMonthForSearch(2026, 9, undefined, false)).toBe('Sep');
            expect(DateUtils.getShortFormattedQuarterForSearch(2026, 3, undefined, false)).toBe('Q3');
            expect(DateUtils.getShortFormattedDateRangeForSearch('2026-09-01', '2026-09-07', undefined, false)).toBe('Sep 1\u2009–\u20097');
            expect(DateUtils.getShortFormattedDateRangeForSearch('2026-09-28', '2026-10-04', undefined, false)).toBe('Sep 28\u2009–\u2009Oct 4');
        });
    });

    // cspell:ignore septiembre
    describe('Search month formatting', () => {
        test.each([
            {locale: enUS, expected: 'September 2026'},
            {locale: de, expected: 'September 2026'},
            {locale: es, expected: 'septiembre de 2026'},
            {locale: ja, expected: '2026年9月'},
            {locale: zhCN, expected: '2026年9月'},
        ])('localizes full month and year labels in $locale.code', ({locale, expected}) => {
            // Given a month whose year must precede it in some languages
            // When the shared formatter and Search wrapper name the same calendar month
            const label = DateUtils.formatToMonthYear(new Date(2026, 8, 1), locale);
            const searchLabel = DateUtils.getFormattedMonthForSearch(2026, 9, locale);

            // Then neither label imposes English ordering or drops the locale's connecting text
            expect(label).toBe(expected);
            expect(searchLabel).toBe(expected);
        });

        test.each([enUS, de, es, ja, zhCN])('uses locale-native compact years in $code', (locale) => {
            // Given a compact month label with a year, whose punctuation is owned by the locale
            const formatter = new Intl.DateTimeFormat(locale.code, {month: 'short', year: '2-digit', timeZone: 'UTC'});
            const expected = formatter.format(new Date('2026-09-01T00:00:00Z'));

            // When Search requests a compact month and year
            const label = DateUtils.getShortFormattedMonthForSearch(2026, 9, locale);

            // Then the requested short year is placed and punctuated by the locale
            expect(label).toBe(expected);
        });

        test('keeps English defaults and caller-controlled year omission', () => {
            // Given no explicit locale and a caller that can omit the year
            // When full, compact, and month-only labels are requested
            const full = DateUtils.getFormattedMonthForSearch(2026, 9, undefined);
            const compact = DateUtils.getShortFormattedMonthForSearch(2026, 9, undefined);
            const monthOnly = DateUtils.getShortFormattedMonthForSearch(2026, 9, undefined, false);

            // Then English keeps its full month name and the compact year loses only the decorative apostrophe
            expect(full).toBe('September 2026');
            expect(compact).toBe('Sep 26');
            expect(monthOnly).toBe('Sep');
        });
    });

    describe('getFormattedDateRange', () => {
        // cspell:ignore März
        // `Intl` puts thin spaces around the en dash in an English range.
        const THIN_SPACE = '\u2009';

        it('shows a single day as an abbreviated month and day', () => {
            // Given a trip that starts and ends on the same day
            // When its date range is formatted
            // Then only that day is shown, in English and in the German day-first order
            expect(DateUtils.getFormattedDateRange(translateLocal, undefined, new Date(2026, 2, 17), new Date(2026, 2, 17))).toBe('Mar 17');
            expect(DateUtils.getFormattedDateRange(translateLocal, de, new Date(2026, 2, 17), new Date(2026, 2, 17))).toBe('17. März');
        });

        it('joins a same-month range the way each language does', () => {
            // Given a trip within one month
            // When its date range is formatted
            // Then the language's own range form is used. A hand-written `MMM d-d` gave `März 17-20` in German, which
            // is not how German writes a range.
            const start = new Date(2026, 2, 17);
            const end = new Date(2026, 2, 20);
            expect(DateUtils.getFormattedDateRange(translateLocal, undefined, start, end)).toBe(`Mar 17${THIN_SPACE}–${THIN_SPACE}20`);
            expect(DateUtils.getFormattedDateRange(translateLocal, de, start, end)).toBe('17.–20. März');
            expect(DateUtils.getFormattedDateRange(translateLocal, es, start, end)).toBe('17–20 mar');
        });

        it('joins dates in different months with the translated connector', () => {
            // Given a trip that spans two months in the same year
            // When its date range is formatted
            // Then both dates are shown without a year and joined with the translated "to"
            expect(DateUtils.getFormattedDateRange(translateLocal, undefined, new Date(2026, 1, 28), new Date(2026, 2, 1))).toBe('Feb 28 to Mar 1');
        });

        it('adds the year when the range crosses into another year', () => {
            // Given a trip that spans New Year
            // When its date range is formatted
            // Then both dates carry their year so the range is not ambiguous
            expect(DateUtils.getFormattedDateRange(translateLocal, undefined, new Date(2023, 11, 28), new Date(2024, 0, 5))).toBe('Dec 28, 2023 to Jan 5, 2024');
        });
    });

    describe('getShortFormattedDateRangeForSearch', () => {
        describe.each([enUS, de, es, ja])('in $code', (locale) => {
            test.each([
                ['2026-06-20', '2026-06-20', false, false],
                ['2026-06-20', '2026-06-27', false, false],
                ['2026-06-20', '2026-06-27', true, true],
                ['2026-06-28', '2026-07-04', false, false],
                ['2026-06-28', '2026-07-04', true, true],
                ['2025-12-29', '2026-01-04', false, true],
                ['2025-12-29', '2026-01-04', true, true],
            ] as const)('localizes %s to %s with shouldShowYear=%s', (start, end, shouldShowYear, shouldIncludeYear) => {
                // Given a calendar range and the locale's own interval formatting rules
                const formatter = new Intl.DateTimeFormat(locale.code, {month: 'short', day: 'numeric', year: shouldIncludeYear ? '2-digit' : undefined, timeZone: 'UTC'});
                const expected = formatter.formatRange(new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`));

                // When the compact label is built, including when the caller asks to omit a cross-year range's years
                const label = DateUtils.getShortFormattedDateRangeForSearch(start, end, locale, shouldShowYear);

                // Then it uses localized ordering, year placement, and shared parts rather than a US pattern
                expect(label).toBe(expected);
            });
        });

        test('defaults to a compact year and English when no locale is given', () => {
            // Given no explicit locale or year choice
            const formatter = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: '2-digit', timeZone: 'UTC'});

            // When a compact range is formatted
            const label = DateUtils.getShortFormattedDateRangeForSearch('2026-06-20', '2026-06-27', undefined);

            // Then it keeps the default year inclusion while using the engine's localized punctuation
            expect(label).toBe(formatter.formatRange(new Date('2026-06-20T00:00:00Z'), new Date('2026-06-27T00:00:00Z')));
        });

        test.each([
            ['not a date', '2026-06-27'],
            ['2026-06-20', 'not a date'],
        ])('returns an empty label for invalid endpoints %s to %s', (start, end) => {
            // Given an unreadable range endpoint
            // When a compact label is requested
            const label = DateUtils.getShortFormattedDateRangeForSearch(start, end, enUS);

            // Then malformed data cannot throw from Intl during render
            expect(label).toBe('');
        });
    });

    describe('getFormattedDateRangeForSearch', () => {
        // cspell:ignore Sept
        // `Intl` puts thin spaces around the en dash in an English range.
        const THIN_SPACE = ' ';

        it('writes the shared month and year once in English', () => {
            // Given a week of Search results within one month
            // When its range label is built
            // Then the month and year are written once, the way `Intl` joins a range
            expect(DateUtils.getFormattedDateRangeForSearch('2025-09-01', '2025-09-07', undefined)).toBe(`Sep 1${THIN_SPACE}–${THIN_SPACE}7, 2025`);
        });

        it('joins the range the way each language does', () => {
            // Given the same week in German and Spanish
            // When its range label is built
            // Then each language puts the days first and uses its own range punctuation. The hand-written `MMM d - MMM d`
            // kept the US order and repeated the month.
            expect(DateUtils.getFormattedDateRangeForSearch('2025-09-01', '2025-09-07', de)).toBe('1.–7. Sept. 2025');
            expect(DateUtils.getFormattedDateRangeForSearch('2025-09-01', '2025-09-07', es)).toBe('1–7 sept 2025');
        });

        it('shows both years when the range crosses New Year', () => {
            // Given a range that starts in one year and ends in the next
            // When its range label is built
            // Then each end carries its own year
            expect(DateUtils.getFormattedDateRangeForSearch('2025-12-29', '2026-01-04', undefined)).toBe(`Dec 29, 2025${THIN_SPACE}–${THIN_SPACE}Jan 4, 2026`);
        });

        it('returns an empty string for a date that cannot be read', () => {
            // Given a range whose start is not a yyyy-MM-dd date
            // When its range label is built
            // Then nothing is shown instead of `Intl` throwing a RangeError
            expect(DateUtils.getFormattedDateRangeForSearch('not a date', '2025-09-07', undefined)).toBe('');
        });
    });

    describe('month and day', () => {
        // cspell:ignore Juni
        const CURRENT_YEAR = new Date().getFullYear();

        describe('formatToMonthDay', () => {
            it('keeps the English month and day unchanged', () => {
                // Given a date and no locale, which falls back to en-US
                // When it is formatted as a month and day
                // Then English keeps the `MMM d` shape it had before
                expect(DateUtils.formatToMonthDay(new Date(Date.UTC(2026, 5, 20)), undefined, 'UTC')).toBe('Jun 20');
            });

            it('orders the month and day the way each language does', () => {
                // Given languages that do not write a month and day in the US order
                // When the same date is formatted in each
                // Then German and Spanish put the day first and Japanese adds its day suffix. The hand-written `MMM d`
                // produced `Juni 20` and `6月 20` instead.
                const date = new Date(Date.UTC(2026, 5, 20));
                expect(DateUtils.formatToMonthDay(date, de, 'UTC')).toBe('20. Juni');
                expect(DateUtils.formatToMonthDay(date, es, 'UTC')).toBe('20 jun');
                expect(DateUtils.formatToMonthDay(date, ja, 'UTC')).toBe('6月20日');
            });

            it('returns an empty string for an invalid date', () => {
                // Given a date that cannot be read
                // When it is formatted
                // Then nothing is shown instead of `Intl` throwing a RangeError into the render
                expect(DateUtils.formatToMonthDay(new Date('not a date'), undefined)).toBe('');
            });
        });

        describe('formatToMonthDayWithOptionalYearInUTC', () => {
            it('leaves out the year for a date in the current year', () => {
                // Given a calendar date in the current year
                // When it is formatted
                // Then only the month and day are shown, in the language's own order
                expect(DateUtils.formatToMonthDayWithOptionalYearInUTC(`${CURRENT_YEAR}-06-20`, undefined)).toBe('Jun 20');
                expect(DateUtils.formatToMonthDayWithOptionalYearInUTC(`${CURRENT_YEAR}-06-20`, de)).toBe('20. Juni');
            });

            it('adds the year for a date in a past year', () => {
                // Given a calendar date from a previous year
                // When it is formatted
                // Then the year is included so the date is not mistaken for this year's
                expect(DateUtils.formatToMonthDayWithOptionalYearInUTC(`${CURRENT_YEAR - 2}-06-20`, undefined)).toBe(`Jun 20, ${CURRENT_YEAR - 2}`);
            });

            it('does not move the day for a midnight calendar date', () => {
                // Given a calendar date stored as midnight, which would fall on the previous day in a timezone behind UTC
                // When it is formatted
                // Then the stored day is shown, because a transaction date is a calendar value rather than an instant
                expect(DateUtils.formatToMonthDayWithOptionalYearInUTC(`${CURRENT_YEAR}-01-01 00:00:00`, undefined)).toBe('Jan 1');
            });

            it('leaves out the year for January 1 of the current year in every timezone', () => {
                // Given a stored January 1 date, at midday on January 1 in UTC, when it is January 1 on every device
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-01-01T12:00:00Z'));

                try {
                    // When it is formatted
                    // Then the date's year is read in UTC, the timezone it is shown in. Read in the device's timezone, the
                    // stored midnight falls on December 31 behind UTC and the date was mistaken for the previous year.
                    expect(DateUtils.formatToMonthDayWithOptionalYearInUTC('2026-01-01', de)).toBe('1. Jan.');
                } finally {
                    jest.useRealTimers();
                }
            });

            it('returns an empty string for an empty date', () => {
                // Given a missing date
                // When it is formatted
                // Then nothing is shown
                expect(DateUtils.formatToMonthDayWithOptionalYearInUTC('', undefined)).toBe('');
            });
        });

        describe('doesDateBelongToAPastYear', () => {
            it('returns false for January 1 of the current year in every timezone', () => {
                // Given a calendar date on January 1 of the current year, evaluated at midday on January 1 UTC
                // (so it is January 1 on every device, including UTC-negative timezones like America/Los_Angeles)
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-01-01T12:00:00Z'));

                try {
                    // When checking whether the date belongs to a past year
                    // Then January 1 of the current year must NOT be treated as a past year, while Dec 31 of the previous year must be
                    expect(DateUtils.doesDateBelongToAPastYear('2026-01-01')).toBe(false);
                    expect(DateUtils.doesDateBelongToAPastYear('2025-12-31')).toBe(true);
                } finally {
                    jest.useRealTimers();
                }
            });
        });
    });

    describe('local long date', () => {
        // cspell:ignore Juni junio
        describe('formatToLongDate', () => {
            it('keeps the English long date unchanged', () => {
                // Given a local date and no locale, which falls back to en-US
                // When it is formatted as a long date
                // Then English keeps the `MMMM d, yyyy` shape it had before
                expect(DateUtils.formatToLongDate(new Date(2026, 5, 20), undefined)).toBe('June 20, 2026');
            });

            it('orders the date the way each language does', () => {
                // Given languages that do not write a long date in the US order
                // When the same date is formatted in each
                // Then German puts the day first, Spanish adds its `de` between the parts and Japanese leads with the year
                const date = new Date(2026, 5, 20);
                expect(DateUtils.formatToLongDate(date, de)).toBe('20. Juni 2026');
                expect(DateUtils.formatToLongDate(date, es)).toBe('20 de junio de 2026');
                expect(DateUtils.formatToLongDate(date, ja)).toBe('2026年6月20日');
            });

            it('returns an empty string for an invalid date', () => {
                // Given a date that cannot be read
                // When it is formatted
                // Then nothing is shown instead of `Intl` throwing a RangeError into the render
                expect(DateUtils.formatToLongDate(new Date('not a date'), undefined)).toBe('');
            });
        });

        describe('formatToReadableString', () => {
            it('shows a yyyy-MM-dd date on its own day in the language order', () => {
                // Given a calendar date such as a search filter boundary or a distance rate start date
                // When it is formatted
                // Then the stored day is shown, ordered the way each language writes it
                expect(DateUtils.formatToReadableString('2026-06-20', undefined)).toBe('June 20, 2026');
                expect(DateUtils.formatToReadableString('2026-06-20', de)).toBe('20. Juni 2026');
            });
        });
    });

    describe('getFormattedReservationRangeDate', () => {
        // cspell:ignore Dienstag Freitag März
        beforeEach(() => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date(2026, 5, 1));
        });

        it('keeps the English reservation dates unchanged', () => {
            // Given a stay this year and a stay in a past year, with no locale, which falls back to en-US
            // When their date ranges are formatted
            // Then English keeps the `EEEE, MMM d` shape, adding the year only outside the current year
            expect(DateUtils.getFormattedReservationRangeDate(translateLocal, undefined, new Date(2026, 2, 17), new Date(2026, 2, 17))).toBe('Tuesday, Mar 17');
            expect(DateUtils.getFormattedReservationRangeDate(translateLocal, undefined, new Date(2023, 2, 17), new Date(2023, 2, 17))).toBe('Friday, Mar 17, 2023');
        });

        it('orders each reservation date the way the language does', () => {
            // Given a stay this year and a stay in a past year
            // When their date ranges are formatted in German
            // Then the day comes before the month. The hand-written pattern kept the US order and showed the month first.
            expect(DateUtils.getFormattedReservationRangeDate(translateLocal, de, new Date(2026, 2, 17), new Date(2026, 2, 17))).toBe('Dienstag, 17. März');
            expect(DateUtils.getFormattedReservationRangeDate(translateLocal, de, new Date(2023, 2, 17), new Date(2023, 2, 17))).toBe('Freitag, 17. März 2023');
        });
    });

    describe('ordinal long date', () => {
        // cspell:ignore Juni junio
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- 'UTC' is a valid IANA zone but is not in the SelectedTimezone union
        const UTC_TIMEZONE = 'UTC' as SelectedTimezone;

        // A UTC instant at midday, so the displayed day is the same in every timezone the test can run in.
        const SNAPSHOT_STARTED_AT = '2026-06-20 12:00:00';

        it('keeps the English ordinal date unchanged', () => {
            // Given a violation snapshot date and no locale, which falls back to en-US
            // When it is formatted for display
            // Then English keeps the ordinal day the hand-written pattern produced, so switching to a localized token is
            // invisible to English users
            expect(DateUtils.formatViolationSnapshotStartedAtDate(SNAPSHOT_STARTED_AT, UTC_TIMEZONE, undefined)).toBe('June 20th, 2026');
        });

        it('orders the date the way each language does', () => {
            // Given languages that do not write a long date in the US order
            // When the same date is formatted in each
            // Then the day comes before the month in German and Spanish, and Japanese leads with the year. A hand-written
            // pattern kept the US order for every language, which produced forms like `Juni 20., 2026`.
            expect(DateUtils.formatViolationSnapshotStartedAtDate(SNAPSHOT_STARTED_AT, UTC_TIMEZONE, de)).toBe('20. Juni 2026');
            expect(DateUtils.formatViolationSnapshotStartedAtDate(SNAPSHOT_STARTED_AT, UTC_TIMEZONE, es)).toBe('20 de junio de 2026');
            expect(DateUtils.formatViolationSnapshotStartedAtDate(SNAPSHOT_STARTED_AT, UTC_TIMEZONE, ja)).toBe('2026年6月20日');
        });
    });

    describe('formatToLongDateInUTC', () => {
        // cspell:ignore Juni junio juin
        it('keeps the English long date unchanged', () => {
            // Given a date and no locale, which falls back to en-US
            // When it is formatted as a long date
            // Then English keeps the `MMMM d, yyyy` shape it had before
            expect(DateUtils.formatToLongDateInUTC('2026-06-20', undefined)).toBe('June 20, 2026');
        });

        it('orders the date the way each language does', () => {
            // Given languages that do not write a long date in the US order
            // When the same date is formatted in each
            // Then German puts the day first, Spanish adds its `de` between the parts and Japanese leads with the year.
            // The hand-written pattern produced `Juni 20, 2026` and `junio 20, 2026` instead.
            expect(DateUtils.formatToLongDateInUTC('2026-06-20', de)).toBe('20. Juni 2026');
            expect(DateUtils.formatToLongDateInUTC('2026-06-20', es)).toBe('20 de junio de 2026');
            expect(DateUtils.formatToLongDateInUTC('2026-06-20', ja)).toBe('2026年6月20日');
        });

        it('does not move the day for a UTC midnight timestamp', () => {
            // Given a renewal or due date sent as UTC midnight, on a device in Los Angeles where that is still the
            // previous evening. Jest runs in UTC, where the day could never move, and setting `process.env.TZ` inside a
            // test has no effect, so `Intl` is made to default to Los Angeles instead. French is formatted nowhere else
            // in UTC, so its cached formatter is first built here.
            const OriginalDateTimeFormat = Intl.DateTimeFormat;
            const dateTimeFormatSpy = jest
                .spyOn(Intl, 'DateTimeFormat')
                .mockImplementation((locales, options) => new OriginalDateTimeFormat(locales, {...options, timeZone: options?.timeZone ?? 'America/Los_Angeles'}));

            // When it is formatted
            const formattedDates = [DateUtils.formatToLongDateInUTC('2026-06-20T00:00:00.000Z', fr), DateUtils.formatToLongDateInUTC('2026-06-20', fr)];
            dateTimeFormatSpy.mockRestore();

            // Then the UTC day is shown, matching the date the server meant
            expect(formattedDates).toEqual(['20 juin 2026', '20 juin 2026']);
        });

        it('returns an empty string for an invalid date', () => {
            // Given a value that is not a date
            // When it is formatted
            // Then nothing is shown, so callers that fall back to the raw value (such as payment history) still can
            expect(DateUtils.formatToLongDateInUTC('not a date', undefined)).toBe('');
        });
    });

    describe('custom status date', () => {
        it('shows a custom clear-after date as a numeric date in English', () => {
            // Given a custom status that clears at a specific date and time, and no locale, which falls back to en-US
            // When its clear-after description is built
            // Then the date uses the English numeric date order instead of the machine `yyyy-MM-dd` format
            expect(DateUtils.getLocalizedTimePeriodDescription(translateLocal, undefined, '2026-06-20 17:34:00')).toBe('06/20/2026 5:34 PM');
        });

        it('orders the numeric date the way the language does', () => {
            // Given the same custom status date in German
            // When its clear-after description is built
            // Then the day comes first with the separators German uses, and the time follows the German 24-hour clock
            expect(DateUtils.getLocalizedTimePeriodDescription(translateLocal, de, '2026-06-20 17:34:00')).toBe('20.06.2026 17:34');
        });

        it('returns an empty string for a date that cannot be read', () => {
            // Given a custom clear-after value that is not a date
            // When its description is built
            // Then nothing is shown instead of `Intl` throwing a RangeError into the status page
            expect(DateUtils.getLocalizedTimePeriodDescription(translateLocal, undefined, 'not a date')).toBe('');
        });
    });

    describe('getZoneAbbreviation', () => {
        // cspell:ignore MESZ
        const BERLIN: SelectedTimezone = 'Europe/Berlin';
        const NEW_YORK: SelectedTimezone = 'America/New_York';
        const TOKYO: SelectedTimezone = 'Asia/Tokyo';

        // Midsummer, so Berlin and New York are on daylight saving time
        const SUMMER_INSTANT = new Date('2026-06-20T12:00:00Z');

        it('keeps the English zone names unchanged', () => {
            // Given a summer time in New York in English. The app passes `enUS` for English, while no locale would leave
            // date-fns-tz on the system language, which is `GMT-4` on a German machine.
            // When its zone is named
            // Then English keeps its abbreviation
            expect(DateUtils.getZoneAbbreviation(SUMMER_INSTANT, NEW_YORK, enUS)).toBe('EDT');
        });

        it('names the zone the way the language does', () => {
            // Given zones that a language has its own abbreviation for
            // When they are named in that language
            // Then the language's own name is used rather than the English one, such as `MESZ` for summer time in
            // Berlin in German and `JST` for Tokyo in Japanese
            expect(DateUtils.getZoneAbbreviation(SUMMER_INSTANT, BERLIN, de)).toBe('MESZ');
            expect(DateUtils.getZoneAbbreviation(SUMMER_INSTANT, TOKYO, ja)).toBe('JST');
        });

        it.each(['Not/AZone', 'Z', '', 'constructor'])('returns empty string for the timezone %p', (unknownTimezone) => {
            // Given a timezone `Intl` doesn't know, which another user's personal details can hold
            // When its abbreviation is shown on that user's profile
            // Then nothing is shown, rather than the viewer's own abbreviation or a RangeError crashing the page
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- other users' personal details can hold a timezone that isn't in the app's list
            expect(DateUtils.getZoneAbbreviation(SUMMER_INSTANT, unknownTimezone as SelectedTimezone, enUS)).toBe('');
        });

        it('returns empty string for a datetime that is not a date', () => {
            // Given a datetime that cannot be parsed
            // When its zone is named
            // Then nothing is shown instead of a RangeError
            expect(DateUtils.getZoneAbbreviation('tomorrow', NEW_YORK, enUS)).toBe('');
        });
    });

    describe('formatInTimeZoneWithFallback', () => {
        it.each(['Not/AZone', 'constructor'])('formats the time at UTC with a UTC label for the timezone %p', (unknownTimezone) => {
            // Given a stored timezone that neither `Intl` nor the list of older zone names knows
            // When a time is formatted in it with its zone label
            // Then both the time and the label are UTC, rather than the time at UTC next to the device's own zone name
            expect(DateUtils.formatInTimeZoneWithFallback(new Date('2026-01-15T14:00:00Z'), unknownTimezone, 'HH:mm zzz', {locale: enUS})).toBe('14:00 UTC');
        });
    });

    describe('getMonthDateRange', () => {
        it('returns the first and last day of a month', () => {
            // Given February of a leap year, whose last day differs from other years
            // When its range is built
            // Then the range ends on the 29th
            expect(DateUtils.getMonthDateRange(2024, 2)).toEqual({start: '2024-02-01', end: '2024-02-29'});
        });

        it.each([0, 13, 1.5, Number.NaN])('returns undefined for month %p', (month) => {
            // Given a month that doesn't exist, which `Date` would roll into another year
            // When its range is built
            // Then there is no range rather than one in the wrong year
            expect(DateUtils.getMonthDateRange(2025, month)).toBeUndefined();
        });

        it('returns undefined for a year that is not an integer', () => {
            // Given a missing year, which `format` would throw on
            // When a range is built for it
            // Then there is no range rather than a crash
            expect(DateUtils.getMonthDateRange(Number.NaN, 6)).toBeUndefined();
        });
    });

    describe('getQuarterDateRange', () => {
        it('returns the first and last day of a quarter', () => {
            // Given the last quarter of the year
            // When its range is built
            // Then it covers October through December
            expect(DateUtils.getQuarterDateRange(2025, 4)).toEqual({start: '2025-10-01', end: '2025-12-31'});
        });

        it.each([0, 5, 2.5, Number.NaN])('returns undefined for quarter %p', (quarter) => {
            // Given a quarter that doesn't exist, which `Date` would roll into another year
            // When its range is built
            // Then there is no range rather than one in the wrong year
            expect(DateUtils.getQuarterDateRange(2025, quarter)).toBeUndefined();
        });
    });

    describe('getYearDateRange', () => {
        it('returns the first and last day of a year', () => {
            // Given a year
            // When its range is built
            // Then it covers January 1 through December 31
            expect(DateUtils.getYearDateRange(2025)).toEqual({start: '2025-01-01', end: '2025-12-31'});
        });

        it.each([2025.5, Number.NaN])('returns undefined for year %p', (year) => {
            // Given a year that isn't a whole number, which would build a date string no search can parse
            // When its range is built
            // Then there is no range rather than an invalid filter
            expect(DateUtils.getYearDateRange(year)).toBeUndefined();
        });
    });

    describe('isDateStringInMonth', () => {
        it('matches no date for a month outside the year', () => {
            // Given month 13, which would otherwise roll into January of the next year
            // When a January date is checked against it
            // Then it doesn't match
            expect(DateUtils.isDateStringInMonth('2026-01-15', 2025, 13)).toBe(false);
        });
    });

    describe('abbreviated date with a year', () => {
        // cspell:ignore Juni
        // Midday UTC, so the displayed day is the same in every timezone the test can run in.
        const DATETIME = '2026-06-20 12:00:00';

        it('keeps the English abbreviated date unchanged', () => {
            // Given a date and no locale, which falls back to en-US
            // When it is formatted with the abbreviated date constant
            // Then English keeps the `MMM d, yyyy` shape it had before the constant became a localized token
            expect(DateUtils.formatWithUTCTimeZone(DATETIME, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, undefined)).toBe('Jun 20, 2026');
        });

        it('orders the date the way each language does', () => {
            // Given languages that do not write a short date in the US order
            // When the same date is formatted in each
            // Then the day comes first in German and Spanish and Japanese uses its numeric year-first form. The
            // hand-written pattern kept the US order for every language, which produced forms like `Juni 20, 2026`.
            expect(DateUtils.formatWithUTCTimeZone(DATETIME, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, de)).toBe('20. Juni 2026');
            expect(DateUtils.formatWithUTCTimeZone(DATETIME, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, es)).toBe('20 jun 2026');
            expect(DateUtils.formatWithUTCTimeZone(DATETIME, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, ja)).toBe('2026/06/20');
        });
    });

    describe('formatAverageDuration', () => {
        const numberFormatIn =
            (locale: Parameters<typeof formatNumber>[0]): LocaleContextProps['numberFormat'] =>
            (number, options) =>
                formatNumber(locale, number, options);

        it('writes seconds out as days, rounded to one decimal place', () => {
            // Given an average of two and a half days, and one that falls between tenths of a day
            const twoAndAHalfDays = 2.5 * CONST.DATE.SECONDS_PER_DAY;
            const almostThreeAndAHalfDays = 3.46 * CONST.DATE.SECONDS_PER_DAY;

            // When each is formatted in English
            const formatted = [twoAndAHalfDays, almostThreeAndAHalfDays].map((seconds) => DateUtils.formatAverageDuration(seconds, translateLocal, numberFormatIn(CONST.LOCALES.EN)));

            // Then each reads in days with at most one decimal, because Insights compares how many days a stage takes
            expect(formatted).toEqual(['2.5 days', '3.5 days']);
        });

        it('drops the decimal from a whole number of days', () => {
            // Given an average of exactly two days
            const twoDays = 2 * CONST.DATE.SECONDS_PER_DAY;

            // When it is formatted in English
            const formatted = DateUtils.formatAverageDuration(twoDays, translateLocal, numberFormatIn(CONST.LOCALES.EN));

            // Then no trailing zero is written, so whole days read as the axis ticks do
            expect(formatted).toBe('2 days');
        });

        it('writes a duration under an hour in minutes and one under a day in hours, and keeps the singular for exactly one of each', () => {
            // Given averages of fifty minutes, a minute, two and a half hours, an hour, and exactly a day
            const durations = [50 * 60, 60, 2.5 * 60 * 60, 60 * 60, CONST.DATE.SECONDS_PER_DAY];

            // When each is formatted in English
            const formatted = durations.map((seconds) => DateUtils.formatAverageDuration(seconds, translateLocal, numberFormatIn(CONST.LOCALES.EN)));

            // Then each reads in the largest unit it fills, because tenths of a day would show a short stage as "0 days"
            expect(formatted).toEqual(['50 minutes', '1 minute', '2.5 hours', '1 hour', '1 day']);
        });

        it('moves to the next unit when rounding reaches it', () => {
            // Given an average just under an hour and one just under a day
            const almostAnHour = 59.8 * 60;
            const almostADay = CONST.DATE.SECONDS_PER_DAY - 60;

            // When each is formatted in English
            const formatted = [almostAnHour, almostADay].map((seconds) => DateUtils.formatAverageDuration(seconds, translateLocal, numberFormatIn(CONST.LOCALES.EN)));

            // Then each reads in the next unit, because "60 minutes" and "24 hours" are a whole hour and a whole day
            expect(formatted).toEqual(['1 hour', '1 day']);
        });

        it('writes a negative difference too small to show as zero, without a minus sign', () => {
            // Given a difference of ten seconds in the falling direction, like a compared period that was slightly faster
            const tenSecondsFaster = -10;

            // When it is formatted in full and in compact notation in English
            const formatted = [false, true].map((isCompact) => DateUtils.formatAverageDuration(tenSecondsFaster, translateLocal, numberFormatIn(CONST.LOCALES.EN), isCompact));

            // Then it reads as zero, because rounding to whole minutes gives -0, and "-0 minutes" would suggest a change that is not there
            expect(formatted).toEqual(['0 minutes', '0m']);
        });

        it('abbreviates minutes and hours when compact, like days', () => {
            // Given an average of fifty minutes and one of two and a half hours
            const durations = [50 * 60, 2.5 * 60 * 60];

            // When each is formatted in compact notation in English
            const formatted = durations.map((seconds) => DateUtils.formatAverageDuration(seconds, translateLocal, numberFormatIn(CONST.LOCALES.EN), true));

            // Then each keeps its own unit as a single letter, so axis ticks read in the same unit as the bars
            expect(formatted).toEqual(['50m', '2.5h']);
        });

        it('abbreviates the unit when compact, the way axis ticks show it', () => {
            // Given an average of two and a half days
            const twoAndAHalfDays = 2.5 * CONST.DATE.SECONDS_PER_DAY;

            // When it is formatted in compact notation in English
            const formatted = DateUtils.formatAverageDuration(twoAndAHalfDays, translateLocal, numberFormatIn(CONST.LOCALES.EN), true);

            // Then the unit is a single letter, because axis ticks have little room and the tooltip writes the full unit
            expect(formatted).toBe('2.5d');
        });

        it("formats the number in the viewer's locale", () => {
            // Given an average of two and a half days, viewed in German
            IntlStore.load(CONST.LOCALES.DE);
            const twoAndAHalfDays = 2.5 * CONST.DATE.SECONDS_PER_DAY;

            // When it is formatted with the German number format
            const formatted = DateUtils.formatAverageDuration(twoAndAHalfDays, translateLocal, numberFormatIn(CONST.LOCALES.DE));

            // Then the decimal separator is German, because the number is formatted before it reaches the translation
            expect(formatted).toMatch(/^2,5 /);
        });

        it('uses the Polish form for fractions, which differs from the one for whole numbers', async () => {
            // Given averages of two and a half and of five in each unit, viewed in Polish
            await IntlStore.load(CONST.LOCALES.PL);
            const durations = [2.5 * CONST.DATE.SECONDS_PER_DAY, 5 * CONST.DATE.SECONDS_PER_DAY, 2.5 * 60 * 60, 5 * 60 * 60, 5 * 60];

            // When each is formatted with the Polish number format
            const formatted = durations.map((seconds) => DateUtils.formatAverageDuration(seconds, translateLocal, numberFormatIn(CONST.LOCALES.PL)));

            // Then fractions take the genitive singular ("2,5 dnia") and whole numbers from five take the genitive plural ("5 dni"), as Polish requires
            expect(formatted).toEqual(['2,5 dnia', '5 dni', '2,5 godziny', '5 godzin', '5 minut']);
        });
    });

    describe('formatDurationInHoursOrDays', () => {
        const numberFormatIn =
            (locale: Parameters<typeof formatNumber>[0]): LocaleContextProps['numberFormat'] =>
            (number, options) =>
                formatNumber(locale, number, options);
        const formatInEnglish = (seconds: number, maxSeconds: number, isCompact = false) =>
            DateUtils.formatDurationInHoursOrDays(seconds, maxSeconds, translateLocal, numberFormatIn(CONST.LOCALES.EN), isCompact);

        it('writes times shorter than a tenth of an hour as "<0.1 hours"', () => {
            // Given a stage that took five minutes, which would round to 0.1 hours if rounded first
            const fiveMinutes = 5 * 60;

            // When it is formatted in English, alone and compact
            const formatted = [formatInEnglish(fiveMinutes, fiveMinutes), formatInEnglish(fiveMinutes, fiveMinutes, true)];

            // Then it reads as under a tenth of an hour, so an automated stage never reads as taking no time
            expect(formatted).toEqual(['<0.1 hours', '<0.1h']);
        });

        it('writes zero as "0 hours", so an axis starts at zero', () => {
            // Given a time of exactly zero on a chart whose longest time is two hours
            const twoHours = 2 * CONST.DATE.SECONDS_PER_HOUR;

            // When it is formatted in English, in full and compact
            const formatted = [formatInEnglish(0, twoHours), formatInEnglish(0, twoHours, true)];

            // Then it reads as zero hours rather than as under a tenth of an hour
            expect(formatted).toEqual(['0 hours', '0h']);
        });

        it('writes times under a day in hours, rounded to one decimal place', () => {
            // Given stages that took 2.43 hours and exactly one hour
            const durations = [2.43 * CONST.DATE.SECONDS_PER_HOUR, CONST.DATE.SECONDS_PER_HOUR];

            // When each is formatted in English on its own
            const formatted = durations.map((seconds) => formatInEnglish(seconds, seconds));

            // Then each reads in hours, since days would round them to almost nothing, keeping the singular for one hour
            expect(formatted).toEqual(['2.4 hours', '1 hour']);
        });

        it('writes every time in hours when the longest one is under a day', () => {
            // Given a Fastest ranking of 4 and 48 minutes, which formatAverageDuration would write in minutes
            const durations = [4 * CONST.DATE.SECONDS_PER_MINUTE, 48 * CONST.DATE.SECONDS_PER_MINUTE];
            const longest = Math.max(...durations);

            // When each is formatted against the longest
            const formatted = durations.map((seconds) => formatInEnglish(seconds, longest));

            // Then both read in hours, as the issue asks for rankings under a day
            expect(formatted).toEqual(['<0.1 hours', '0.8 hours']);
        });

        it('writes every time in days when the longest one is a day or more', () => {
            // Given a ranking of 3 hours and 4.2 days
            const durations = [3 * CONST.DATE.SECONDS_PER_HOUR, 4.2 * CONST.DATE.SECONDS_PER_DAY];
            const longest = Math.max(...durations);

            // When each is formatted against the longest
            const formatted = durations.map((seconds) => formatInEnglish(seconds, longest));

            // Then both read in days, so the rows share one unit
            expect(formatted).toEqual(['0.1 days', '4.2 days']);
        });

        it('writes "<0.1 hours" with the locale\'s decimal separator', () => {
            // Given a stage that took five minutes
            const fiveMinutes = 5 * 60;

            // When it is formatted in Polish
            const formatted = DateUtils.formatDurationInHoursOrDays(fiveMinutes, fiveMinutes, translateLocal, numberFormatIn(CONST.LOCALES.PL));

            // Then the threshold uses a decimal comma
            expect(formatted).toContain('<0,1');
        });
    });
});
