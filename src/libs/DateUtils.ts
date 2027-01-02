import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import {timezoneBackwardToNewMap, timezoneNewToBackwardMap} from '@src/TIMEZONES';
import type Locale from '@src/types/onyx/Locale';
import type {SelectedTimezone, Timezone} from '@src/types/onyx/PersonalDetails';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {ValueOf} from 'type-fest';

import {
    addDays,
    addHours,
    addMilliseconds,
    addMinutes,
    differenceInDays,
    eachDayOfInterval,
    eachMonthOfInterval,
    endOfDay,
    endOfMonth,
    endOfWeek,
    format,
    formatDistance,
    getDate,
    getDay,
    intervalToDuration,
    isAfter,
    isBefore,
    isExists,
    isSameDay,
    isSameMonth,
    isSameSecond,
    isSameYear,
    isThisYear,
    isValid,
    isWithinInterval,
    parse,
    parseISO,
    set,
    startOfDay,
    startOfWeek,
    subDays,
    subMilliseconds,
    subMinutes,
} from 'date-fns';
import {formatInTimeZone, fromZonedTime, toDate, toZonedTime, format as tzFormat} from 'date-fns-tz';
import {enUS} from 'date-fns/locale/en-US';
import throttle from 'lodash/throttle';

import {setCurrentDate} from './actions/CurrentDate';
import {translate as translateLocalize} from './Localize';
import Log from './Log';
import memoize from './memoize';

type CustomStatusTypes = ValueOf<typeof CONST.CUSTOM_STATUS_TYPES>;

/** Formats with no locale-sensitive tokens, so their output is identical in every language. */
type MachineDateFormat =
    | typeof CONST.DATE.FNS_FORMAT_STRING
    | typeof CONST.DATE.FNS_DB_FORMAT_STRING
    | typeof CONST.DATE.FNS_DATE_TIME_FORMAT_STRING
    | typeof CONST.DATE.FNS_TIMEZONE_FORMAT_STRING;
type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const TIMEZONE_UPDATE_THROTTLE_MINUTES = 5;
const DATE_ONLY_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isDate(arg: unknown): arg is Date {
    return Object.prototype.toString.call(arg) === '[object Date]';
}

/**
 * Copies a date's wall-clock fields in the device's timezone onto the same fields in UTC.
 *
 * An `Intl.DateTimeFormat` created without a `timeZone` keeps the device's timezone from when it was created, so a
 * cached one would keep showing the old day after the device moves to another timezone. Cached formatters are created
 * with `timeZone: 'UTC'` instead and given the result of this function, which reads the device's timezone on every call.
 */
