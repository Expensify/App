import getInsightsDetailsTotals from '@pages/Insights/details/getInsightsDetailsTotals';

describe('getInsightsDetailsTotals', () => {
    it('reads an Efficiency item time as its total', () => {
        // Given an Efficiency response, which times the item instead of adding up spend
        const details = {
            summary: {averageDuration: 7200, count: 3, average: 3600, averagePeriodCount: 6},
            recentHistory: [
                {averageDuration: 7200, count: 3, year: 2026, month: 11},
                {averageDuration: null, count: 0, year: 2026, month: 10},
            ],
        };

        // When the panel reads its totals
        const {summary, recentHistory} = getInsightsDetailsTotals(details);

        // Then the time is the total, and a period no report finished counts as zero
        expect(summary).toEqual({total: 7200, count: 3, average: 3600, averagePeriodCount: 6});
        expect(recentHistory?.map(({total}) => total)).toEqual([7200, 0]);
    });

    it('drops the average when no report finished in the period', () => {
        // Given an Efficiency period with no time to compare to the average
        const details = {summary: {averageDuration: null, count: 0, average: 3600, averagePeriodCount: 6}};

        // When the panel reads its totals
        const {summary} = getInsightsDetailsTotals(details);

        // Then no average is shown next to the empty period
        expect(summary?.average).toBeNull();
    });

    it('keeps a Spend response as it is', () => {
        // Given a Spend response, which already sends totals
        const details = {summary: {total: 5000, count: 2, average: 4000, averagePeriodCount: 6}, recentHistory: [{total: 5000, count: 2, year: 2026, month: 11}]};

        // When the panel reads its totals
        const {summary, recentHistory} = getInsightsDetailsTotals(details);

        // Then the summary and history come back unchanged
        expect(summary).toBe(details.summary);
        expect(recentHistory).toEqual(details.recentHistory);
    });
});
