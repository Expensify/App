import {formatDates, getComparedBucketLabels} from '@components/Search/comparisonBuckets';

import CONST from '@src/CONST';

import {de} from 'date-fns/locale/de';
import {enUS} from 'date-fns/locale/en-US';
import {ja} from 'date-fns/locale/ja';
import {zhCN} from 'date-fns/locale/zh-CN';

import {translateLocal} from '../utils/TestHelper';

describe('comparisonBuckets formatDates', () => {
    it.each([
        {locale: enUS, current: 'September 2026', previous: 'September 2025'},
        {locale: de, current: 'September 2026', previous: 'September 2025'},
        {locale: ja, current: '2026年9月', previous: '2025年9月'},
        {locale: zhCN, current: '2026年9月', previous: '2025年9月'},
    ])('localizes whole-month and compared-day series names in $locale.code', ({locale, current, previous}) => {
        // Given two complete September periods whose day buckets share their day-of-month label
        const periods = {primary: {start: '2026-09-01', end: '2026-09-30'}, comparison: {start: '2025-09-01', end: '2025-09-30'}};

        // When both the period legend and paired series names are formatted
        const periodLabel = formatDates(periods.primary, locale);
        const labels = getComparedBucketLabels(
            {start: '2026-09-15', end: '2026-09-15'},
            {start: '2025-09-15', end: '2025-09-15'},
            periods,
            CONST.SEARCH.GROUP_BY.DAY,
            translateLocal,
            locale,
        );

        // Then both paths share the localized month/year ordering
        expect(periodLabel).toBe(current);
        expect(labels.seriesLabels).toEqual({primary: current, comparison: previous});
    });

    it('names a single-day period with the app abbreviated date', () => {
        // Given a comparison period that covers one day, shown to an English user
        // When it is named for the chart tooltip and legend
        // Then it reads as the app's abbreviated date with a year, which is what the hand-written pattern produced in English
        expect(formatDates({start: '2026-08-01', end: '2026-08-01'}, undefined)).toBe('Aug 1, 2026');
    });

    it('orders a single-day period the way the language does', () => {
        // Given the same one-day period, shown to a German user
        // When it is named for the chart tooltip and legend
        // Then the day comes before the month. The hand-written `MMM d, yyyy` kept the US order and gave `Aug. 1, 2026`.
        expect(formatDates({start: '2026-08-01', end: '2026-08-01'}, de)).toBe('1. Aug. 2026');
    });
});
