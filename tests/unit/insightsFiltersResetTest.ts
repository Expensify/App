import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {doInsightsFiltersDifferFromDefault, getInsightsFiltersResetUpdate} from '@pages/Insights/insightsFiltersReset';

import CONST from '@src/CONST';

const SPEND_DEFAULTS: InsightsFilters = {
    ...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND],
    groupCurrency: CONST.CURRENCY.USD,
};
const EFFICIENCY_DEFAULTS: InsightsFilters = {
    ...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY],
    groupCurrency: CONST.CURRENCY.USD,
};

describe('doInsightsFiltersDifferFromDefault', () => {
    it('is false while every filter is at its default', () => {
        // Given the filters a dashboard opens with, which the screenshots show with no Reset
        // When they are compared with the defaults
        // Then nothing differs, so Reset stays hidden
        expect(doInsightsFiltersDifferFromDefault(SPEND_DEFAULTS, SPEND_DEFAULTS)).toBe(false);
    });

    it('is false for the same workspaces listed in another order', () => {
        // Given two filters that scope to the same workspaces, stored in different orders
        const defaults = {...SPEND_DEFAULTS, policyIDs: ['1', '2']};

        // When they are compared
        const differs = doInsightsFiltersDifferFromDefault({...defaults, policyIDs: ['2', '1']}, defaults);

        // Then the order alone does not show Reset
        expect(differs).toBe(false);
    });

    it.each([
        ['date', {date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_MONTH}}],
        ['custom range', {date: {from: '2025-01-01', to: '2025-01-31'}}],
        ['workspace', {policyIDs: ['1']}],
        ['group currency', {groupCurrency: CONST.CURRENCY.EUR}],
        ['compare removed', {compare: undefined}],
        ['compare changed', {compare: CONST.SEARCH.COMPARE.AVERAGE}],
    ] satisfies Array<[string, Partial<InsightsFilters>]>)('is true when the %s differs', (_, update) => {
        // Given one of the four filters moved away from its default
        const filters: InsightsFilters = {...SPEND_DEFAULTS, ...update};

        // When the filters are compared with the defaults
        const differs = doInsightsFiltersDifferFromDefault(filters, SPEND_DEFAULTS);

        // Then Reset is offered
        expect(differs).toBe(true);
    });

    it('ignores Group and tag level, which stay on the chart', () => {
        // Given the user picked another grouping and tag level, which Reset does not own
        const filters = {
            ...SPEND_DEFAULTS,
            groupBy: CONST.SEARCH.GROUP_BY.MONTH,
            tagLevel: 2,
        };

        // When the filters are compared with the defaults
        const differs = doInsightsFiltersDifferFromDefault(filters, SPEND_DEFAULTS);

        // Then Reset does not appear for them
        expect(differs).toBe(false);
    });
});

describe('getInsightsFiltersResetUpdate', () => {
    it('writes Compare even when the default has none', () => {
        // Given Efficiency, whose defaults leave the Compare key out
        // When the reset update is built
        const update = getInsightsFiltersResetUpdate(EFFICIENCY_DEFAULTS);

        // Then Compare is present with no value, so merging it over a user-set Compare clears it
        expect(update).toHaveProperty('compare', undefined);
    });

    it('returns only the four filters Reset owns', () => {
        // Given defaults that also hold a grouping and a tag level
        // When the reset update is built
        const defaults: InsightsFilters = {
            ...SPEND_DEFAULTS,
            groupBy: CONST.SEARCH.GROUP_BY.MONTH,
            tagLevel: 2,
        };
        const update = getInsightsFiltersResetUpdate(defaults);

        // Then the chart's own controls are left as the user set them
        expect(Object.keys(update).sort()).toEqual(['compare', 'date', 'groupCurrency', 'policyIDs']);
    });
});
