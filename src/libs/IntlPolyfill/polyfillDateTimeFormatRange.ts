/**
 * Adds `Intl.DateTimeFormat.prototype.formatRange` to engines that lack it, such as Hermes on iOS.
 *
 * Only this one method is polyfilled. The engine's own `DateTimeFormat` keeps formatting single dates, and formatjs
 * formats the range from the same resolved options. Replacing the whole constructor would also mean shipping time
 * zone data, which formatjs needs for every zone except UTC.
 */
import {DateTimeFormat as FormatjsDateTimeFormat} from '@formatjs/intl-datetimeformat';
import {millisecondsInDay} from 'date-fns/constants';

type FormatjsFormatter = InstanceType<typeof FormatjsDateTimeFormat>;

/** Joins the two dates when formatjs can't format the range, the way `formatRange` separates them in English. */
const RANGE_SEPARATOR = ' – ';

/**
 * formatjs ships no time zone data here, and it reads any zone it has no data for as UTC instead of throwing, so a
 * range in any other zone would show the wrong days.
 */
const UTC_TIME_ZONES = new Set(['UTC', 'Etc/UTC', 'GMT', 'Etc/GMT']);

const LONGEST_MONTH_MS = 31 * millisecondsInDay;

/** The options that make a format show a time or a time zone. */
const TIME_OPTIONS = ['dayPeriod', 'hour', 'minute', 'second', 'fractionalSecondDigits', 'timeStyle', 'timeZoneName'] as const;

/**
 * Loads formatjs data for a language the first time one of its ranges is formatted, rather than at launch. Keyed by
 * the base language, since formatjs data is keyed by the base CLDR tag (pt covers pt-BR, zh covers zh-hans).
 */
const LOCALE_DATA_LOADERS: Record<string, () => void> = {
    de: () => {
        require('@formatjs/intl-datetimeformat/locale-data/de.js');
    },
    el: () => {
        require('@formatjs/intl-datetimeformat/locale-data/el.js');
    },
    en: () => {
        require('@formatjs/intl-datetimeformat/locale-data/en.js');
    },
    es: () => {
        require('@formatjs/intl-datetimeformat/locale-data/es.js');
    },
    fr: () => {
        require('@formatjs/intl-datetimeformat/locale-data/fr.js');
    },
    it: () => {
        require('@formatjs/intl-datetimeformat/locale-data/it.js');
    },
    ja: () => {
        require('@formatjs/intl-datetimeformat/locale-data/ja.js');
    },
    nl: () => {
        require('@formatjs/intl-datetimeformat/locale-data/nl.js');
    },
    pl: () => {
        require('@formatjs/intl-datetimeformat/locale-data/pl.js');
    },
    pt: () => {
        require('@formatjs/intl-datetimeformat/locale-data/pt.js');
    },
    zh: () => {
        require('@formatjs/intl-datetimeformat/locale-data/zh.js');
    },
};

/** One formatjs formatter per engine formatter, since building one costs far more than formatting with it. */
const formatjsFormatters = new WeakMap<Intl.DateTimeFormat, FormatjsFormatter | null>();

/** Returns the formatjs formatter for `dateTimeFormat`, or null when formatjs can't format its ranges correctly. */
function getFormatjsFormatter(dateTimeFormat: Intl.DateTimeFormat): FormatjsFormatter | null {
    const cachedFormatter = formatjsFormatters.get(dateTimeFormat);
    if (cachedFormatter !== undefined) {
        return cachedFormatter;
    }

    // The locale is passed on its own, and formatjs only has data for the Gregorian calendar and Latin digits, so the
    // calendar and numbering system are left to the locale's defaults.
    const {locale, calendar, numberingSystem, ...options} = dateTimeFormat.resolvedOptions();

    // The native build removes the time formats from the formatjs data (config/repack/formatjs-locale-data-loader.mjs), so
    // formatjs would leave the time or time zone out.
    if (TIME_OPTIONS.some((option) => options[option] !== undefined)) {
        formatjsFormatters.set(dateTimeFormat, null);
        return null;
    }

    LOCALE_DATA_LOADERS[locale.split('-').at(0) ?? '']?.();

    // formatjs would fall back to English for a language it has no data for, so the range is joined from the engine's
    // own dates instead.
    if (FormatjsDateTimeFormat.supportedLocalesOf([locale]).length === 0) {
        formatjsFormatters.set(dateTimeFormat, null);
        return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- resolvedOptions() types each field as a plain string, but its values are the ones the engine accepted as these options
    const formatter = UTC_TIME_ZONES.has(options.timeZone) ? new FormatjsDateTimeFormat(locale, options as Intl.DateTimeFormatOptions) : null;
    formatjsFormatters.set(dateTimeFormat, formatter);
    return formatter;
}

export default function polyfillDateTimeFormatRange() {
    if (typeof Intl.DateTimeFormat.prototype.formatRange === 'function') {
        return;
    }

    // formatjs locale data registers itself on the global `Intl.DateTimeFormat`, which stays the engine's own here, so
    // the data is forwarded to the formatjs class.
    Object.defineProperty(Intl.DateTimeFormat, '__addLocaleData', {
        // eslint-disable-next-line no-underscore-dangle -- `__addLocaleData` is the name formatjs's locale data files call
        value: (...data: Parameters<typeof FormatjsDateTimeFormat.__addLocaleData>) => FormatjsDateTimeFormat.__addLocaleData(...data),
        configurable: true,
    });

    Object.defineProperty(Intl.DateTimeFormat.prototype, 'formatRange', {
        value: function formatRange(this: Intl.DateTimeFormat, startDate: Date | number, endDate: Date | number): string {
            const start = this.format(startDate);
            const end = this.format(endDate);

            // Web shows a single date when both ends are the same day, or the same month in a format without days. formatjs
            // has its own pattern for that case, which writes a two-digit year in English as `Dec 28, ’25` instead of
            // `Dec 28, 25`. Dates further apart can read the same and still differ, such as June 20 of two years in a
            // format without a year, so they stay a range.
            if (start === end && Math.abs(Number(endDate) - Number(startDate)) < LONGEST_MONTH_MS) {
                return start;
            }

            return getFormatjsFormatter(this)?.formatRange(startDate, endDate) ?? `${start}${RANGE_SEPARATOR}${end}`;
        },
        writable: true,
        configurable: true,
    });
}
