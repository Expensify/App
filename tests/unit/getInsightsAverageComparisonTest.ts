import getInsightsAverageComparison, {INSIGHTS_AVERAGE_COMPARISON} from '@pages/Insights/details/getInsightsAverageComparison';

describe('getInsightsAverageComparison', () => {
    it('returns not enough history when fewer than three complete periods are behind the average', () => {
        // Given an average built from only two complete periods
        // When it is compared to the period
        const comparison = getInsightsAverageComparison({total: 5000, count: 2, shareOfTotal: 10, average: 4000, averagePeriodCount: 2});

        // Then no comparison is drawn, since two periods are too few to call normal
        expect(comparison).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY});
    });

    it('returns not enough history when the backend has no history to average', () => {
        // Given a summary without an average
        // When it is compared to the period
        const comparison = getInsightsAverageComparison({total: 5000, count: 2, shareOfTotal: 10, average: null, averagePeriodCount: 0});

        // Then no comparison is drawn
        expect(comparison).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY});
    });

    it('draws no comparison when the history sums to zero', () => {
        // Given enough history in which the item had no spend, or spend and refunds that cancel out
        // When it is compared to the period
        const comparison = getInsightsAverageComparison({total: 5000, count: 2, shareOfTotal: 10, average: 0, averagePeriodCount: 12});

        // Then no percentage is computed, since it would divide by zero
        expect(comparison).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.ZERO_AVERAGE});
    });

    it('draws no comparison when the average is negative', () => {
        // Given an average of -$100
        // When a period with -$80 of spend is compared to it
        const comparison = getInsightsAverageComparison({total: -8000, count: 3, shareOfTotal: 10, average: -10000, averagePeriodCount: 12});

        // Then no comparison is drawn, since a change from a negative average is confusing
        expect(comparison).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.NEGATIVE_AVERAGE});
    });

    it('calls spend within 5% of the average in line, either way', () => {
        // Given periods that spent $105 and $95 against a $100 average
        // When they are compared
        const above = getInsightsAverageComparison({total: 10500, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 6});
        const below = getInsightsAverageComparison({total: 9500, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 6});

        // Then both are in line, so small, normal swings don't show red or green
        expect(above).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.IN_LINE});
        expect(below).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.IN_LINE});
    });

    it('compares spend more than 5% above the average', () => {
        // Given a period that spent $114 against a $100 average
        // When it is compared
        const comparison = getInsightsAverageComparison({total: 11400, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 6});

        // Then it is 14% above
        expect(comparison.type).toBe(INSIGHTS_AVERAGE_COMPARISON.ABOVE);
        expect(comparison.type === INSIGHTS_AVERAGE_COMPARISON.ABOVE ? comparison.percentage : undefined).toBeCloseTo(14);
    });

    it('compares spend more than 5% below the average', () => {
        // Given a period that spent $90 against a $100 average
        // When it is compared
        const comparison = getInsightsAverageComparison({total: 9000, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 12});

        // Then it is 10% below
        expect(comparison).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.BELOW, percentage: 10});
    });

    it('calls spend 1,000% or more above the average far above', () => {
        // Given a period that spent $1,100 against a $100 average
        // When it is compared
        const comparison = getInsightsAverageComparison({total: 110000, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 12});

        // Then it is far above instead of a percentage too large to read
        expect(comparison).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.FAR_ABOVE});
    });

    it('calls negative spend 1,000% or more below the average far below', () => {
        // Given a period with -$1,000 of spend against a $100 average
        // When it is compared
        const comparison = getInsightsAverageComparison({total: -100000, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 12});

        // Then it is far below, since negative spend can be more than 100% under the average
        expect(comparison).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.FAR_BELOW});
    });

    it('rounds the percentage before deciding the chip', () => {
        // Given periods that spent 5.04% and 999.96% above a $1,000 average
        // When they are compared
        const nearInLine = getInsightsAverageComparison({total: 105040, count: 3, shareOfTotal: 10, average: 100000, averagePeriodCount: 12});
        const nearFarAbove = getInsightsAverageComparison({total: 1099960, count: 3, shareOfTotal: 10, average: 100000, averagePeriodCount: 12});

        // Then they match what the chip would show, 5% and 1,000%, instead of reading 5% above average or ↑ 1,000%
        expect(nearInLine).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.IN_LINE});
        expect(nearFarAbove).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.FAR_ABOVE});
    });

    it('shows changes of 100% or more as whole numbers', () => {
        // Given periods that spent 30.74% and 260.4% above a $100 average
        // When they are compared
        const small = getInsightsAverageComparison({total: 13074, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 12});
        const large = getInsightsAverageComparison({total: 36040, count: 3, shareOfTotal: 10, average: 10000, averagePeriodCount: 12});

        // Then the smaller one keeps a decimal and the larger one doesn't, like Biggest changes
        expect(small).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.ABOVE, percentage: 30.7});
        expect(large).toEqual({type: INSIGHTS_AVERAGE_COMPARISON.ABOVE, percentage: 260});
    });
});
