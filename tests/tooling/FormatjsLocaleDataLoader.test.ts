import {describe, expect, it} from 'bun:test';

import {DateTimeFormat} from '@formatjs/intl-datetimeformat';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import formatjsLocaleDataLoader from '../../config/repack/formatjs-locale-data-loader.mjs';

const LOCALE_DATA_DIR = path.resolve(import.meta.dir, '../../node_modules/@formatjs/intl-datetimeformat/locale-data');
const LANGUAGES = ['de', 'el', 'en', 'es', 'fr', 'it', 'ja', 'nl', 'pl', 'pt', 'zh'];

const DATE_RANGES = [
    ['2026-06-20', '2026-06-27'],
    ['2026-06-28', '2026-07-04'],
    ['2025-12-29', '2026-01-04'],
].map(([start, end]) => [new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`)] as const);

/** Runs the loader the way Rspack does and returns the transformed file. */
function transform(source: string): string {
    return (formatjsLocaleDataLoader as (this: {resourcePath: string}, source: string) => string).call({resourcePath: '/app/locale-data/en.js'}, source);
}

function readLocaleData(language: string): string {
    return fs.readFileSync(path.join(LOCALE_DATA_DIR, `${language}.js`), 'utf8');
}

/** Registers a locale data file with formatjs, replacing any data the language already has. */
function registerLocaleData(source: string) {
    // eslint-disable-next-line @typescript-eslint/naming-convention, no-underscore-dangle -- `__addLocaleData` is the name formatjs's locale data files call
    vm.runInNewContext(source, {Intl: {DateTimeFormat: {__addLocaleData: (...data: Parameters<typeof DateTimeFormat.__addLocaleData>) => DateTimeFormat.__addLocaleData(...data)}}});
}

/** Formats every range with each month and year style the App uses. */
function formatDateRanges(language: string): string[] {
    return (['short', 'long', 'numeric'] as const).flatMap((month) =>
        ([undefined, '2-digit', 'numeric'] as const).flatMap((year) => {
            const formatter = new DateTimeFormat(language, {month, year, day: 'numeric', timeZone: 'UTC'});
            return DATE_RANGES.map(([start, end]) => formatter.formatRange(start, end));
        }),
    );
}

describe('formatjsLocaleDataLoader', () => {
    it.each(LANGUAGES)('keeps date ranges the same in %s with much less data', (language) => {
        // Given the ranges formatjs shows with the full data it publishes
        const source = readLocaleData(language);
        registerLocaleData(source);
        const expected = formatDateRanges(language);

        // When the same language is registered from the trimmed file
        const trimmed = transform(source);
        registerLocaleData(trimmed);

        // Then every date range reads the same, so only data the App never uses was removed
        expect(formatDateRanges(language)).toEqual(expected);
        expect(trimmed.length).toBeLessThan(source.length / 2);
    });

    it('fails the build when the file no longer holds the data as JSON', () => {
        // Given a locale file in a layout a future formatjs version might use
        const source = 'Intl.DateTimeFormat.__addLocaleData({data: {}, locale: "en"});';

        // When the loader runs on it
        // Then it throws with the file name, since passing the file through would ship the full data unnoticed
        expect(() => transform(source)).toThrow('/app/locale-data/en.js');
    });

    it('fails the build when the formats are missing', () => {
        // Given a file whose wrapper is unchanged but whose data has no time formats to remove
        const data = JSON.stringify({data: {formats: {gregory: {yMMMd: 'MMM d, y'}}, intervalFormats: {}}, locale: 'en'});
        const source = `(function (data) {})(JSON.parse(${JSON.stringify(data)}));`;

        // When the loader runs on it
        // Then it throws, because the formats must have moved somewhere the loader doesn't look
        expect(() => transform(source)).toThrow('/app/locale-data/en.js');
    });
});