function toUTCWallClockDate(date: Date): Date {
    const utcDate = new Date(0);
    // `setUTCFullYear` rather than `Date.UTC`, which treats the years 0 to 99 as 1900 to 1999
    utcDate.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    utcDate.setUTCHours(date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
    return utcDate;
}

/**
 * Building an `Intl.DateTimeFormat` costs far more than formatting with one, so every formatter in this file comes from
 * this cache. It compares options by value, so functions that ask for the same options share one formatter.
 */
const memoizedCreateDateTimeFormatter = memoize((localeCode: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(localeCode, options));

/**
 * Returns a cached `Intl.DateTimeFormat` for the language. Formatters that use `timeZone: 'UTC'` need dates passed through
 * `toUTCWallClockDate` to show them in the device's current timezone.
 */
function getDateTimeFormatter(dateFnsLocale: DateFnsLocale | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    // date-fns falls back to en-US when given no locale, so this matches the date-fns formatters elsewhere in this file.
    return memoizedCreateDateTimeFormatter(dateFnsLocale?.code ?? 'en-US', options);
}

/**
 * Get the day of the week that the week starts on
 */
function getWeekStartsOn(): WeekDay {
    return CONST.WEEK_STARTS_ON;
}

/** The last day of the week, indexed by the first day of the week: the day before it, with Sunday (0) wrapping round to Saturday (6) */
const WEEK_ENDS_ON_BY_WEEK_STARTS_ON = [6, 0, 1, 2, 3, 4, 5] as const satisfies readonly WeekDay[];

/**
 * Get the day of the week that the week ends on
 */
function getWeekEndsOn(): WeekDay {
    return WEEK_ENDS_ON_BY_WEEK_STARTS_ON[getWeekStartsOn()];
}

/**
 * Gets the user's stored time zone NVP and returns a localized
 * Date object for the given ISO-formatted datetime string
 */
// eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
function getLocalDateFromDatetime(locale: Locale | undefined, currentSelectedTimezone: string | SelectedTimezone, datetime?: string): Date {
    if (!datetime) {
        let res: Date | undefined;
        try {
            res = toZonedTime(new Date(), currentSelectedTimezone);
        } catch {
            // Another user's timezone can be any text. date-fns-tz returns an invalid date for most names it doesn't
            // know, but throws for some, such as `constructor`, so both get the current date below.
        }
        if (!res || Number.isNaN(res.getTime())) {
            Log.warn('DateUtils.getLocalDateFromDatetime: toZonedTime returned an invalid date or threw. Returning current date.', {
                locale,
                datetime,
                currentSelectedTimezone,
            });
            return new Date();
        }
        return res;
    }
    let parsedDatetime;
    try {
        // in some cases we cannot add 'Z' to the date string
        parsedDatetime = new Date(`${datetime}Z`);
        parsedDatetime.toISOString(); // we need to call toISOString because it throws RangeError in case of an invalid date
    } catch (e) {
        parsedDatetime = new Date(datetime);
    }

    return toZonedTime(parsedDatetime, currentSelectedTimezone);
}

/**
 * Checks if a given date is today in the specified time zone.
 *
 * @param date - The date to compare.
 * @param timeZone - The time zone to consider.
 * @returns True if the date is today; otherwise, false.
 */
function isToday(date: Date, timeZone: string): boolean {
    const currentDate = new Date();
    const currentDateInTimeZone = toZonedTime(currentDate, timeZone);
    return isSameDay(date, currentDateInTimeZone);
}

/**
 * Checks if a given date is tomorrow in the specified time zone.
 *
 * @param date - The date to compare.
 * @param timeZone - The time zone to consider.
 * @returns True if the date is tomorrow; otherwise, false.
 */
function isTomorrow(date: Date, timeZone: string): boolean {
    const currentDate = new Date();
    const tomorrow = addDays(currentDate, 1); // Get the date for tomorrow in the current time zone
    const tomorrowInTimeZone = toZonedTime(tomorrow, timeZone);
    return isSameDay(date, tomorrowInTimeZone);
}

/**
 * Checks if a given date is yesterday in the specified time zone.
 *
 * @param date - The date to compare.
 * @param timeZone - The time zone to consider.
 * @returns True if the date is yesterday; otherwise, false.
 */
function isYesterday(date: Date, timeZone: string): boolean {
    const currentDate = new Date();
    const yesterday = subDays(currentDate, 1); // Get the date for yesterday in the current time zone
    const yesterdayInTimeZone = toZonedTime(yesterday, timeZone);
    return isSameDay(date, yesterdayInTimeZone);
}

/**
 * We have to fall back to older timezone names for native platforms that do not ship with newer timezone names to avoid a crash.
 * Memoize to prevent unnecessary calculation as timezone support will not change on runtime on a platform.
 *
 * @returns the timezone, its older name, or undefined when the platform knows neither
 */
// eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
const fallbackToSupportedTimezone = memoize((timezoneInput: SelectedTimezone): SelectedTimezone | string | undefined => {
    try {
        const date = new Date();
        const testDate = toZonedTime(date, timezoneInput);
        format(testDate, CONST.DATE.FNS_FORMAT_STRING);
        return timezoneInput;
    } catch (error) {
        // Other users' timezones can be any text, such as `constructor`, which would otherwise find a built-in object member
        return Object.hasOwn(timezoneNewToBackwardMap, timezoneInput) ? timezoneNewToBackwardMap[timezoneInput] : undefined;
    }
});

/**
 * Returns a timezone the platform supports, or undefined when none is given or the platform doesn't know it under any name
 */
function getSupportedTimezone(timeZone: SelectedTimezone | undefined): string | undefined {
    return timeZone ? fallbackToSupportedTimezone(timeZone) : undefined;
}

/**
 * Returns the current date in the given timezone, or the device's current date when none is given or the platform doesn't know it.
 * Other users' timezones can be any text, so this never throws.
 */
function getCurrentDateInTimezone(timeZone: SelectedTimezone | undefined): Date {
    const supportedTimezone = getSupportedTimezone(timeZone);
    return supportedTimezone ? toZonedTime(new Date(), supportedTimezone) : new Date();
}

/**
 * Formats an ISO-formatted datetime string to local date and time string
 *
 * e.g.
 *
 * Jan 20 at 5:30 PM          within the past year
 * Jan 20, 2019 at 5:30 PM    anything over 1 year ago
 */
function datetimeToCalendarTime(locale: Locale | undefined, datetime: string, currentSelectedTimezone: SelectedTimezone, includeTimeZone = false, isLowercase = false): string {
    // A timezone the platform doesn't know under any name has no offset to apply, so the time is shown in UTC
    const supportedTimezone = getSupportedTimezone(currentSelectedTimezone) ?? 'UTC';
    const date = getLocalDateFromDatetime(locale, supportedTimezone, datetime);
    const dateFnsLocale = IntlStore.getDateFnsLocale(locale);
    const tz = includeTimeZone ? ' [UTC]Z' : '';
    let todayAt = translateLocalize(locale, 'common.todayAt');
    let tomorrowAt = translateLocalize(locale, 'common.tomorrowAt');
    let yesterdayAt = translateLocalize(locale, 'common.yesterdayAt');
    const at = translateLocalize(locale, 'common.conjunctionAt');
    const weekStartsOn = getWeekStartsOn();

    const startOfCurrentWeek = startOfWeek(new Date(), {weekStartsOn});
    const endOfCurrentWeek = endOfWeek(new Date(), {weekStartsOn});

    if (isLowercase) {
        todayAt = todayAt.toLowerCase();
        tomorrowAt = tomorrowAt.toLowerCase();
        yesterdayAt = yesterdayAt.toLowerCase();
    }

    if (isToday(date, supportedTimezone)) {
        return `${todayAt} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}${tz}`;
    }
    if (isTomorrow(date, supportedTimezone)) {
        return `${tomorrowAt} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}${tz}`;
    }
    if (isYesterday(date, supportedTimezone)) {
        return `${yesterdayAt} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}${tz}`;
    }
    if (date >= startOfCurrentWeek && date <= endOfCurrentWeek) {
        return `${formatToMonthDay(date, dateFnsLocale)} ${at} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}${tz}`;
    }
    return `${format(date, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, {locale: dateFnsLocale})} ${at} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}${tz}`;
}

/**
 * Converts an ISO-formatted datetime string into a localized string representation
 * that's relative to current moment in time.
 *
 * e.g.
 *
 * < 1 minute ago       within the past minute
 * 12 minutes ago       within the past hour
 * 1 hour ago           within the past day
 * 3 days ago           within the past month
 * Jan 20               within the past year
 * Jan 20, 2019         anything over 1 year
 */
function datetimeToRelative(locale: Locale | undefined, datetime: string, currentSelectedTimezone: SelectedTimezone): string {
    const date = getLocalDateFromDatetime(locale, currentSelectedTimezone, datetime);
    const now = getLocalDateFromDatetime(locale, currentSelectedTimezone);
    return formatDistance(date, now, {addSuffix: true, locale: IntlStore.getDateFnsLocale(locale)});
}

/**
 * Gets the zone abbreviation from the date
 *
 * e.g.
 *
 * PST
 * EST
 * GMT +07  -  For GMT timezone
 *
 * @param datetime
 * @param selectedTimezone
 * @param dateFnsLocale - language the zone is named in
 * @returns
 */
function getZoneAbbreviation(datetime: string | Date, selectedTimezone: SelectedTimezone, dateFnsLocale: DateFnsLocale | undefined): string {
    // A timezone the platform doesn't know has no abbreviation, and showing the device's own would mislabel another user's time
    const supportedTimezone = fallbackToSupportedTimezone(selectedTimezone);
    if (!supportedTimezone) {
        return '';
    }
    try {
        // The zone name comes from `Intl`, so passing the language gives its own name for the zone, such as the German
        // abbreviation for Central European Summer Time, instead of always the English one.
        const abbreviation = formatInTimeZone(datetime, supportedTimezone, 'zzz', {locale: dateFnsLocale});
        if (abbreviation === 'GMT') {
            return formatInTimeZone(datetime, supportedTimezone, 'O', {locale: dateFnsLocale});
        }
        return abbreviation;
    } catch {
        // The timezone can come from another user's personal details, which the server stores as any text, and an
        // invalid date or timezone makes formatting throw. There is no abbreviation to show then, and throwing here
        // would crash the page rendering it.
        return '';
    }
}

/**
 * Formats a full date with a weekday, with or without the year, for the two public helpers below.
 */
function formatLongDateWithWeekday(datetime: string | Date, dateFnsLocale: DateFnsLocale | undefined, shouldIncludeYear: boolean): string {
    const date = new Date(datetime);
    if (!isValid(date)) {
        return '';
    }
    return getDateTimeFormatter(dateFnsLocale, {weekday: 'long', year: shouldIncludeYear ? 'numeric' : undefined, month: 'long', day: 'numeric', timeZone: 'UTC'}).format(
        toUTCWallClockDate(date),
    );
}

/**
 * Format date to a long date format with weekday
 *
 * A hand-written date-fns pattern fixes the US component order, so every language rendered its own month name in an
 * English shape. Japanese and Chinese put the weekday last with no comma, Spanish and Portuguese need a `de` between
 * the day and the month, and German needs the period its ordinal day takes. date-fns' own full date (`PPPP`) would get
 * the order right but adds an ordinal day in English, so `Intl` is used to keep the English output unchanged.
 *
 * @returns Sunday, July 9, 2023
 */
function formatToLongDateWithWeekday(datetime: string | Date, dateFnsLocale: DateFnsLocale | undefined): string {
    return formatLongDateWithWeekday(datetime, dateFnsLocale, true);
}

/**
 * Format date to a long date format with weekday but without the year
 *
 * @returns Sunday, July 9
 */
function formatToLongDateWithWeekdayWithoutYear(datetime: string | Date, dateFnsLocale: DateFnsLocale | undefined): string {
    return formatLongDateWithWeekday(datetime, dateFnsLocale, false);
}

/**
 * Get the time-of-day greeting key based on the hour of the given (already timezone-adjusted) date.
 * Ranges: morning 4am to 12pm, afternoon 12pm to 5pm, evening 5pm to 4am.
 */
function getTimeOfDayGreetingKey(date: Date): 'goodMorning' | 'goodAfternoon' | 'goodEvening' {
    const hour = date.getHours();
    if (hour >= 4 && hour < 12) {
        return 'goodMorning';
    }
    if (hour >= 12 && hour < 17) {
        return 'goodAfternoon';
    }
    return 'goodEvening';
}

/**
 * Format date to a weekday format
 *
 * @returns Sunday
 */
function formatToDayOfWeek(datetime: Date, dateFnsLocale: DateFnsLocale | undefined): string {
    return format(datetime, CONST.DATE.WEEKDAY_TIME_FORMAT, {locale: dateFnsLocale});
}

/**
 * Format date to a local time
 *
 * @returns 2:30 PM
 */
function formatToLocalTime(datetime: string | Date, dateFnsLocale: DateFnsLocale | undefined): string {
    return format(new Date(datetime), CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale});
}

const THREE_HOURS = 1000 * 60 * 60 * 3;

/**
 * A throttled version of a function that updates the current date in Onyx store
 */
const updateCurrentDate = throttle(() => {
    const currentDate = format(new Date(), CONST.DATE.FNS_FORMAT_STRING);
    setCurrentDate(currentDate);
}, THREE_HOURS);

/**
 * Initialises the event listeners that trigger the current date update
 */
function startCurrentDateUpdater() {
    const trackedEvents = ['mousemove', 'touchstart', 'keydown', 'scroll'];
    for (const eventName of trackedEvents) {
        document.addEventListener(eventName, updateCurrentDate);
    }
}

function getCurrentTimezone(timezone: Timezone): Required<Timezone> {
    const automatic = timezone.automatic ?? false;
    // The device can report any IANA name, including ones missing from TIMEZONES such as `UTC`, and today those are kept as they are.
    // Typing them truthfully means widening `Timezone.selected`, which every timezone reader shares: `SelectedTimezone` has 65 uses in 19 source files, and 22 files read `timezone.selected`.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const currentTimezone = automatic ? formatToSupportedTimezone({selected: Intl.DateTimeFormat().resolvedOptions().timeZone as SelectedTimezone}).selected : undefined;
    return {selected: currentTimezone ?? timezone.selected ?? (CONST.DEFAULT_TIME_ZONE.selected as SelectedTimezone), automatic};
}

/**
 * Parses a stored `yyyy-MM-dd` date at local midnight, with leading zeros optional as in ValidationUtils.isValidDate.
 * Other values, such as a date with a time, are read as ISO. Returns undefined for an empty value or one neither format can read.
 */
function parseCalendarDate(value?: string): Date | undefined {
    if (!value) {
        return undefined;
    }
    const date = parse(value, CONST.DATE.FNS_FORMAT_STRING, new Date());
    if (isValid(date)) {
        return date;
    }
    const dateTime = parseISO(value);
    return isValid(dateTime) ? dateTime : undefined;
}

const CALENDAR_PICKER_RANGE = {start: startOfDay(CONST.CALENDAR_PICKER.MIN_DATE), end: endOfDay(CONST.CALENDAR_PICKER.MAX_DATE)};

/**
 * Whether a day falls between CONST.CALENDAR_PICKER.MIN_DATE and MAX_DATE, both days included.
 */
function isWithinCalendarPickerRange(date: Date): boolean {
    return isWithinInterval(date, CALENDAR_PICKER_RANGE);
}

/**
 * @returns [January, February, March, April, May, June, July, August, ...]
 */
function getMonthNames(dateFnsLocale: DateFnsLocale | undefined): string[] {
    const fullYear = new Date().getFullYear();
    const monthsArray = eachMonthOfInterval({
        start: new Date(fullYear, 0, 1), // January 1st of the current year
        end: new Date(fullYear, 11, 31), // December 31st of the current year
    });

    return monthsArray.map((monthDate) => format(monthDate, CONST.DATE.MONTH_FORMAT, {locale: dateFnsLocale}));
}

/**
 * @returns [Monday, Tuesday, Wednesday, ...]
 */
function getDaysOfWeek(dateFnsLocale: DateFnsLocale | undefined): string[] {
    const weekStartsOn = getWeekStartsOn();
    const startOfCurrentWeek = startOfWeek(new Date(), {weekStartsOn});
    const endOfCurrentWeek = endOfWeek(new Date(), {weekStartsOn});
    const daysOfWeek = eachDayOfInterval({start: startOfCurrentWeek, end: endOfCurrentWeek});

    return daysOfWeek.map((date) => format(date, 'eeee', {locale: dateFnsLocale}));
}

// Used to throttle updates to the timezone when necessary. Initialize outside the throttle window so it's updated the first time.
let lastUpdatedTimezoneTime = subMinutes(new Date(), TIMEZONE_UPDATE_THROTTLE_MINUTES + 1);

function canUpdateTimezone(): boolean {
    const currentTime = new Date();
    const fiveMinutesAgo = subMinutes(currentTime, TIMEZONE_UPDATE_THROTTLE_MINUTES);
    // Compare the last updated time with five minutes ago
    return isBefore(lastUpdatedTimezoneTime, fiveMinutesAgo);
}

function setTimezoneUpdated() {
    lastUpdatedTimezoneTime = new Date();
}

/**
 * Get the UNIX timestamp in microseconds, with millisecond precision.
 */
function getMicroseconds(): number {
    return Date.now() * CONST.MICROSECONDS_PER_MS;
}

function getDBTimeFromDate(date: Date): string {
    return date.toISOString().replace('T', ' ').replace('Z', '');
}

/**
 * Convert the given timestamp to the "yyyy-MM-dd HH:mm:ss" format, as expected by the database
 *
 * @param [timestamp] the given timestamp (if omitted, defaults to the current time)
 */
function getDBTime(timestamp: string | number = ''): string {
    const datetime = timestamp ? new Date(timestamp) : new Date();
    return getDBTimeFromDate(datetime);
}

function subtractMillisecondsFromDateTime(dateTime: string, milliseconds: number): string {
    const date = fromZonedTime(dateTime, 'UTC');
    const newTimestamp = subMilliseconds(date, milliseconds).valueOf();

    return getDBTime(newTimestamp);
}

function addMillisecondsFromDateTime(dateTime: string, milliseconds: number): string {
    const date = fromZonedTime(dateTime, 'UTC');
    const newTimestamp = addMilliseconds(date, milliseconds).valueOf();

    return getDBTime(newTimestamp);
}

/** Whole seconds left in a `windowMs` window that began at epoch-ms `requestedAt`. Clamped to [0, windowMs/1000]. */
function getRemainingSecondsInWindow(requestedAt: number | undefined, windowMs: number): number {
    if (!requestedAt) {
        return 0;
    }
    const remainingSeconds = Math.ceil((windowMs - (Date.now() - requestedAt)) / CONST.MILLISECONDS_PER_SECOND);

    // A backward clock correction leaves `requestedAt` in the future, which would otherwise report more than the window.
    return Math.min(Math.ceil(windowMs / CONST.MILLISECONDS_PER_SECOND), Math.max(0, remainingSeconds));
}

/**
 * returns {string} example: 2023-05-16 05:34:14
 */
function getThirtyMinutesFromNow(): string {
    const date = addMinutes(new Date(), 30);
    return format(date, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * returns {string} example: 2023-05-16 05:34:14
 */
function getOneHourFromNow(): string {
    const date = addHours(new Date(), 1);
    return format(date, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * returns {string} example: 2023-05-16 05:34:14
 */
function getEndOfToday(): string {
    const date = endOfDay(new Date());
    return format(date, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * returns {string} example: 2023-05-16 05:34:14
 */
function getStartOfToday(): string {
    const date = startOfDay(new Date());
    return format(date, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * returns {string} example: 2023-05-16 05:34:14
 */
function getOneWeekFromNow(): string {
    const date = addDays(new Date(), 7);
    return format(date, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * param {string} dateTimeString
 * returns {string} example: 2023-05-16
 */
function extractDate(dateTimeString: string): string {
    if (!dateTimeString) {
        return '';
    }
    if (dateTimeString === 'never') {
        return '';
    }
    const date = new Date(dateTimeString);
    return format(date, 'yyyy-MM-dd');
}

/**
 * param {string} dateTimeString
 * returns {string} example: 11:10 PM
 */
function extractTime12Hour(dateTimeString: string, isFullFormat = false): string {
    if (!dateTimeString || dateTimeString === 'never') {
        return '';
    }
    const date = new Date(dateTimeString);
    // Pinned to English, not the active language. This value is the TimePicker's wire format: it is parsed back by
    // `get12HourTimeObjectFromDate`, and the period it yields is compared against the English `CONST.TIME_PERIOD` that
    // the AM/PM buttons write and `combineDateAndTime` parses. Both ends of that round trip have to agree on one
    // language, and English is the one the rest of the protocol already uses. Relying on the active locale instead
    // worked only because the parse omitted a locale too, so the pair silently depended on a mutable global.
    return format(date, isFullFormat ? 'hh:mm:ss.SSS a' : 'hh:mm a', {locale: enUS});
}

/**
 * Formats a date's local calendar fields as a short numeric date, e.g. 06/20 or 06/20/2026.
 *
 * The custom status used the machine formats `MM-dd` and `yyyy-MM-dd` for display, which no language writes that way.
 * `Intl` gives each language its own order and separators, such as `20.06.2026` in German.
 */
function formatToNumericDate(date: Date, dateFnsLocale: DateFnsLocale | undefined, shouldIncludeYear: boolean): string {
    return getDateTimeFormatter(dateFnsLocale, {year: shouldIncludeYear ? 'numeric' : undefined, month: '2-digit', day: '2-digit', timeZone: 'UTC'}).format(toUTCWallClockDate(date));
}

/**
 * param {string} dateTimeString
 * returns {string} example: 05/16/2023 11:10 PM
 */
function formatDateTimeTo12Hour(dateTimeString: string, dateFnsLocale: DateFnsLocale | undefined): string {
    if (!dateTimeString) {
        return '';
    }
    const date = new Date(dateTimeString);
    if (!isValid(date)) {
        return '';
    }
    return `${formatToNumericDate(date, dateFnsLocale, true)} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}`;
}

/**
 * param {string} type - one of the values from CONST.CUSTOM_STATUS_TYPES
 * returns {string} example: 2023-05-16 11:10:00 or ''
 */
function getDateFromStatusType(type: CustomStatusTypes): string {
    switch (type) {
        case CONST.CUSTOM_STATUS_TYPES.THIRTY_MINUTES:
            return getThirtyMinutesFromNow();
        case CONST.CUSTOM_STATUS_TYPES.ONE_HOUR:
            return getOneHourFromNow();
        case CONST.CUSTOM_STATUS_TYPES.AFTER_TODAY:
            return getEndOfToday();
        case CONST.CUSTOM_STATUS_TYPES.AFTER_WEEK:
            return getOneWeekFromNow();
        case CONST.CUSTOM_STATUS_TYPES.NEVER:
            return CONST.CUSTOM_STATUS_TYPES.NEVER;
        default:
            return '';
    }
}

/**
 * param {string} data - either a value from CONST.CUSTOM_STATUS_TYPES or a dateTime string in the format YYYY-MM-DD HH:mm
 * returns {string} example: 05/16/2023 11:10 PM or 'Today'
 */
function getLocalizedTimePeriodDescription(translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined, data: string): string {
    switch (data) {
        case getEndOfToday():
            return translate('statusPage.timePeriods.afterToday');
        case CONST.CUSTOM_STATUS_TYPES.NEVER:
        case '':
            return translate('statusPage.timePeriods.never');
        default:
            return formatDateTimeTo12Hour(data, dateFnsLocale);
    }
}

/**
 * receive date like 2020-05-16 05:34:14 and format it to show in string like "Until 05:34 PM"
 * param {string} inputDate - Date string in 'YYYY-MM-DD HH:mm:ss' format representing the source time.
 * param {SelectedTimezone} inputDateTimeZone - Timezone in which the inputDate is provided.
 * param {SelectedTimezone} currentSelectedTimezone - Current user's timezone to display the result in.
 * returns {string} - A localized string such as 'Until 05:34 PM', 'Until tomorrow', or 'Until 07/01 05:34 PM'.
 */
function getStatusUntilDate(
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    inputDate: string,
    inputDateTimeZone: SelectedTimezone,
    currentSelectedTimezone: SelectedTimezone,
): string {
    if (!inputDate) {
        return '';
    }

    // Some native platforms only know older timezone names. Another user's timezone can also be text that is not a
    // timezone this platform knows under any name, and there is no reliable time to show then. An empty timezone is
    // excluded too, because date-fns-tz reads it as the device's timezone when parsing but as UTC when converting.
    const supportedInputTimezone = fallbackToSupportedTimezone(inputDateTimeZone);
    const supportedCurrentTimezone = fallbackToSupportedTimezone(currentSelectedTimezone);
    if (!supportedInputTimezone || !supportedCurrentTimezone) {
        return '';
    }

    const date = fromZonedTime(inputDate, supportedInputTimezone);
    const input = toZonedTime(date, supportedCurrentTimezone);
    const now = toZonedTime(new Date(), supportedCurrentTimezone);

    // The server stores any clear-after text that PHP can parse, such as `tomorrow`, which is not a date here, and
    // formatting an invalid date throws. There is no date to show then, and throwing would crash the chat list.
    if (!isValid(input) || !isValid(now)) {
        return '';
    }

    const endOfToday = endOfDay(now);

    // If the date is adjusted to the following day
    if (isSameSecond(input, endOfToday)) {
        return translate('statusPage.untilTomorrow');
    }

    // If it's a time on the same date
    if (isSameDay(input, now)) {
        return translate('statusPage.untilTime', format(input, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale}));
    }

    // If it's further in the future than tomorrow but within the same year
    if (isAfter(input, now) && isSameYear(input, now)) {
        return translate('statusPage.untilTime', `${formatToNumericDate(input, dateFnsLocale, false)} ${format(input, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}`);
    }

    // If it's in another year
    return translate('statusPage.untilTime', `${formatToNumericDate(input, dateFnsLocale, true)} ${format(input, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}`);
}

/**
 * Update the time for a given date.
 *
 * param {string} updatedTime - Time in "hh:mm A" or "HH:mm:ss" or "yyyy-MM-dd HH:mm:ss" format.
 * param {string} inputDateTime - Date in "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DD" format.
 * returns {string} - Date with updated time in "YYYY-MM-DD HH:mm:ss" format.
 */
const combineDateAndTime = (updatedTime: string, inputDateTime: string): string => {
    if (!updatedTime || !inputDateTime) {
        return '';
    }

    let parsedTime: Date | null = null;
    if (updatedTime.includes('-')) {
        // it's in "yyyy-MM-dd HH:mm:ss" format
        const tempTime = parse(updatedTime, 'yyyy-MM-dd HH:mm:ss', new Date());
        if (isValid(tempTime)) {
            parsedTime = tempTime;
        }
    } else if (updatedTime.includes(':')) {
        // it's in "hh:mm a" format
        // The picker always submits English AM/PM markers, which the app's active date-fns locale may not parse.
        const tempTime = parse(updatedTime, 'hh:mm a', new Date(), {locale: enUS});
        if (isValid(tempTime)) {
            parsedTime = tempTime;
        }
    }

    if (!parsedTime) {
        return '';
    }

    let parsedDateTime: Date | null = null;
    if (inputDateTime.includes(':')) {
        // Check if it includes time
        const tempDateTime = parse(inputDateTime, 'yyyy-MM-dd HH:mm:ss', new Date());
        if (isValid(tempDateTime)) {
            parsedDateTime = tempDateTime;
        }
    } else {
        const tempDateTime = parse(inputDateTime, 'yyyy-MM-dd', new Date());
        if (isValid(tempDateTime)) {
            parsedDateTime = tempDateTime;
        }
    }

    if (!parsedDateTime) {
        return '';
    }

    const updatedDateTime = set(parsedDateTime, {
        hours: parsedTime.getHours(),
        minutes: parsedTime.getMinutes(),
        seconds: parsedTime.getSeconds(),
    });

    return format(updatedDateTime, 'yyyy-MM-dd HH:mm:ss');
};

/**
 * param {String} dateTime in 'HH:mm:ss.SSS a' format
 * returns {Object}
 * example {hour: '11', minute: '10', seconds: '10', milliseconds: '123', period: 'AM'}
 */
function get12HourTimeObjectFromDate(dateTime: string, isFullFormat = false): {hour: string; minute: string; seconds: string; milliseconds: string; period: string} {
    if (!dateTime) {
        return {
            hour: '12',
            minute: '00',
            seconds: '00',
            milliseconds: '000',
            period: 'PM',
        };
    }
    // The counterpart to `extractTime12Hour`'s format: same pattern, same pinned locale. Passing a locale to only one
    // of the two would make this parse return an invalid date, and `getHours()` would then be NaN — so `period` would
    // quietly come back as AM for every time of day.
    const parsedTime = parse(dateTime, isFullFormat ? 'hh:mm:ss.SSS a' : 'hh:mm a', new Date(), {locale: enUS});
    return {
        hour: format(parsedTime, 'hh'),
        minute: format(parsedTime, 'mm'),
        seconds: isFullFormat ? format(parsedTime, 'ss') : '00',
        milliseconds: isFullFormat ? format(parsedTime, 'SSS') : '000',
        period: parsedTime.getHours() >= 12 ? CONST.TIME_PERIOD.PM : CONST.TIME_PERIOD.AM,
    };
}

/**
 * Checks if the time input is at least one minute in the future.
 * param {String} timeString: '04:24 AM'
 * param {String} dateTimeString: '2023-11-14 14:24:00'
 * returns {Boolean}
 */
const isTimeAtLeastOneMinuteInFuture = ({timeString, dateTimeString}: {timeString?: string; dateTimeString: string}): boolean => {
    let dateToCheck = dateTimeString;
    if (timeString) {
        dateToCheck = combineDateAndTime(timeString, dateTimeString);
    }

    // Get current date and time
    const now = new Date();

    // Check if the combinedDate is at least one minute later than the current date and time
    return isAfter(new Date(dateToCheck), addMinutes(now, 1));
};

/**
 * Checks if the time range input is valid.
 * param {String} startTime: '2023-11-14 12:24:00'
 * param {String} endTime: '2023-11-14 14:24:00'
 * returns {Boolean}
 */
const isValidStartEndTimeRange = ({startTime, endTime}: {startTime: string; endTime: string}): boolean => {
    // Check if the combinedDate is at least one minute later than the current date and time
    return isAfter(new Date(endTime), new Date(startTime));
};

/**
 * Checks if the input date is in the future compared to the reference date.
 * param {Date} inputDate - The date to validate.
 * param {Date} referenceDate - The date to compare against.
 * returns {string} - Returns an error key if validation fails, otherwise an empty string.
 */
const getDayValidationErrorKey = (translate: LocalizedTranslate, inputDate: Date): string => {
    if (!inputDate) {
        return '';
    }

    if (isAfter(startOfDay(new Date()), startOfDay(inputDate))) {
        return translate('common.error.invalidDateShouldBeFuture');
    }
    return '';
};

/**
 * Checks if the input time is after the reference date
 * param {Date} inputDate - The date to validate.
 * returns {boolean} - Returns true if the input date is after the reference date, otherwise false.
 */
const isFutureDay = (inputDate: Date): boolean => {
    return isAfter(startOfDay(inputDate), startOfDay(new Date()));
};

/**
 * Whether a transaction's date is further ahead than the backend tolerates.
 *
 * Mirrors the backend rule `DATETIME(COALESCE(modifiedCreated, created)) <= DATETIME('NOW', '+14 hours')`. A
 * transaction date has no offset, and a date without a time counts as midnight, so the backend cannot know the
 * sender's local date and allows up to the furthest timezone (UTC+14) before flagging it.
 */
const isTransactionDateFuture = (transactionDate: string): boolean => {
    if (!transactionDate) {
        return false;
    }

    return isAfter(toDate(transactionDate, {timeZone: 'UTC'}), addHours(new Date(), 14));
};

/**
 * Checks if the input time is at least one minute in the future compared to the reference time.
 * param {Date} inputTime - The time to validate.
 * param {Date} referenceTime - The time to compare against.
 * returns {string} - Returns an error key if validation fails, otherwise an empty string.
 */
const getTimeValidationErrorKey = (translate: LocalizedTranslate, inputTime: Date): string => {
    const timeNowPlusOneMinute = addMinutes(new Date(), 1);
    if (isBefore(inputTime, timeNowPlusOneMinute)) {
        return translate('common.error.invalidTimeShouldBeFuture');
    }
    return '';
};

/**
 *
 * Get a date and format this date using the UTC timezone.
 * param datetime
 * param dateFormat
 * param dateFnsLocale - language used to resolve locale-sensitive tokens such as MMM.
 * returns If the date is valid, returns the formatted date with the UTC timezone, otherwise returns an empty string.
 */
function formatWithUTCTimeZone(datetime: string, dateFormat: string, dateFnsLocale: DateFnsLocale | undefined) {
    const date = toDate(datetime, {timeZone: 'UTC'});

    if (isValid(date)) {
        return tzFormat(toZonedTime(date, 'UTC'), dateFormat, {locale: dateFnsLocale});
    }

    return '';
}

/**
 *
 * Format a date using the UTC timezone, for machine-readable output only (e.g. yyyy-MM-dd sent to the API or used as a
 * key). Anything a user reads must go through `formatWithUTCTimeZone` so it follows their language.
 * @returns If the date is valid, returns the formatted date with the UTC timezone, otherwise returns an empty string.
 */
function formatMachineDateWithUTCTimeZone(datetime: string, dateFormat: MachineDateFormat = CONST.DATE.FNS_FORMAT_STRING) {
    const date = toDate(datetime, {timeZone: 'UTC'});

    if (isValid(date)) {
        return tzFormat(toZonedTime(date, 'UTC'), dateFormat);
    }

    return '';
}

/**
 *
 * @param timezone
 * Convert unsupported old timezone to app supported timezone
 * @returns Timezone
 */
function formatToSupportedTimezone(timezoneInput: Timezone): Timezone {
    if (!timezoneInput?.selected) {
        return timezoneInput;
    }
    return {
        selected: timezoneBackwardToNewMap[timezoneInput.selected] ?? timezoneInput.selected,
        automatic: timezoneInput.automatic,
    };
}

/**
 * Returns the last business day of given date month
 *
 * param {Date} inputDate
 * returns {number}
 */
function getLastBusinessDayOfMonth(inputDate: Date): number {
    let currentDate = endOfMonth(inputDate);
    const dayOfWeek = getDay(currentDate);

    if (dayOfWeek === 0) {
        currentDate = subDays(currentDate, 2);
    } else if (dayOfWeek === 6) {
        currentDate = subDays(currentDate, 1);
    }

    return getDate(currentDate);
}

/**
 * Returns a formatted date range from date 1 to date 2.
 * Dates are formatted as follows:
 * 1. When both dates refer to the same day: Mar 17
 * 2. When both dates refer to the same month: Mar 17 – 20
 * 3. When both dates refer to the same year: Feb 28 to Mar 1
 * 4. When the dates are from different years: Dec 28, 2023 to Jan 5, 2024
 *
 * Hand-written `MMM d` patterns fixed the US order, so German put the month before the day in a range. `Intl`
 * orders each date, and joins a same-month range, the way each language does.
 */
function getFormattedDateRange(translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined, date1: Date, date2: Date): string {
    const formatter = getDateTimeFormatter(dateFnsLocale, {year: isSameYear(date1, date2) ? undefined : 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'});
    if (isSameDay(date1, date2)) {
        // Dates are from the same day
        return formatter.format(toUTCWallClockDate(date1));
    }
    if (isSameMonth(date1, date2)) {
        // Dates in the same month and year, differ by days. Hermes lacks `formatRange`, so native apps get it from
        // polyfillDateTimeFormatRange.
        return formatter.formatRange(toUTCWallClockDate(date1), toUTCWallClockDate(date2));
    }
    // Dates differ by months, or by years
    return `${formatter.format(toUTCWallClockDate(date1))} ${translate('common.to').toLowerCase()} ${formatter.format(toUTCWallClockDate(date2))}`;
}

/**
 * Formats a date as a weekday with an abbreviated month and day, e.g. Sunday, Mar 17, or Sunday, Mar 17, 2023.
 *
 * Travel dates used hand-written `EEEE, MMM d` patterns, which fix the US order, so German put the month before the day
 * and Japanese kept the comma after the weekday. `Intl` orders the date the way each language does.
 */
function formatToWeekdayDate(date: Date, dateFnsLocale: DateFnsLocale | undefined, shouldIncludeYear: boolean): string {
    return getDateTimeFormatter(dateFnsLocale, {weekday: 'long', year: shouldIncludeYear ? 'numeric' : undefined, month: 'short', day: 'numeric', timeZone: 'UTC'}).format(
        toUTCWallClockDate(date),
    );
}

/**
 * Returns a formatted date range from date 1 to date 2 of a reservation.
 * Dates are formatted as follows:
 * 1. When both dates refer to the same day and the current year: Sunday, Mar 17
 * 2. When both dates refer to the same day but not the current year: Wednesday, Mar 17, 2023
 * 3. When both dates refer to the current year: Sunday, Mar 17 to Wednesday, Mar 20
 * 4. When the dates are from different years or from a year which is not current: Wednesday, Mar 17, 2023 to Saturday, Jan 20, 2024
 */
function getFormattedReservationRangeDate(translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined, date1: Date, date2: Date): string {
    if (!isValid(date1) || !isValid(date2)) {
        return '';
    }
    if (isSameDay(date1, date2) && isThisYear(date1)) {
        // Dates are from the same day
        return formatToWeekdayDate(date1, dateFnsLocale, false);
    }
    if (isSameDay(date1, date2)) {
        // Dates are from the same day but not this year
        return formatToWeekdayDate(date1, dateFnsLocale, true);
    }
    if (isSameYear(date1, date2) && isThisYear(date1)) {
        // Dates are in the current year, differ by months
        return `${formatToWeekdayDate(date1, dateFnsLocale, false)} ${translate('common.conjunctionTo')} ${formatToWeekdayDate(date2, dateFnsLocale, false)}`;
    }
    // Dates differ by years, months, days or only by months but the year is not current
    return `${formatToWeekdayDate(date1, dateFnsLocale, true)} ${translate('common.conjunctionTo')} ${formatToWeekdayDate(date2, dateFnsLocale, true)}`;
}

/**
 * Returns a formatted date of departure.
 * Dates are formatted as follows:
 * 1. When the date refers to the current year: Departs on Sunday, Mar 17 at 8:00.
 * 2. When the date refers not to the current year: Departs on Wednesday, Mar 17, 2023 at 8:00.
 */
function getFormattedTransportDate(translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined, date: Date): string {
    if (!isValid(date)) {
        return '';
    }
    if (isThisYear(date)) {
        return `${translate('travel.departs')} ${formatToWeekdayDate(date, dateFnsLocale, false)} ${translate('common.conjunctionAt')} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}`;
    }
    return `${translate('travel.departs')} ${formatToWeekdayDate(date, dateFnsLocale, true)} ${translate('common.conjunctionAt')} ${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}`;
}

/**
 * Returns a formatted flight date and hour.
 * Dates are formatted as follows:
 * 1. When the date refers to the current year: Wednesday, Mar 17 8:00 AM
 * 2. When the date refers not to the current year: Wednesday, Mar 17, 2023 8:00 AM
 */
function getFormattedTransportDateAndHour(date: Date, dateFnsLocale: DateFnsLocale | undefined): {date: string; hour: string} {
    if (!isValid(date)) {
        return {date: '', hour: ''};
    }
    if (isThisYear(date)) {
        return {
            date: formatToWeekdayDate(date, dateFnsLocale, false),
            hour: format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale}),
        };
    }
    return {
        date: formatToWeekdayDate(date, dateFnsLocale, true),
        hour: format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale}),
    };
}

/**
 * Returns a human-readable timezone label for an ISO offset (e.g. `+07:00` -> `GMT+7`, `+00:00` -> `UTC`).
 */
function getCancellationDateTimezoneLabel(venueTimezone: string): string {
    const match = venueTimezone.match(/^([+-])(\d{2}):(\d{2})$/);
    if (!match) {
        return 'UTC';
    }
    const [, sign, hours, minutes] = match;
    const hoursNumber = Number(hours);
    const minutesNumber = Number(minutes);
    if (hoursNumber === 0 && minutesNumber === 0) {
        return 'UTC';
    }
    return `GMT${sign}${hoursNumber}${minutesNumber > 0 ? `:${minutes}` : ''}`;
}

/**
 * Returns a formatted cancellation date, preserving the venue's timezone from the ISO string offset.
 * Dates are formatted as follows:
 * 1. When the date refers to the current year: Wednesday, Mar 17 8:00 AM, GMT+7
 * 2. When the date refers not to the current year: Wednesday, Mar 17, 2023 8:00 AM, GMT+7
 * When the string has no offset, `localTimeLabel` (e.g. "hotel's local time") is appended instead of a timezone label, if passed.
 */
function getFormattedCancellationDate(isoDateString: string, dateFnsLocale: DateFnsLocale | undefined, localTimeLabel?: string): string {
    if (!isoDateString) {
        return '';
    }
    const offsetMatch = isoDateString.match(CONST.REGEX.ISO_8601_UTC_OFFSET_SUFFIX);
    const venueTimezone = offsetMatch ? offsetMatch[1] : 'UTC';
    // A string with no offset and no `Z` is the venue's wall-clock time in an unknown timezone. `new Date` would read it
    // in the device's timezone, so read it as-is and leave out the timezone label instead of guessing one.
    const isWallClockTime = !offsetMatch && !isoDateString.endsWith('Z');
    const date = isWallClockTime ? fromZonedTime(isoDateString, venueTimezone) : new Date(isoDateString);
    // Not every engine accepts a raw offset like `+07:00` as an `Intl` timeZone, so the venue's wall-clock fields are
    // moved into a local Date first and formatted without one.
    const datePart = formatToWeekdayDate(toZonedTime(date, venueTimezone), dateFnsLocale, !isThisYear(date));
    const formattedDate = `${datePart} ${formatInTimeZone(date, venueTimezone, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}`;
    if (isWallClockTime) {
        return localTimeLabel ? `${formattedDate}, ${localTimeLabel}` : formattedDate;
    }
    // `formatInTimeZone`'s `zzz` token relies on `Intl.DateTimeFormat`, which rejects raw offset strings like
    // `+07:00`, so the timezone label is derived from the offset and appended manually.
    return `${formattedDate}, ${getCancellationDateTimezoneLabel(venueTimezone)}`;
}

/**
 * Returns a formatted layover duration in format "2h 30m".
 */
function getFormattedDurationBetweenDates(translateParam: LocaleContextProps['translate'], start: Date, end: Date): string | undefined {
    if (!isValid(start) || !isValid(end)) {
        return;
    }
    const {days, hours, minutes} = intervalToDuration({start, end});

    if (days && days > 0) {
        return;
    }

    return `${hours ? `${hours}${translateParam('common.hourAbbreviation')} ` : ''}${minutes}${translateParam('common.minuteAbbreviation')}`;
}

function getFormattedDuration(translateParam: LocaleContextProps['translate'], durationInSeconds: number): string {
    const hours = Math.floor(durationInSeconds / 3600);
    const minutes = Math.floor((durationInSeconds % 3600) / 60);

    return `${hours ? `${hours}${translateParam('common.hourAbbreviation')} ` : ''}${minutes}${translateParam('common.minuteAbbreviation')}`;
}

const MAX_AVERAGE_DURATION_FRACTION_DIGITS = 1;

/** The smallest difference between two average durations of a day or more that formatAverageDuration writes differently, in seconds */
const AVERAGE_DURATION_PRECISION_IN_SECONDS = CONST.DATE.SECONDS_PER_DAY / 10 ** MAX_AVERAGE_DURATION_FRACTION_DIGITS;

type DurationCountKey = 'common.minuteCount' | 'common.hourCount' | 'common.dayCount';
type DurationAbbreviationKey = 'common.minuteAbbreviation' | 'common.hourAbbreviation' | 'common.dayAbbreviation';

/** Converts a duration to a unit and rounds it to the written precision. A small negative difference rounds to -0, which would print as "-0 minutes", so it becomes 0. */
function roundDuration(durationInSeconds: number, secondsPerUnit: number, fractionDigits = MAX_AVERAGE_DURATION_FRACTION_DIGITS): number {
    return Number((durationInSeconds / secondsPerUnit).toFixed(fractionDigits)) || 0;
}

/** Writes a rounded duration count in its unit, e.g. "2.5 hours" or "2.5h" when compact. */
function formatDurationCount(
    count: number,
    countKey: DurationCountKey,
    abbreviationKey: DurationAbbreviationKey,
    translateParam: LocaleContextProps['translate'],
    numberFormat: LocaleContextProps['numberFormat'],
    shouldUseCompactNotation: boolean,
): string {
    // Formatted here, because locales whose `one` plural category covers 0 and fractions would print a literal "1"
    const formattedCount = numberFormat(count, {maximumFractionDigits: MAX_AVERAGE_DURATION_FRACTION_DIGITS});
    return shouldUseCompactNotation ? `${formattedCount}${translateParam(abbreviationKey)}` : translateParam(countKey, {count, formattedCount});
}

/**
 * Picks the Y-axis tick step for a chart of average durations from the unit its largest value reads in, so ticks land on round minutes,
 * hours or days and short durations are not drawn against an axis stretched to a tenth of a day.
 */
function getAverageDurationTickStep(maxDurationInSeconds: number): number {
    if (maxDurationInSeconds < CONST.DATE.SECONDS_PER_HOUR) {
        return CONST.DATE.SECONDS_PER_MINUTE;
    }
    return getHoursOrDaysTickStep(maxDurationInSeconds);
}

/**
 * Writes an average duration in a single unit in the viewer's locale: minutes under an hour, hours under a day and days otherwise,
 * e.g. "50 minutes", "2.5 hours" or "2.5 days", or "50m", "2.5h" or "2.5d" when compact.
 */
function formatAverageDuration(
    durationInSeconds: number,
    translateParam: LocaleContextProps['translate'],
    numberFormat: LocaleContextProps['numberFormat'],
    shouldUseCompactNotation = false,
): string {
    // The unit is picked after rounding, so 59.8 minutes reads "1 hour" rather than "60 minutes".
    const minutes = roundDuration(durationInSeconds, CONST.DATE.SECONDS_PER_MINUTE, 0);
    const hours = roundDuration(durationInSeconds, CONST.DATE.SECONDS_PER_HOUR);
    if (Math.abs(minutes) < CONST.DATE.SECONDS_PER_HOUR / CONST.DATE.SECONDS_PER_MINUTE) {
        return formatDurationCount(minutes, 'common.minuteCount', 'common.minuteAbbreviation', translateParam, numberFormat, shouldUseCompactNotation);
    }
    if (Math.abs(hours) < CONST.DATE.SECONDS_PER_DAY / CONST.DATE.SECONDS_PER_HOUR) {
        return formatDurationCount(hours, 'common.hourCount', 'common.hourAbbreviation', translateParam, numberFormat, shouldUseCompactNotation);
    }
    const days = roundDuration(durationInSeconds, CONST.DATE.SECONDS_PER_DAY);
    return formatDurationCount(days, 'common.dayCount', 'common.dayAbbreviation', translateParam, numberFormat, shouldUseCompactNotation);
}

/** Below this many hours or days, a duration reads as "<0.1 hours" or "<0.1 days" rather than rounding to zero */
const MIN_WRITTEN_HOURS_OR_DAYS = 0.1;

/** Writes a duration in hours when the longest compared one is under a day ("2.4 hours", "<0.1 hours", "0 hours"), in days otherwise ("4.2 days", "<0.1 days"). */
function formatDurationInHoursOrDays(
    durationInSeconds: number,
    maxDurationInSeconds: number,
    translateParam: LocaleContextProps['translate'],
    numberFormat: LocaleContextProps['numberFormat'],
    shouldUseCompactNotation = false,
): string {
    const formattedMinimum = numberFormat(MIN_WRITTEN_HOURS_OR_DAYS, {maximumFractionDigits: MAX_AVERAGE_DURATION_FRACTION_DIGITS});
    // Unlike formatAverageDuration it never switches to minutes, so the rows of a ranking or table share one unit
    if (maxDurationInSeconds >= CONST.DATE.SECONDS_PER_DAY) {
        const exactDays = durationInSeconds / CONST.DATE.SECONDS_PER_DAY;
        if (exactDays > 0 && exactDays < MIN_WRITTEN_HOURS_OR_DAYS) {
            return shouldUseCompactNotation ? `<${formattedMinimum}${translateParam('common.dayAbbreviation')}` : translateParam('insightsPage.handledBy.lessThanDays', formattedMinimum);
        }
        const days = roundDuration(durationInSeconds, CONST.DATE.SECONDS_PER_DAY);
        return formatDurationCount(days, 'common.dayCount', 'common.dayAbbreviation', translateParam, numberFormat, shouldUseCompactNotation);
    }
    const exactHours = durationInSeconds / CONST.DATE.SECONDS_PER_HOUR;
    if (exactHours > 0 && exactHours < MIN_WRITTEN_HOURS_OR_DAYS) {
        return shouldUseCompactNotation ? `<${formattedMinimum}${translateParam('common.hourAbbreviation')}` : translateParam('insightsPage.handledBy.lessThanHours', formattedMinimum);
    }
    const hours = roundDuration(durationInSeconds, CONST.DATE.SECONDS_PER_HOUR);
    return formatDurationCount(hours, 'common.hourCount', 'common.hourAbbreviation', translateParam, numberFormat, shouldUseCompactNotation);
}

/** Picks the Y-axis tick step for a chart written by formatDurationInHoursOrDays, so every tick lands on a value its labels write differently */
function getHoursOrDaysTickStep(maxDurationInSeconds: number): number {
    if (maxDurationInSeconds < CONST.DATE.SECONDS_PER_DAY) {
        return CONST.DATE.SECONDS_PER_HOUR / 10 ** MAX_AVERAGE_DURATION_FRACTION_DIGITS;
    }
    return AVERAGE_DURATION_PRECISION_IN_SECONDS;
}

const TIME_UNIT_PADDING = 2; // Pad time units to 2 digits (e.g., "09" instead of "9")

/**
 * Formats a countdown timer with hours, minutes, and seconds (e.g., "23h : 59m : 59s").
 */
function formatCountdownTimer(translateParam: LocaleContextProps['translate'], hours: number, minutes: number, seconds: number): string {
    const paddedMinutes = minutes.toString().padStart(TIME_UNIT_PADDING, '0');
    const paddedSeconds = seconds.toString().padStart(TIME_UNIT_PADDING, '0');

    return `${hours}${translateParam('common.hourAbbreviation')} : ${paddedMinutes}${translateParam('common.minuteAbbreviation')} : ${paddedSeconds}${translateParam('common.secondAbbreviation')}`;
}

function doesDateBelongToAPastYear(date: string): boolean {
    const currentYear = new Date().getFullYear();
    // Date-only ISO strings (YYYY-MM-DD) are calendar dates parsed as UTC midnight by `new Date()`,
    // so reading `.getFullYear()` shifts Jan 1 into the previous year in timezones behind UTC.
    const transactionYear = DATE_ONLY_ISO_REGEX.test(date) ? toDate(date, {timeZone: 'UTC'}).getUTCFullYear() : new Date(date).getFullYear();
    return transactionYear !== currentYear;
}

/**
 * Formats a date as an abbreviated month and day, e.g. `Jun 20`.
 *
 * date-fns has no localized token for a month and day without a year, and a hand-written `MMM d` fixes the US order,
 * so German put the month before the day and Japanese lost the suffix it writes after the day (`6月20日`).
 *
 * @param timeZone pass 'UTC' when the date is a calendar value that must not shift with the device's timezone
 */
function formatToMonthDay(date: Date, dateFnsLocale: DateFnsLocale | undefined, timeZone?: string): string {
    if (!isValid(date)) {
        return '';
    }
    if (timeZone) {
        return getDateTimeFormatter(dateFnsLocale, {month: 'short', day: 'numeric', timeZone}).format(date);
    }
    return getDateTimeFormatter(dateFnsLocale, {month: 'short', day: 'numeric', timeZone: 'UTC'}).format(toUTCWallClockDate(date));
}

/**
 * Formats a calendar date (such as a transaction date) as an abbreviated month and day, adding the year only when the
 * date is not in the current year. The date is read as UTC so the displayed day never shifts with the device's timezone.
 *
 * @returns Jun 20, or Jun 20, 2025 for a past year
 */
function formatToMonthDayWithOptionalYearInUTC(datetime: string, dateFnsLocale: DateFnsLocale | undefined): string {
    const date = toDate(datetime, {timeZone: 'UTC'});
    if (!isValid(date)) {
        return '';
    }
    // Read the date's year in UTC, the timezone it is shown in, and compare it with the device's current year. Reading the
    // date in the device's timezone treated a January 1 date as the previous year behind UTC and added a year to it.
    if (date.getUTCFullYear() !== new Date().getFullYear()) {
        return formatWithUTCTimeZone(datetime, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, dateFnsLocale);
    }
    return formatToMonthDay(date, dateFnsLocale, 'UTC');
}

/**
 * Formats an instant already converted to the viewer's timezone (see `getLocalDateFromDatetime`) as an abbreviated month
 * and day, adding the year only when it differs from the viewer's current year.
 *
 * @returns Jun 20, or Jun 20, 2025 for a past year
 */
function formatLocalDateToMonthDayWithOptionalYear(localDate: Date, currentLocalYear: number, dateFnsLocale: DateFnsLocale | undefined): string {
    if (localDate.getFullYear() !== currentLocalYear) {
        return format(localDate, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, {locale: dateFnsLocale});
    }
    return formatToMonthDay(localDate, dateFnsLocale);
}

/**
 * Returns a boolean value indicating whether the card has expired.
 * @param expiryMonth month when card expires (starts from 1 so can be any number between 1 and 12)
 * @param expiryYear year when card expires
 */

function isCardExpired(expiryMonth: number, expiryYear: number): boolean {
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    return expiryYear < currentYear || (expiryYear === currentYear && expiryMonth < currentMonth);
}

/**
 * Returns the difference in the number of days from the provided date to/from now.
 * @param - The date to compare.
 * @returns The difference in days as an integer.
 */
function getDifferenceInDaysFromNow(date: Date) {
    return differenceInDays(new Date(), date);
}

/**
 * Returns a boolean value indicating whether the provided date string can be parsed as a valid date.
 * @param dateString string
 * @returns True if the date string is valid, otherwise false.
 */
function isValidDateString(dateString: string) {
    const date = new Date(dateString);
    return !Number.isNaN(date.getTime());
}

/**
 * Formats the date range that goes into a per-diem expense's merchant, e.g. January 22, 2026 to January 23, 2026.
 *
 * The server builds the saved merchant itself, in English and in this exact form, whatever the user's language. The app
 * shows this one until the server's arrives, so it matches it rather than following the user's language; otherwise the
 * merchant would visibly change once the expense is saved.
 */
function getFormattedDateRangeForPerDiem(date1: Date, date2: Date): string {
    return `${format(date1, 'MMMM dd, yyyy', {locale: enUS})} to ${format(date2, 'MMMM dd, yyyy', {locale: enUS})}`;
}

/**
 * Formats a date as a short numeric date with the year, in the language's own order and separators, e.g. 06/20/2026 in
 * English and 20.06.2026 in German.
 *
 * date-fns' `P` gives the same result in most languages, but writes a two-digit year in Greek and Chinese.
 */
function formatToNumericDateWithYear(date: Date, dateFnsLocale: DateFnsLocale | undefined): string {
    return formatToNumericDate(date, dateFnsLocale, true);
}

/**
 * Returns a formatted date range with the number of days in the range.
 * Format: "Jan 10, 2024 to Jan 15, 2024 (6 days)"
 *
 * The dates used to be shown as the raw `yyyy-MM-dd` values, which no language writes that way. They are formatted in
 * UTC because a `yyyy-MM-dd` string is read as UTC midnight, so the shown day matches the picked day in every timezone.
 */
function getFormattedSplitDateRange(
    translateParam: LocaleContextProps['translate'],
    startDate: string | undefined,
    endDate: string | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
): string {
    if (!startDate || !endDate) {
        return '';
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (!isValid(start) || !isValid(end)) {
        return '';
    }
    const daysCount = differenceInDays(end, start) + 1;
    const formatter = getDateTimeFormatter(dateFnsLocale, {year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'});

    return translateParam('iou.splitDateRange', formatter.format(start), formatter.format(end), daysCount);
}

/**
 * Formats a date's local calendar fields as a long date.
 *
 * A hand-written `MMMM d, yyyy` fixes the US component order, so German showed its month name before the day and
 * Spanish lost the `de` it writes between the parts of a date. `Intl` orders the date the way each language does, and
 * its English output matches the old pattern.
 *
 * @returns June 20, 2026
 */
function formatToLongDate(date: Date, dateFnsLocale: DateFnsLocale | undefined): string {
    if (!isValid(date)) {
        return '';
    }
    return getDateTimeFormatter(dateFnsLocale, {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'}).format(toUTCWallClockDate(date));
}

/**
 * Converts a yyyy-MM-dd date to a long date, e.g. June 20, 2026
 */
const formatToReadableString = (date: string, dateFnsLocale: DateFnsLocale | undefined): string => formatToLongDate(parse(date, CONST.DATE.FNS_FORMAT_STRING, new Date()), dateFnsLocale);

const formatInTimeZoneWithFallback: typeof formatInTimeZone = (date, timeZone, formatStr, options?) => {
    try {
        return formatInTimeZone(date, timeZone, formatStr, options);
        // On macOs and iOS devices some platform use deprecated old timezone values which results in invalid time string error.
        // Try with backward timezone values on error.
    } catch {
        const backwardTimezones: Partial<Record<string, string>> = timezoneNewToBackwardMap;
        // Own keys only: a zone name such as `constructor` would otherwise find a built-in object member
        const backwardTimezone = Object.hasOwn(backwardTimezones, timeZone) ? backwardTimezones[timeZone] : undefined;
        if (backwardTimezone === undefined) {
            // With no older name for the zone, format at UTC, so the time and its zone label (z, zzz) both say UTC
            return formatInTimeZone(date, 'UTC', formatStr, options);
        }
        return formatInTimeZone(date, backwardTimezone, formatStr, options);
    }
};

/**
 * Formats a date as a long date in the given timezone.
 *
 * A hand-written `MMMM d, yyyy` fixes the US component order, so German showed its month name before the day and
 * Spanish lost the `de` it writes between the parts of a date. `Intl` orders the date the way each language does, and
 * its English output matches the old pattern.
 *
 * @returns June 20, 2026, or Saturday, June 20, 2026 with the weekday
 */
function formatToLongDateInTimeZone(date: string | Date, timeZone: SelectedTimezone, dateFnsLocale: DateFnsLocale | undefined, shouldIncludeWeekday = false): string {
    // A date-only string, such as the day picked for a call, is already a calendar day in the user's timezone, so it is
    // shown exactly as stored by reading and formatting it in UTC. Reading it as midnight in the user's timezone would
    // show the day before where that midnight does not exist, such as when daylight saving time starts in Santiago.
    const isDateOnly = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date);
    // Some native platforms only know older timezone names, and `Intl` throws on a name it does not know.
    const supportedTimeZone = isDateOnly ? 'UTC' : fallbackToSupportedTimezone(timeZone);
    const parsedDate = toDate(date, {timeZone: supportedTimeZone});
    if (!isValid(parsedDate)) {
        return '';
    }
    return getDateTimeFormatter(dateFnsLocale, {weekday: shouldIncludeWeekday ? 'long' : undefined, year: 'numeric', month: 'long', day: 'numeric', timeZone: supportedTimeZone}).format(
        parsedDate,
    );
}

/**
 * Formats a UTC datetime or calendar date as a long date without moving the day to the device's timezone, the way
 * `formatToLongDateInTimeZone` does for a given timezone.
 *
 * @returns June 20, 2026
 */
function formatToLongDateInUTC(datetime: string, dateFnsLocale: DateFnsLocale | undefined): string {
    const date = toDate(datetime, {timeZone: 'UTC'});
    if (!isValid(date)) {
        return '';
    }
    return getDateTimeFormatter(dateFnsLocale, {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'}).format(date);
}

/**
 * Converts a UTC datetime string to a date string (yyyy-MM-dd) in the target timezone.
 * @param utcDateTime - Datetime string in UTC format (yyyy-MM-dd HH:mm:ss or yyyy-MM-dd HH:mm:ss.SSS)
 * @param timeZone - Target timezone to display the date in
 * @returns Date string in yyyy-MM-dd format, or empty string if invalid
 */
function formatUTCDateTimeToDateInTimezone(utcDateTime: string, timeZone: SelectedTimezone | undefined, formatStr: string = CONST.DATE.FNS_FORMAT_STRING): string {
    if (!utcDateTime || !timeZone) {
        return '';
    }
    try {
        const date = toDate(utcDateTime, {timeZone: 'UTC'});
        return formatInTimeZoneWithFallback(date, timeZone, formatStr);
    } catch (error) {
        Log.warn('[DateUtils] Failed to format UTC datetime to timezone', {utcDateTime, timeZone, error});
        return '';
    }
}

/**
 * Formats the violation snapshot start date for display: a date-only value as its calendar day, and a UTC datetime in the
 * user's timezone.
 */
function formatViolationSnapshotStartedAtDate(violationSnapshotStartedAt: string, timeZone: SelectedTimezone | undefined, dateFnsLocale: DateFnsLocale | undefined): string {
    if (!violationSnapshotStartedAt || !timeZone) {
        return '';
    }

    try {
        if (!violationSnapshotStartedAt.includes(' ')) {
            // A date-only snapshot is a calendar boundary, not an instant. Shifting it into the user's timezone would
            // read the device's local midnight as an instant and could show the previous day.
            return format(parse(violationSnapshotStartedAt, CONST.DATE.FNS_FORMAT_STRING, new Date()), CONST.DATE.MONTH_DAY_YEAR_ORDINAL_FORMAT, {locale: dateFnsLocale});
        }
        const date = toDate(violationSnapshotStartedAt, {timeZone: 'UTC'});
        return formatInTimeZoneWithFallback(date, timeZone, CONST.DATE.MONTH_DAY_YEAR_ORDINAL_FORMAT, {locale: dateFnsLocale});
    } catch (error) {
        Log.warn('[DateUtils] Failed to format violation snapshot started at date', {violationSnapshotStartedAt, timeZone, error});
        return '';
    }
}

/**
 * Backend expects datetime format without milliseconds in some cases (yyyy-MM-dd HH:mm:ss)
 */
function formatDBTimeWithoutMilliseconds(timestamp: number): string {
    return getDBTime(timestamp).replace(/\.\d{3}$/, '');
}

/**
 * Convert a date to UTC by taking midnight (00:00:00) in the user's local timezone and expressing it as a UTC timestamp
 */

const normalizeDateToStartOfDay = (fromDate: string, timeZone: SelectedTimezone | undefined): string => {
    const localDate = parse(fromDate, CONST.DATE.FNS_FORMAT_STRING, new Date());
    const midnightLocal = startOfDay(localDate);
    return formatDBTimeWithoutMilliseconds(fromZonedTime(midnightLocal, getSupportedTimezone(timeZone) ?? 'UTC').valueOf());
};

/**
 * Convert a date to UTC by taking end of day (23:59:59) in the user's local timezone and expressing it as a UTC timestamp
 */
const normalizeDateToEndOfDay = (thruDate: string, timeZone: SelectedTimezone | undefined): string => {
    const localDate = parse(thruDate, CONST.DATE.FNS_FORMAT_STRING, new Date());
    const endOfDayLocal = endOfDay(localDate);
    return formatDBTimeWithoutMilliseconds(fromZonedTime(endOfDayLocal, getSupportedTimezone(timeZone) ?? 'UTC').valueOf());
};

/**
 * Returns the start and end dates of a month in the format yyyy-MM-dd, or undefined when the year or month doesn't name a real month.
 * @param year - Year (e.g., 2025)
 * @param month - Month (1-12, where 1 is January)
 */
function getMonthDateRange(year: number, month: number): {start: string; end: string} | undefined {
    if (!isExists(year, month - 1, 1)) {
        return undefined;
    }
    return {
        start: format(new Date(year, month - 1, 1), 'yyyy-MM-dd'),
        end: format(new Date(year, month, 0), 'yyyy-MM-dd'),
    };
}

/**
 * Returns the start and end dates of a week in the format yyyy-MM-dd.
 * @param weekStartDate - Week start date string in YYYY-MM-DD format
 */
function getWeekDateRange(weekStartDate: string): {start: string; end: string} {
    // Parse the date string as a local date to avoid timezone issues
    // Using parse with explicit format ensures it's treated as local time, not UTC
    // This prevents dates like '2026-01-25' from being interpreted as UTC midnight
    // which would shift to the previous day in timezones behind UTC (e.g., PST)
    const weekStart = parse(weekStartDate, 'yyyy-MM-dd', new Date());
    const weekEnd = addDays(weekStart, 6);
    return {
        start: format(weekStart, 'yyyy-MM-dd'),
        end: format(weekEnd, 'yyyy-MM-dd'),
    };
}

/**
 * Checks if a date string (yyyy-MM-dd or yyyy-MM-dd HH:mm:ss) falls within a specific month.
 * Uses string comparison to avoid timezone issues.
 *
 * @param dateString - Date string in format yyyy-MM-dd or yyyy-MM-dd HH:mm:ss
 * @param year - Year (e.g., 2025)
 * @param month - Month (1-12, where 1 is January)
 */
function isDateStringInMonth(dateString: string, year: number, month: number): boolean {
    const monthRange = getMonthDateRange(year, month);
    if (!monthRange) {
        return false;
    }
    const datePart = dateString.substring(0, 10);

    // String comparison works because yyyy-MM-dd format is lexicographically sortable
    return datePart >= monthRange.start && datePart <= monthRange.end;
}

/** Returns a yyyy-MM-dd string as a local date. Parsing is slow on low-end phones, so callers that already hold a `Date` can pass it to skip that work. */
function toLocalDate(date: string | Date): Date {
    return typeof date === 'string' ? parse(date, CONST.DATE.FNS_FORMAT_STRING, new Date()) : date;
}

/** Returns a localized compact date label, e.g. "Sep 15, 26", or "Sep 15" when the year is left out. */
function getShortFormattedDayForSearch(day: string | Date, dateFnsLocale: DateFnsLocale | undefined, shouldShowYear = true): string {
    const date = toLocalDate(day);
    // Let the locale place and punctuate the compact year rather than imposing the English apostrophe.
    return getDateTimeFormatter(dateFnsLocale, {year: shouldShowYear ? '2-digit' : undefined, month: 'short', day: 'numeric', timeZone: 'UTC'}).format(toUTCWallClockDate(date));
}

/** Formats a calendar date as a full month and year in the language's order, e.g. September 2025. */
function formatToMonthYear(date: Date, dateFnsLocale: DateFnsLocale | undefined): string {
    return getDateTimeFormatter(dateFnsLocale, {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(toUTCWallClockDate(date));
}

/** Returns a month label, e.g. "September 2025". */
function getFormattedMonthForSearch(year: number, month: number, dateFnsLocale: DateFnsLocale | undefined): string {
    return formatToMonthYear(new Date(year, month - 1, 1), dateFnsLocale);
}

/** Returns a localized compact month label, e.g. "Sep 25". */
function getShortFormattedMonthForSearch(year: number, month: number, dateFnsLocale: DateFnsLocale | undefined, shouldShowYear = true): string {
    const date = new Date(year, month - 1, 1);
    if (!shouldShowYear) {
        return format(date, 'LLL', {locale: dateFnsLocale});
    }
    return getDateTimeFormatter(dateFnsLocale, {month: 'short', year: '2-digit', timeZone: 'UTC'}).format(toUTCWallClockDate(date));
}

/**
 * Formats a Search date range with `Intl`'s range format, so each language orders the dates and joins them its own way,
 * and parts the two dates share (such as the month or year) are written once.
 */
function formatSearchDateRange(start: Date, end: Date, dateFnsLocale: DateFnsLocale | undefined, shouldIncludeYear: boolean, yearFormat: 'numeric' | '2-digit' = 'numeric'): string {
    // Hermes lacks `formatRange`, so native apps get it from polyfillDateTimeFormatRange.
    return getDateTimeFormatter(dateFnsLocale, {year: shouldIncludeYear ? yearFormat : undefined, month: 'short', day: 'numeric', timeZone: 'UTC'}).formatRange(
        toUTCWallClockDate(start),
        toUTCWallClockDate(end),
    );
}

/**
 * Returns a formatted date range, e.g. Sep 1 – 7, 2025.
 */
function getFormattedDateRangeForSearch(
    startDate: string | Date,
    endDate: string | Date,
    dateFnsLocale: DateFnsLocale | undefined,
    shouldShowFullYear = false,
    shouldOmitCurrentYear = false,
): string {
    const start = toLocalDate(startDate);
    const end = toLocalDate(endDate);
    if (!isValid(start) || !isValid(end)) {
        return '';
    }
    // The year is only left out when the caller asks to omit the current one and the whole range falls in it, since the
    // reader then knows which year is meant. A range in any other year, or across two years, would be ambiguous without it.
    const shouldOmitYear = !shouldShowFullYear && shouldOmitCurrentYear && isThisYear(start) && isThisYear(end);
    return formatSearchDateRange(start, end, dateFnsLocale, !shouldOmitYear);
}

/** Returns a localized date range with an optional two-digit year. */
function getShortFormattedDateRangeForSearch(startDate: string | Date, endDate: string | Date, dateFnsLocale: DateFnsLocale | undefined, shouldShowYear = true): string {
    const start = toLocalDate(startDate);
    const end = toLocalDate(endDate);
    if (!isValid(start) || !isValid(end)) {
        return '';
    }
    // Cross-year ranges need both years even when the caller omits years from the other chart labels.
    return formatSearchDateRange(start, end, dateFnsLocale, shouldShowYear || !isSameYear(start, end), '2-digit');
}

/** Returns the start and end dates of a year in the format yyyy-MM-dd, or undefined when the year doesn't name a real year. */
function getYearDateRange(year: number): {start: string; end: string} | undefined {
    if (!isExists(year, 0, 1)) {
        return undefined;
    }
    return {
        start: `${year}-01-01`,
        end: `${year}-12-31`,
    };
}

/** Returns the start and end dates of a quarter in the format yyyy-MM-dd, or undefined when the year or quarter (1-4) doesn't name a real quarter. */
function getQuarterDateRange(year: number, quarter: number): {start: string; end: string} | undefined {
    if (!isExists(year, (quarter - 1) * 3, 1)) {
        return undefined;
    }
    const startMonth = (quarter - 1) * 3 + 1;
    const endMonth = quarter * 3;
    // Use set() to create dates in local timezone explicitly
    // This ensures the dates are created in the current/local timezone, not UTC
    const quarterStart = set(new Date(), {year, month: startMonth - 1, date: 1, hours: 0, minutes: 0, seconds: 0, milliseconds: 0});
    const quarterEnd = set(new Date(), {year, month: endMonth, date: 0, hours: 0, minutes: 0, seconds: 0, milliseconds: 0});
    return {
        start: format(quarterStart, 'yyyy-MM-dd'),
        end: format(quarterEnd, 'yyyy-MM-dd'),
    };
}

function getFormattedQuarterForSearch(year: number, quarter: number, dateFnsLocale: DateFnsLocale | undefined): string {
    const startMonth = (quarter - 1) * 3 + 1;
    const endMonth = quarter * 3;
    // Use set() to create dates in local timezone explicitly
    // This ensures the dates are created in the current/local timezone, not UTC
    const quarterStart = set(new Date(), {year, month: startMonth - 1, date: 1, hours: 0, minutes: 0, seconds: 0, milliseconds: 0});
    const quarterEnd = set(new Date(), {year, month: endMonth, date: 0, hours: 0, minutes: 0, seconds: 0, milliseconds: 0});
    // `QQQ` is the locale's own abbreviated quarter, such as `Q1` in English, `T1` in Spanish, `K1` in Dutch,
    // `I kw.` in Polish and `第一季` in Chinese. `Intl.DateTimeFormat` has no quarter option at all, so date-fns is
    // the only way to localize this. The quarter still comes before the year by hand, because neither library has
    // a canned pattern pairing the two.
    return `${format(quarterStart, 'QQQ yyyy', {locale: dateFnsLocale})} (${formatSearchDateRange(quarterStart, quarterEnd, dateFnsLocale, false)})`;
}

/**
 * Returns a compact quarter label, e.g. "Q3 ’25".
 */
function getShortFormattedQuarterForSearch(year: number, quarter: number, dateFnsLocale: DateFnsLocale | undefined, shouldShowYear = true): string {
    // Same reasoning as `getFormattedQuarterForSearch`. The quarter label has to come from `QQQ` rather than a
    // hand-built `Q${quarter}`, because every locale names quarters differently and `Intl.DateTimeFormat` has no
    // quarter option to fall back on.
    const quarterStart = set(new Date(), {year, month: (quarter - 1) * 3, date: 1, hours: 0, minutes: 0, seconds: 0, milliseconds: 0});
    return format(quarterStart, shouldShowYear ? 'QQQ ’yy' : 'QQQ', {locale: dateFnsLocale});
}

function getNextNthOfMonth(nth: number) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const day = now.getDate();

    // If today is before the nth day, return the nth of this month.
    if (day < nth) {
        return new Date(year, month, nth);
    }

    // Otherwise, return the nth of next month.
    return new Date(year, month + 1, nth);
}

const DateUtils = {
    isDate,
    formatToDayOfWeek,
    formatToLongDateWithWeekday,
    formatToLongDateWithWeekdayWithoutYear,
    getTimeOfDayGreetingKey,
    formatToLocalTime,
    formatToReadableString,
    formatToLongDate,
    getZoneAbbreviation,
    datetimeToRelative,
    datetimeToCalendarTime,
    startCurrentDateUpdater,
    getLocalDateFromDatetime,
    getCurrentDateInTimezone,
    getSupportedTimezone,
    getCurrentTimezone,
    canUpdateTimezone,
    setTimezoneUpdated,
    getMicroseconds,
    getDBTime,
    subtractMillisecondsFromDateTime,
    addMillisecondsFromDateTime,
    getRemainingSecondsInWindow,
    getEndOfToday,
    getStartOfToday,
    getDateFromStatusType,
    getOneHourFromNow,
    extractDate,
    getStatusUntilDate,
    extractTime12Hour,
    formatDateTimeTo12Hour,
    get12HourTimeObjectFromDate,
    getLocalizedTimePeriodDescription,
    combineDateAndTime,
    getDayValidationErrorKey,
    getTimeValidationErrorKey,
    isToday,
    isTomorrow,
    isYesterday,
    parseCalendarDate,
    isWithinCalendarPickerRange,
    getMonthNames,
    getDaysOfWeek,
    formatWithUTCTimeZone,
    formatToLongDateInUTC,
    formatMachineDateWithUTCTimeZone,
    getWeekEndsOn,
    isTimeAtLeastOneMinuteInFuture,
    isValidStartEndTimeRange,
    formatToSupportedTimezone,
    getLastBusinessDayOfMonth,
    getFormattedDateRange,
    getFormattedReservationRangeDate,
    getFormattedTransportDate,
    getFormattedTransportDateAndHour,
    getFormattedCancellationDate,
    doesDateBelongToAPastYear,
    formatToMonthDay,
    formatToMonthDayWithOptionalYearInUTC,
    formatLocalDateToMonthDayWithOptionalYear,
    isCardExpired,
    getDifferenceInDaysFromNow,
    isValidDateString,
    getFormattedDurationBetweenDates,
    getFormattedDuration,
    formatAverageDuration,
    formatDurationInHoursOrDays,
    getHoursOrDaysTickStep,
    getAverageDurationTickStep,
    formatCountdownTimer,
    isFutureDay,
    isTransactionDateFuture,
    getFormattedDateRangeForPerDiem,
    formatToNumericDateWithYear,
    getFormattedSplitDateRange,
    formatInTimeZoneWithFallback,
    formatToLongDateInTimeZone,
    formatUTCDateTimeToDateInTimezone,
    formatViolationSnapshotStartedAtDate,
    normalizeDateToStartOfDay,
    normalizeDateToEndOfDay,
    formatDBTimeWithoutMilliseconds,
    getMonthDateRange,
    getWeekDateRange,
    isDateStringInMonth,
    getShortFormattedDayForSearch,
    formatToMonthYear,
    getFormattedMonthForSearch,
    getShortFormattedMonthForSearch,
    getFormattedDateRangeForSearch,
    getShortFormattedDateRangeForSearch,
    getYearDateRange,
    getQuarterDateRange,
    getFormattedQuarterForSearch,
    getShortFormattedQuarterForSearch,
    getNextNthOfMonth,
};

export default DateUtils;

export {AVERAGE_DURATION_PRECISION_IN_SECONDS};

export type {MachineDateFormat};
