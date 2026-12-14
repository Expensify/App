import shouldShowInsightsFutureExpensesNote from '@pages/Insights/charts/shouldShowInsightsFutureExpensesNote';

import type {InsightsFutureExpenses} from '@src/types/onyx';
import type {InsightsHeadlineSummary} from '@src/types/onyx/InsightsDashboard';

function buildFutureExpenses(total: number): InsightsFutureExpenses {
    return {count: 2, total, currency: 'USD'};
}

function buildSpendSummary(total: number): InsightsHeadlineSummary {
    return {current: {total, expenseCount: 10}};
}

describe('shouldShowInsightsFutureExpensesNote', () => {
    it('hides the note when future expenses are under 5% of the big number', () => {
        // Given $540.52 of future expenses against $301,249.91 of spend, about 0.2%
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(54052), buildSpendSummary(30124991));

        // Then it stays hidden, since an amount that small doesn't change how the graph reads
        expect(shouldShow).toBe(false);
    });

    it('shows the note when future expenses are exactly 5% of the big number', () => {
        // Given future expenses at exactly the 5% threshold
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(500), buildSpendSummary(10000));

        // Then it shows, since the threshold is inclusive
        expect(shouldShow).toBe(true);
    });

    it('shows the note when the big number is zero', () => {
        // Given future expenses while the graph has no spend at all
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(100), buildSpendSummary(0));

        // Then it shows, since all the spend in the range is left out of the graph
        expect(shouldShow).toBe(true);
    });

    it('hides the note when there are no future expenses', () => {
        // Given a range with no expenses dated after today
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote({count: 0, total: 0, currency: 'USD'}, buildSpendSummary(0));

        // Then it stays hidden, since nothing is left out
        expect(shouldShow).toBe(false);
    });

    it('hides the note when the big number is not loaded', () => {
        // Given future expenses but no headline summary to compare them with
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(100), undefined);

        // Then it stays hidden until the share can be checked
        expect(shouldShow).toBe(false);
    });
});
