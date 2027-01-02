/**
 * Verifies split-by-date range formatting and day counting across a fall-back DST transition.
 * @jest-environment ./jest/TimezoneEnvironment.ts
 * @jest-environment-options {"timezone": "America/Los_Angeles"}
 */
import DateUtils from '@libs/DateUtils';
import {translate} from '@libs/Localize';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';

const translateEN = <TPath extends TranslationPaths>(path: TPath, ...params: TranslationParameters<TPath>) => translate(CONST.LOCALES.EN, path, ...params);

describe('getFormattedSplitDateRange across fall-back DST', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

    it('counts inclusive calendar days accurately across the US fall-back DST transition', () => {
        // Given date ranges starting on the US fall-back DST transition day (Nov 1, 2026) in America/Los_Angeles
        // When their formatted split date range labels are built
        // Then both the formatted dates and inclusive calendar day count match the exact calendar span without dropping a day
        expect(DateUtils.getFormattedSplitDateRange(translateEN, '2026-11-01', '2026-11-02', undefined)).toBe('Nov 1, 2026 to Nov 2, 2026 (2 days)');
        expect(DateUtils.getFormattedSplitDateRange(translateEN, '2026-11-01', '2026-11-30', undefined)).toBe('Nov 1, 2026 to Nov 30, 2026 (30 days)');
        expect(DateUtils.getFormattedSplitDateRange(translateEN, '2026-11-01', '2026-12-01', undefined)).toBe('Nov 1, 2026 to Dec 1, 2026 (31 days)');
    });
});
