/**
 * Removes the time formats from `@formatjs/intl-datetimeformat` locale data in the native bundle.
 *
 * They bloat the bundle and slow down the first range, and `polyfillDateTimeFormatRange` never uses them.
 * Delete this along with the polyfill once Hermes supports `formatRange`.
 */

const DATA_START = 'JSON.parse(';
const DATA_END = '))';

/** Field letters for day periods, hours, minutes, seconds and time zones in a CLDR skeleton or pattern. */
const TIME_FIELDS = /[abBhHkKmsSAzZOvVXx]/;

/** Text in quotes is literal, such as `'de'` in Spanish, so its letters are not fields. */
const QUOTED_TEXT = /'[^']*'/g;

/** `intervalFormats` also holds settings under these names, which are not skeletons. */
const INTERVAL_SETTINGS = new Set(['intervalFormatFallback', 'intervalFormatRanges']);

function hasTimeField(skeleton) {
    return TIME_FIELDS.test(skeleton.replaceAll(QUOTED_TEXT, ''));
}

function removeTimeFormats(formats) {
    return Object.fromEntries(Object.entries(formats).filter(([skeleton]) => INTERVAL_SETTINGS.has(skeleton) || !hasTimeField(skeleton)));
}

function trimLocaleData(data) {
    const dateFormats = removeTimeFormats(data.formats.gregory);
    if (!dateFormats.yMMMd || Object.keys(dateFormats).length === Object.keys(data.formats.gregory).length) {
        throw new Error('expected both date and time formats');
    }

    // The polyfill never needs the date-with-time templates or non-Gregorian calendars, and formatjs treats both as optional.
    const {intervalFormatTemplates, calendarData, ...dateData} = data;
    return {...dateData, formats: {gregory: dateFormats}, intervalFormats: removeTimeFormats(data.intervalFormats), timeZoneName: {}};
}

export default function formatjsLocaleDataLoader(source) {
    try {
        const start = source.indexOf(DATA_START) + DATA_START.length;
        const end = source.lastIndexOf(DATA_END);
        // The file passes its data to JSON.parse as a string literal, so it is decoded once for the literal and once for the data.
        const localeData = JSON.parse(JSON.parse(source.slice(start, end)));
        const trimmed = JSON.stringify({...localeData, data: trimLocaleData(localeData.data)});
        return `${source.slice(0, start)}${JSON.stringify(trimmed)}${source.slice(end)}`;
    } catch (error) {
        throw new Error(`Can't trim the formatjs locale data in ${this.resourcePath}. Its format may have changed in an upgrade, see config/repack/formatjs-locale-data-loader.mjs.`, {
            cause: error,
        });
    }
}
