import {renderHook} from '@testing-library/react-native';

import {getLocalizedVictoryChartLabelText, parseDateAsUTC} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/localizeVictoryChartLabelText';

import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import {timezoneNewToBackwardMap} from '@src/TIMEZONES';
import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';

import type * as DateFnsTimezone from 'date-fns-tz';

import {setDefaultOptions} from 'date-fns';
import {formatInTimeZone} from 'date-fns-tz';
import {de} from 'date-fns/locale/de';
import {enUS} from 'date-fns/locale/en-US';
import {ja} from 'date-fns/locale/ja';

import {translateLocal} from '../../../utils/TestHelper';
import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

jest.mock('date-fns-tz', () => {
    const actual = jest.requireActual<typeof DateFnsTimezone>('date-fns-tz');
    return {...actual, formatInTimeZone: jest.fn(actual.formatInTimeZone)};
});

function localizeLabel(text: string, timezone?: SelectedTimezone) {
    return getLocalizedVictoryChartLabelText(text, timezone, IntlStore.getDateFnsLocale(IntlStore.getCurrentLocale()), translateLocal);
}

describe('localizeVictoryChartLabelText', () => {
    beforeEach(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
        jest.mocked(formatInTimeZone).mockClear();
    });

    afterEach(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        setDefaultOptions({locale: enUS});
        await waitForBatchedUpdates();
    });

    describe('parseDateAsUTC', () => {
        it.each([enUS, de, ja])('parses English server timestamps with the $code global default', (locale) => {
            // Given a viewer whose active language may not recognize English month names or AM/PM markers
            setDefaultOptions({locale});

            // When the server's English timestamps are parsed, with and without leading zeroes
            const timestamps = [
                parseDateAsUTC('Jun 5, 2026 at 06:47 PM'),
                parseDateAsUTC('Jun 12, 2026 at 8:48 AM'),
                parseDateAsUTC('Jun 12, 2026 at 08:48 AM'),
                parseDateAsUTC('Jun 12, 2026 at 02:48 PM'),
            ];

            // Then language switching never changes the server's UTC instant
            expect(timestamps.map((date) => date?.toISOString())).toEqual(['2026-06-05T18:47:00.000Z', '2026-06-12T08:48:00.000Z', '2026-06-12T08:48:00.000Z', '2026-06-12T14:48:00.000Z']);
        });

        it('returns null for invalid timestamps', () => {
            // Given text that is not a server timestamp
            // When parsing is attempted
            // Then no date is invented
            expect(parseDateAsUTC('not a date')).toBeNull();
        });
    });

    describe('getLocalizedVictoryChartLabelText', () => {
        it('keeps timezone-adjusted timestamps visible without a locale provider', () => {
            // Given the actual default locale context used by the standalone renderer
            const {result} = renderHook(() => useLocalize());

            // When a server timestamp is converted to a timezone on the next day
            const label = getLocalizedVictoryChartLabelText('As of: Jun 5, 2026 at 06:47 PM', 'Asia/Tokyo', result.current.dateFnsLocale, result.current.translate);

            // Then the missing translation does not erase the label or lose the timezone conversion
            expect(label).toBe('As of: Jun 6, 2026, 3:47 AM');
        });

        it('rewrites As of labels in the viewer timezone without a timezone label', () => {
            // Given server timestamps in UTC, including one that becomes tomorrow in Japan
            // When each is displayed in the selected timezone
            // Then localized English dates and times preserve the offset and day rollover
            expect(localizeLabel('As of: Jun 5, 2026 at 06:47 PM', 'America/Los_Angeles')).toBe('As of: Jun 5, 2026, 11:47 AM');
            expect(localizeLabel('As of: Jun 5, 2026 at 06:47 PM', 'Asia/Tokyo')).toBe('As of: Jun 6, 2026, 3:47 AM');
            expect(localizeLabel('As of: Jun 12, 2026 at 8:48 AM', 'America/Edmonton')).toBe('As of: Jun 12, 2026, 2:48 AM');
            expect(localizeLabel('As of: Jun 12, 2026 at 8:48 AM', 'Asia/Tokyo')).toBe('As of: Jun 12, 2026, 5:48 PM');
            expect(localizeLabel('As of: Jun 12, 2026 at 02:48 PM', 'America/Edmonton')).toBe('As of: Jun 12, 2026, 8:48 AM');
            expect(localizeLabel('As of: Jun 12, 2026 at 02:48 PM', 'Asia/Tokyo')).toBe('As of: Jun 12, 2026, 11:48 PM');
        });

        // cspell:ignore Stand fecha Juni
        it.each([
            [CONST.LOCALES.DE, 'America/Los_Angeles', 'Stand: 5. Juni 2026 11:47'],
            [CONST.LOCALES.ES, 'America/Los_Angeles', 'A fecha de: 5 jun 2026, 11:47'],
            [CONST.LOCALES.JA, 'Asia/Tokyo', '2026/06/06 3:47 時点'],
        ] as const)('localizes the date, clock and surrounding text in %s', async (locale, timezone, expected) => {
            // Given a non-English viewer receiving an English server label
            await IntlStore.load(locale);
            await waitForBatchedUpdates();

            // When the chart timestamp is displayed in their language and timezone
            const label = localizeLabel('As of: Jun 5, 2026 at 06:47 PM', timezone);

            // Then neither date order nor clock convention nor connecting copy remains fixed in English
            expect(label).toBe(expected);
        });

        it('preserves localized formatting when a timezone needs its older alias', async () => {
            // Given a platform that rejects the newer timezone name but supports the backward-compatible alias
            await IntlStore.load(CONST.LOCALES.DE);
            await waitForBatchedUpdates();
            jest.mocked(formatInTimeZone).mockImplementationOnce(() => {
                throw new RangeError('Unsupported timezone');
            });

            // When a chart timestamp is localized through the existing timezone fallback
            const label = localizeLabel('As of: Jun 5, 2026 at 06:47 PM', 'Europe/Kyiv');

            // Then both the alias conversion and explicit viewer locale are retained
            expect(label).toBe('Stand: 5. Juni 2026 21:47');
            expect(formatInTimeZone).toHaveBeenLastCalledWith(new Date('2026-06-05T18:47:00Z'), timezoneNewToBackwardMap['Europe/Kyiv'], CONST.DATE.LOCAL_DATE_TIME_FORMAT, {locale: de});
        });

        it('leaves non-As-of labels unchanged', () => {
            // Given chart text that is not the server's timestamp label
            // When the label is processed
            // Then unrelated chart content is left alone
            expect(localizeLabel('Top employees by spend', 'America/Los_Angeles')).toBe('Top employees by spend');
        });

        it('returns the original text when no timezone is provided', () => {
            // Given no viewer timezone
            // When the label is processed
            // Then the existing passthrough behavior is preserved
            expect(localizeLabel('As of: Jun 5, 2026 at 06:47 PM')).toBe('As of: Jun 5, 2026 at 06:47 PM');
        });

        it('returns the original text when the timestamp cannot be parsed', () => {
            // Given a timestamp label with an unreadable date
            // When parsing fails
            // Then the server text remains visible rather than showing a fabricated date
            expect(localizeLabel('As of: not a date', 'America/Los_Angeles')).toBe('As of: not a date');
        });
    });
});
