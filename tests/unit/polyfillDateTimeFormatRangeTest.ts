import DateUtils from '@libs/DateUtils';
import polyfillDateTimeFormatRange from '@libs/IntlPolyfill/polyfillDateTimeFormatRange';

import {DateTimeFormat as FormatjsDateTimeFormat} from '@formatjs/intl-datetimeformat';
import {de} from 'date-fns/locale/de';
import {enUS} from 'date-fns/locale/en-US';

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
        await import('@formatjs/intl-datetimeformat/locale-data/en');
        await import('@formatjs/intl-datetimeformat/locale-data/de');

        // When a range within one month is formatted
        // Then the shared month and year are written once, as the engine's own `formatRange` does on web, with thin spaces
        // around the dash in English
        expect(new Intl.DateTimeFormat('en-US', MONTH_DAY_IN_UTC).formatRange(JUNE_20, JUNE_27)).toBe('Jun 20 – 27');
        expect(new Intl.DateTimeFormat('de', {...MONTH_DAY_IN_UTC, year: 'numeric'}).formatRange(JUNE_20, JUNE_27)).toBe('20.–27. Juni 2026');
    });

    it('keeps the month in a Chinese range with a year', async () => {
        // Given the formatjs version the polyfill is built on, with the Chinese data registered through the polyfill
        installPolyfillWithoutNativeFormatRange();
        await import('@formatjs/intl-datetimeformat/locale-data/zh');

        // When a Chinese range with a year is formatted
        const range = new FormatjsDateTimeFormat('zh-CN', {...MONTH_DAY_IN_UTC, year: 'numeric'}).formatRange(JUNE_20, JUNE_27);

        // Then the month is kept. formatjs 8 drops it here and shows 2026年620日 – 27日, which is why 6.12.6 is pinned.
        // The engine is skipped because Node formats this Chinese date numerically, unlike Hermes.
        expect(range).toBe('2026年6月20日至27日');
    });

    it('formats compact Search ranges after switching languages without native formatRange', () => {
        // Given Hermes-style range formatting, including a return to a previously cached language
        installPolyfillWithoutNativeFormatRange();
        const options: Intl.DateTimeFormatOptions = {...MONTH_DAY_IN_UTC, year: '2-digit'};

        for (const locale of [de, enUS, de]) {
            // When Search requests a compact year, the polyfill loads the language on first use
            const label = DateUtils.getShortFormattedDateRangeForSearch('2026-06-20', '2026-06-27', locale);

            // Then the label follows that language's formatjs interval rules with a two-digit year
            const expected = new FormatjsDateTimeFormat(locale.code, options).formatRange(JUNE_20, JUNE_27);
            expect(label).toBe(expected);
        }
    });

    it('keeps both compact years across New Year when native formatRange is missing', () => {
        // Given a cross-year range whose caller asks to omit the year
        installPolyfillWithoutNativeFormatRange();

        // When the native fallback builds the Search label
        const label = DateUtils.getShortFormattedDateRangeForSearch('2025-12-29', '2026-01-04', enUS, false);

        // Then both years remain unambiguous even though other chart labels can omit them
        const expected = new FormatjsDateTimeFormat('en-US', {...MONTH_DAY_IN_UTC, year: '2-digit'}).formatRange(new Date('2025-12-29T00:00:00Z'), new Date('2026-01-04T00:00:00Z'));
        expect(label).toBe(expected);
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
        await import('@formatjs/intl-datetimeformat/locale-data/en');

        // When a range starting at midnight UTC is formatted in Los Angeles, where it is still the previous day
        const formatter = new Intl.DateTimeFormat('en-US', {...MONTH_DAY_IN_UTC, timeZone: 'America/Los_Angeles'});

        // Then the engine's own dates are shown on the right days. formatjs reads a zone it has no data for as UTC and
        // would show June 20 to 27.
        expect(formatter.formatRange(JUNE_20, JUNE_27)).toBe('Jun 19 – Jun 26');
    });
});
