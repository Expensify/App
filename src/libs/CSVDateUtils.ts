import CONST from '@src/CONST';

import {addDays, format, getYear, isValid, parse} from 'date-fns';
import {enUS} from 'date-fns/locale/en-US';

// Common date formats to try when parsing CSV dates
// Order matters - more specific/common formats first
const CSV_DATE_FORMATS = [
    'yyyy-MM-dd', // ISO format: 2025-11-02
    'MM/dd/yyyy', // US format: 11/02/2025
    'dd/MM/yyyy', // European format: 02/11/2025
    'M/d/yyyy', // US short: 1/2/2025
    'd/M/yyyy', // European short: 2/1/2025
    'MM-dd-yyyy', // US with dashes: 11-02-2025
    'dd-MM-yyyy', // European with dashes: 02-11-2025
    'yyyy/MM/dd', // Alternative ISO: 2025/11/02
    'MMM d, yyyy', // Month name: Nov 2, 2025
    'MMMM d, yyyy', // Full month: November 2, 2025
    'd MMM yyyy', // European with month name: 2 Nov 2025
    'dd MMM yyyy', // European with month name: 02 Nov 2025
    'yyyyMMdd', // Compact: 20251102
    // Two-digit years are mapped to the century closest to today. The `yyyy` formats above also match them as years 1-99,
    // so these are only reached because those results are rejected by the minimum year check.
    'MM/dd/yy', // US short year: 11/02/25 or 1/2/25
    'dd/MM/yy', // European short year: 02/11/25 or 2/1/25
    'MM-dd-yy', // US short year with dashes: 11-02-25
    'dd-MM-yy', // European short year with dashes: 02-11-25
    'MMM d, yy', // Month name short year: Nov 2, 25
    'd MMM yy', // European with month name short year: 2 Nov 25
];

// Earlier years are never real transaction dates. They come from short years like `26` being read as AD 26, which the backend drops as malformed.
const MIN_CSV_DATE_YEAR = 1900;

/**
 * Formats a parsed date as yyyy-MM-dd, or returns null when it is invalid or has an implausible year
 */
function formatParsedDate(date: Date): string | null {
    if (!isValid(date) || getYear(date) < MIN_CSV_DATE_YEAR) {
        return null;
    }
    return format(date, CONST.DATE.FNS_FORMAT_STRING);
}

/**
 * Tries each of the known CSV date formats in order and returns the first plausible match
 */
function parseWithKnownFormats(input: string): string | null {
    for (const dateFormat of CSV_DATE_FORMATS) {
        const formattedDate = formatParsedDate(parse(input, dateFormat, new Date()));
        if (formattedDate) {
            return formattedDate;
        }
    }
    return null;
}

/**
 * Parses a CSV date, or preserves unrecognized input when only validating calendar fields for the backend
 */
