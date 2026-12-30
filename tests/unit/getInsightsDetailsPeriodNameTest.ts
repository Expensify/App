import getInsightsDetailsPeriodName from '@pages/Insights/details/getInsightsDetailsPeriodName';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import {de} from 'date-fns/locale/de';
import {ja} from 'date-fns/locale/ja';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('getInsightsDetailsPeriodName', () => {
    beforeAll(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
    });

    it.each([
        [CONST.SEARCH.GROUP_BY.DAY, '2026-10-03', false, 'Oct 3'],
        [CONST.SEARCH.GROUP_BY.WEEK, '2026-09-28', false, 'Week of Sep 28'],
        [CONST.SEARCH.GROUP_BY.MONTH, '2026-09-01', false, 'September'],
        [CONST.SEARCH.GROUP_BY.MONTH, '2025-12-01', true, 'December 2025'],
        [CONST.SEARCH.GROUP_BY.QUARTER, '2025-10-01', true, 'Q4 2025'],
        [CONST.SEARCH.GROUP_BY.QUARTER, '2026-10-01', false, 'Q4'],
        [CONST.SEARCH.GROUP_BY.YEAR, '2025-01-01', true, '2025'],
    ] as const)('names a %s starting on %s', (groupBy, start, shouldIncludeYear, expected) => {
        // Given a period, and whether it falls outside the current year
        // When its name is formatted
        const name = getInsightsDetailsPeriodName(groupBy, start, shouldIncludeYear, undefined, translateLocal);

        // Then it reads like the rest of Insights, with the year only when it isn't the current one
        expect(name).toBe(expected);
    });

    it.each([
        {locale: de, expected: 'September 2026'},
        {locale: ja, expected: '2026年9月'},
    ])('localizes a month with its year in $locale.code', ({locale, expected}) => {
        // Given a monthly history row whose caller explicitly includes its year
        // When Insights names that row
        const name = getInsightsDetailsPeriodName(CONST.SEARCH.GROUP_BY.MONTH, '2026-09-01', true, locale, translateLocal);

        // Then the year follows the language's ordering rather than always following the month
        expect(name).toBe(expected);
    });

    // cspell:ignore Juni Woche Semana
    describe.each([
        [CONST.LOCALES.EN, 'Jun 20', 'Jun 20, 2026', 'Week of Jun 20', 'Week of Jun 20, 2026'],
        [CONST.LOCALES.DE, '20. Juni', '20. Juni 2026', 'Woche vom 20. Juni', 'Woche vom 20. Juni 2026'],
        [CONST.LOCALES.ES, '20 jun', '20 jun 2026', 'Semana del 20 jun', 'Semana del 20 jun 2026'],
        [CONST.LOCALES.JA, '6月20日', '2026/06/20', '6月20日 の週', '2026/06/20 の週'],
    ] as const)('day and week names in %s', (locale, day, dayWithYear, week, weekWithYear) => {
        beforeAll(async () => {
            await IntlStore.load(locale);
            await waitForBatchedUpdates();
        });

        afterAll(async () => {
            await IntlStore.load(CONST.LOCALES.EN);
            await waitForBatchedUpdates();
        });

        it.each([
            [CONST.SEARCH.GROUP_BY.DAY, false, day],
            [CONST.SEARCH.GROUP_BY.DAY, true, dayWithYear],
            [CONST.SEARCH.GROUP_BY.WEEK, false, week],
            [CONST.SEARCH.GROUP_BY.WEEK, true, weekWithYear],
        ] as const)('localizes %s with shouldIncludeYear=%s', (groupBy, shouldIncludeYear, expected) => {
            // Given a locale whose date order and week wording must both be respected
            const dateFnsLocale = IntlStore.getDateFnsLocale(locale);

            // When the caller explicitly chooses whether to include the year
            const name = getInsightsDetailsPeriodName(groupBy, '2026-06-20', shouldIncludeYear, dateFnsLocale, translateLocal);

            // Then the date follows the locale without overriding the caller's year choice
            expect(name).toBe(expected);
        });
    });

    it.each([
        [CONST.SEARCH.GROUP_BY.DAY, '2026-01-01', false, 'Jan 1'],
        [CONST.SEARCH.GROUP_BY.DAY, '2025-12-31', true, 'Dec 31, 2025'],
        [CONST.SEARCH.GROUP_BY.WEEK, '2025-12-29', false, 'Week of Dec 29'],
        [CONST.SEARCH.GROUP_BY.WEEK, '2025-12-29', true, 'Week of Dec 29, 2025'],
    ] as const)('preserves the calendar start of %s on %s with shouldIncludeYear=%s', (groupBy, start, shouldIncludeYear, expected) => {
        // Given a calendar period near New Year, including a week spanning two years
        const dateFnsLocale = IntlStore.getDateFnsLocale(CONST.LOCALES.EN);

        // When it is named in the device's timezone
        const name = getInsightsDetailsPeriodName(groupBy, start, shouldIncludeYear, dateFnsLocale, translateLocal);

        // Then neither the start date nor the caller's year choice changes
        expect(name).toBe(expected);
    });
});
