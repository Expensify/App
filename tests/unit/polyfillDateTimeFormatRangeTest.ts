import DateUtils from '@libs/DateUtils';
import polyfillDateTimeFormatRange from '@libs/IntlPolyfill/polyfillDateTimeFormatRange';

import {DateTimeFormat as FormatjsDateTimeFormat} from '@formatjs/intl-datetimeformat';
import {de} from 'date-fns/locale/de';
import {enUS} from 'date-fns/locale/en-US';
import {zhCN} from 'date-fns/locale/zh-CN';

// cspell:ignore Juni juin
const NATIVE_FORMAT_RANGE = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, 'formatRange');

const JUNE_20 = new Date(Date.UTC(2026, 5, 20));
const JUNE_27 = new Date(Date.UTC(2026, 5, 27));
const MONTH_DAY_IN_UTC: Intl.DateTimeFormatOptions = {month: 'short', day: 'numeric', timeZone: 'UTC'};

/** Removes Node's `formatRange`, which Hermes on iOS lacks, and installs the polyfill in its place. */
function installPolyfillWithoutNativeFormatRange() {
    Reflect.deleteProperty(Intl.DateTimeFormat.prototype, 'formatRange');
    polyfillDateTimeFormatRange();
}

describe('polyfillDateTimeFormatRange', () => {
    afterEach(() => {
        // Each case starts from Node's own `formatRange` and without the polyfill's `__addLocaleData` forwarder
        if (NATIVE_FORMAT_RANGE) {
            Object.defineProperty(Intl.DateTimeFormat.prototype, 'formatRange', NATIVE_FORMAT_RANGE);
        }
        Reflect.deleteProperty(Intl.DateTimeFormat, '__addLocaleData');
    });

    it('leaves the engine formatRange in place when it exists', () => {
        // Given an engine that already has `formatRange`, as every browser and Node do
        // When the polyfill runs
        polyfillDateTimeFormatRange();

        // Then the engine's own method is kept and formatjs locale data has nowhere to register
        expect(Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, 'formatRange')).toEqual(NATIVE_FORMAT_RANGE);
        expect('__addLocaleData' in Intl.DateTimeFormat).toBe(false);
    });

    it('collapses a range the way formatRange does once the language data has loaded', async () => {
        // Given an engine without `formatRange`, with the English and German data loaded
        installPolyfillWithoutNativeFormatRange();
        await import('@formatjs/intl-datetimeformat/locale-data/en.js');
        await import('@formatjs/intl-datetimeformat/locale-data/de.js');

        // When a range within one month is formatted
        // Then the shared month and year are written once, as the engine's own `formatRange` does on web, with thin spaces
        // around the dash in English
        expect(new Intl.DateTimeFormat('en-US', MONTH_DAY_IN_UTC).formatRange(JUNE_20, JUNE_27)).toBe('Jun 20 – 27');
        expect(new Intl.DateTimeFormat('de', {...MONTH_DAY_IN_UTC, year: 'numeric'}).formatRange(JUNE_20, JUNE_27)).toBe('20.–27. Juni 2026');
    });

    it('formats a Chinese range numerically, as browsers with CLDR 48 do', async () => {
        // Given the range a CLDR 48 engine shows on web, and the Chinese data registered through the polyfill
        const options: Intl.DateTimeFormatOptions = {...MONTH_DAY_IN_UTC, year: 'numeric'};
        const nativeRange = new Intl.DateTimeFormat('zh-CN', options).formatRange(JUNE_20, JUNE_27);
        installPolyfillWithoutNativeFormatRange();
        await import('@formatjs/intl-datetimeformat/locale-data/zh.js');

        // When formatjs formats the same range. It is called directly because Node resolves this Chinese month to a
        // number, while Hermes keeps `short`.
        const range = new FormatjsDateTimeFormat('zh-CN', options).formatRange(JUNE_20, JUNE_27);

        // Then native apps show the same numeric range as web, with the month in both dates
        expect(range).toBe('2026/6/20 – 2026/6/27');
        expect(range).toBe(nativeRange);
    });

    it('formats compact Search ranges after switching languages without native formatRange', () => {
        // Given the compact ranges the engine shows on web, and Hermes-style range formatting, including a return to a
        // previously cached language
        const options: Intl.DateTimeFormatOptions = {...MONTH_DAY_IN_UTC, year: '2-digit'};
        const cases = [de, enUS, zhCN, de].map((locale) => ({locale, nativeRange: new Intl.DateTimeFormat(locale.code, options).formatRange(JUNE_20, JUNE_27)}));
        installPolyfillWithoutNativeFormatRange();

        for (const {locale, nativeRange} of cases) {
            // When Search requests a compact year, the polyfill loads the language on first use
            const label = DateUtils.getShortFormattedDateRangeForSearch('2026-06-20', '2026-06-27', locale);

            // Then the label matches web, including the two-digit year, which formatjs before 9.0.1 writes in full
            expect(label).toBe(nativeRange);
        }
    });

    it('keeps both compact years across New Year when native formatRange is missing', () => {
        // Given a cross-year range whose caller asks to omit the year
        const nativeRange = new Intl.DateTimeFormat('en-US', {...MONTH_DAY_IN_UTC, year: '2-digit'}).formatRange(new Date('2025-12-29T00:00:00Z'), new Date('2026-01-04T00:00:00Z'));
        installPolyfillWithoutNativeFormatRange();

        // When the native fallback builds the Search label
        const label = DateUtils.getShortFormattedDateRangeForSearch('2025-12-29', '2026-01-04', enUS, false);

        // Then both years remain unambiguous even though other chart labels can omit them
        expect(label).toBe(nativeRange);
    });

    it('shows a one-day range as a single date, as web does', () => {
        // Given the label web shows for a week that the date filter trimmed to one day. English with a two-digit year is
        // the case where formatjs has its own pattern and would write the year as ’25.
        const day = new Date(Date.UTC(2025, 11, 28));
        const nativeRange = new Intl.DateTimeFormat('en-US', {...MONTH_DAY_IN_UTC, year: '2-digit'}).formatRange(day, day);
        installPolyfillWithoutNativeFormatRange();

        // When Search builds the compact label for that day
        const label = DateUtils.getShortFormattedDateRangeForSearch('2025-12-28', '2025-12-28', enUS);

        // Then the label is the engine's own date, so native apps and web show the same text
        expect(label).toBe('Dec 28, 25');
        expect(label).toBe(nativeRange);
    });

    it('keeps both dates when a format without a year writes the same day of two years', () => {
        // Given June 20 of two years, which read the same in a format without a year
        installPolyfillWithoutNativeFormatRange();
        const formatter = new Intl.DateTimeFormat('en-US', MONTH_DAY_IN_UTC);
        const nextJune20 = new Date(Date.UTC(2027, 5, 20));
        expect(formatter.format(nextJune20)).toBe(formatter.format(JUNE_20));

        // When the year between them is formatted
        const range = formatter.formatRange(JUNE_20, nextJune20);

        // Then it still reads as a range, because a single date would hide that the two days are a year apart
        expect(range).toMatch(/^Jun 20\s–\sJun 20$/);
    });

    it('shows a range within one month as that month when the format has no day, as web does', () => {
        // Given the label web shows for days of the same month. Portuguese is a language where formatjs would add the days.
        const options: Intl.DateTimeFormatOptions = {month: 'short', year: 'numeric', timeZone: 'UTC'};
        const nativeRange = new Intl.DateTimeFormat('pt-BR', options).formatRange(JUNE_20, JUNE_27);
        installPolyfillWithoutNativeFormatRange();

        // When the range is formatted
        const range = new Intl.DateTimeFormat('pt-BR', options).formatRange(JUNE_20, JUNE_27);

        // Then only the month is shown, since the two dates are different days but the format doesn't ask for days
        expect(range).toBe(nativeRange);
    });

    it.each<[string, Intl.DateTimeFormatOptions]>([
        ['hour and minute', {...MONTH_DAY_IN_UTC, hour: 'numeric', minute: '2-digit'}],
        ['timeStyle', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'}],
        ['timeZoneName', {...MONTH_DAY_IN_UTC, timeZoneName: 'short'}],
    ])('joins the two dates when the format has a time or time zone set through %s', (_, options) => {
        // Given an engine without `formatRange` and a format that shows a time or a time zone
        installPolyfillWithoutNativeFormatRange();
        const formatter = new Intl.DateTimeFormat('en-US', options);
        const start = new Date(Date.UTC(2026, 5, 20, 9, 0));
        const end = new Date(Date.UTC(2026, 5, 21, 17, 30));

        // When a range is formatted
        const range = formatter.formatRange(start, end);

        // Then the engine formats both ends, so nothing depends on formatjs having time formats or zone names in its data
        expect(range).toBe(`${formatter.format(start)} – ${formatter.format(end)}`);
    });

    it('loads the language data the first time a range is formatted', () => {
        // Given an engine without `formatRange` and a language whose formatjs data hasn't been loaded, as at launch
        installPolyfillWithoutNativeFormatRange();
        const formatter = new Intl.DateTimeFormat('fr', MONTH_DAY_IN_UTC);

        // When the first French range is formatted
        // Then its data loads right then and the range is collapsed, with no joined dates shown first
        expect(formatter.formatRange(JUNE_20, JUNE_27)).toBe('20–27 juin');
    });

    it('joins the two dates for a language formatjs has no data for', () => {
        // Given an engine without `formatRange` and a language the app ships no formatjs data for
        installPolyfillWithoutNativeFormatRange();
        const formatter = new Intl.DateTimeFormat('sv', MONTH_DAY_IN_UTC);

        // When a range is formatted
        // Then the engine's own two dates are joined, rather than formatjs falling back to English
        expect(formatter.formatRange(JUNE_20, JUNE_27)).toBe(`${formatter.format(JUNE_20)} – ${formatter.format(JUNE_27)}`);
    });

    it('joins the two dates in a time zone other than UTC', async () => {
        // Given an engine without `formatRange`, with English data loaded but no time zone data
        installPolyfillWithoutNativeFormatRange();
        await import('@formatjs/intl-datetimeformat/locale-data/en.js');

        // When a range starting at midnight UTC is formatted in Los Angeles, where it is still the previous day
        const formatter = new Intl.DateTimeFormat('en-US', {...MONTH_DAY_IN_UTC, timeZone: 'America/Los_Angeles'});

        // Then the engine's own dates are shown on the right days. formatjs reads a zone it has no data for as UTC and
        // would show June 20 to 27.
        expect(formatter.formatRange(JUNE_20, JUNE_27)).toBe('Jun 19 – Jun 26');
    });
});