function parseCSVDateValue(input: string, shouldOnlyValidateCalendar = false): string | null {
    if (!input || typeof input !== 'string') {
        return null;
    }

    const trimmedInput = input.trim();

    // Try parsing with common date formats using date-fns first. These are parsed in the local time zone, while `new Date()`
    // reads a bare yyyy-MM-dd string as UTC midnight, which formats back to the previous day for anyone west of UTC.
    const formattedDate = parseWithKnownFormats(trimmedInput);
    if (formattedDate) {
        return formattedDate;
    }

    // Native Date rolls impossible days over. Separate an adjacent time without truncating a zero-padded day.
    const numericDate = trimmedInput.match(/^\d{4}[./-]\d{1,2}[./-]\d{1,2}(?=\d{1,2}:)/)?.[0] ?? trimmedInput.match(/^\d{1,4}\s*[./-]\s*\d{1,4}\s*[./-]\s*\d{1,4}(?=\D|$)/)?.[0];
    const nativeYear = numericDate ? String(new Date(numericDate).getFullYear()) : '';
    const normalizedDate = numericDate?.replaceAll(/\s*[./-]\s*/g, '/').replaceAll(/\b0+(?=\d)/g, '') ?? '';
    const yearFirstDate = normalizedDate.replace(/^\d{1,4}(?=[/-])/, nativeYear);
    const yearLastDate = normalizedDate.replace(/\d{1,4}$/, nativeYear);
    if (numericDate && !parseWithKnownFormats(normalizedDate) && !parseWithKnownFormats(yearFirstDate) && !parseWithKnownFormats(yearLastDate)) {
        return null;
    }

    // Native month-name formats extend beyond CSV_DATE_FORMATS. Check rollover on the date alone so time zones cannot change its month.
    const dateWithoutWeekday = trimmedInput
        .replace(/^(?:monday|mon|mo|tuesday|tues|tue|tu|wednesday|wed|we|thursday|thurs|thur|thu|th|friday|fri|fr|saturday|sat|sa|sunday|sun|su)(?=[.,\s])\.?,?\s*/i, '')
        .replaceAll(/(\d{1,2})(?:st|nd|rd|th)\b/gi, '$1');
    const monthNameDate =
        dateWithoutWeekday.match(/^(?:\d{1,4}[\s,./-]*)?[a-z]+\.?[\s,./-]*\d{1,4}(?:[\s,./-]+\d{1,4})?(?![\d:])/i)?.[0] ??
        dateWithoutWeekday.match(/^\d{1,4}[\s,./-]+\d{1,4}[\s,./-]+[a-z]+(?=\W|$)/i)?.[0];
    const monthNameNumbers = monthNameDate?.match(/\d+/g) ?? [];
    // Preserve native month/year dates such as "March 2032", where the lone number cannot be a day.
    // Trailing clocks and timezone offsets do not add a calendar day.
    const isMonthAndYear = monthNameNumbers.length === 1 && Number(monthNameNumbers[0]) > 31;
    const monthName = (monthNameDate?.match(/[a-z]+/i)?.[0] ?? '').replace(/^sept$/i, 'Sep');
    // Unrecognized month names remain the backend's responsibility for company-card imports.
    const isEnglishMonth = (['wide', 'abbreviated'] as const).some((width) => enUS.match.month(monthName, {width})?.rest === '');
    if (monthNameDate && isEnglishMonth && !isMonthAndYear) {
        const [firstNumber = '', lastNumber] = monthNameNumbers;
        const nativeDate = new Date(trimmedInput);
        // Keep the legacy date-prefix fallback when the full timestamp is unreadable.
        const fullInputYear = getYear(isValid(nativeDate) ? nativeDate : new Date(monthNameDate));
        // Hermes can accept a full RFC date but reject its date-only prefix. Validate calendar fields with date-fns instead.
        // ctime puts its year after the clock; short years must retain the full input's native century.
        const yearFirst = lastNumber !== undefined && (Number(firstNumber) >= 100 || (Number(lastNumber) <= 31 && Number(firstNumber) === fullInputYear % 100));
        const day = yearFirst ? lastNumber : firstNumber;
        const explicitYear = yearFirst ? firstNumber : lastNumber;
        const year = explicitYear && Number(explicitYear) >= 100 ? Number(explicitYear) : fullInputYear;
        const hasNativeYear = Number.isFinite(year);
        const parsedDate = parse(`${monthName.slice(0, 3)} ${day}, ${hasNativeYear ? year : explicitYear}`, hasNativeYear ? 'MMM d, yyyy' : 'MMM d, yy', new Date(), {locale: enUS});
        if (!isValid(parsedDate)) {
            return null;
        }
        // Date-only month names must also work on Hermes, while timestamps retain native time zone handling below.
        if (monthNameDate.trim() === dateWithoutWeekday.trim()) {
            return formatParsedDate(parsedDate);
        }
    }

    // Company-card imports already let the backend validate unrecognized formats. Only block known impossible calendar fields.
    if (shouldOnlyValidateCalendar) {
        return trimmedInput;
    }

    // Convert 5-digit Excel serials before new Date() treats them as years. We subtract 2 because Excel counts from 1900-01-01 and treats 1900 as a leap year.
    if (/^\d{5}$/.test(trimmedInput)) {
        const inputInt = parseInt(trimmedInput, 10);
        if (inputInt > 0) {
            const excelEpoch = new Date(1900, 0, 1); // January 1, 1900
            const formattedSerialDate = formatParsedDate(addDays(excelEpoch, inputInt - 2));
            if (formattedSerialDate) {
                return formattedSerialDate;
            }
        }
    }

    // Fall back to native Date parsing (handles ISO date-times and other formats not listed above)
    const formattedNativeDate = formatParsedDate(new Date(trimmedInput));
    if (formattedNativeDate) {
        return formattedNativeDate;
    }

    // If the date didn't parse, try taking just the first 10 characters
    if (trimmedInput.length > 10) {
        const shortInput = trimmedInput.substring(0, 10);

        // Formats run before native parsing here for the same time zone reason as above
        return parseWithKnownFormats(shortInput) ?? formatParsedDate(new Date(shortInput));
    }

    return null;
}

/** Checks recognized calendar fields without rejecting formats left to backend validation. */
function hasInvalidCSVCalendarDate(input: string, shouldAllowZeroDate = false): boolean {
    // Keep all-zero optional original dates on the backend-validation path, including zero times and UTC offsets.
    if (shouldAllowZeroDate && /^(?:0+[./-]){2}0+(?:(?:T|\s+)0+(?::0+){1,2}(?:\.0+)?)?(?:Z|[+-]00:?00)?$/i.test(input.trim())) {
        return false;
    }
    return parseCSVDateValue(input, true) === null;
}

/** Keep date results local to one pass so imported values are released after processing. */
function memoizeCSVDate<Result extends boolean | string | null>(evaluate: (date: string) => Result) {
    const results = new Map<string, Result>();
    return (date: string): Result => {
        const cached = results.get(date);
        if (cached !== undefined) {
            return cached;
        }

        const result = evaluate(date);
        results.set(date, result);
        return result;
    };
}

/** Each column has its own zero-date rule. */
function createInvalidCSVCalendarDateChecker(shouldAllowZeroDate: boolean) {
    const isInvalidDate = memoizeCSVDate((date) => hasInvalidCSVCalendarDate(date, shouldAllowZeroDate));
    return (value?: string) => {
        const date = value?.trim();
        return !!date && isInvalidDate(date);
    };
}

/** Parses a CSV date while preserving the existing single-argument callback contract. */
function parseCSVDate(input: string): string | null {
    return parseCSVDateValue(input);
}

export {createInvalidCSVCalendarDateChecker, hasInvalidCSVCalendarDate, memoizeCSVDate};
export default parseCSVDate;
