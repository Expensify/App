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
    it('hides the note when future expenses are under 5% of the total', () => {
        // Given $540.52 of future expenses against $301,249.91 of spend, about 0.2%
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(54052), buildSpendSummary(30124991));

        // Then the note is hidden because future expenses are less than 5% of the total
        expect(shouldShow).toBe(false);
    });

    it('shows the note when future expenses are exactly 5% of the total', () => {
        // Given future expenses at exactly the 5% threshold
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(500), buildSpendSummary(10000));

        // Then the note is shown because future expenses are at least 5% of the total
        expect(shouldShow).toBe(true);
    });

    it('shows the note when the total is zero', () => {
        // Given future expenses and a total of $0
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(100), buildSpendSummary(0));

        // Then the note is shown
        expect(shouldShow).toBe(true);
    });

    it('shows the note when the only future expense is a refund and the total is zero', () => {
        // Given a future refund and a total of $0
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(-100), buildSpendSummary(0));

        // Then the note is shown
        expect(shouldShow).toBe(true);
    });

    it('hides the note when future expenses are under 5% of a negative total', () => {
        // Given a negative total and a future refund that is 2% of it
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(-20), buildSpendSummary(-1000));

        // Then the note is hidden because the refund is less than 5% of the total
        expect(shouldShow).toBe(false);
    });

    it('hides the note when there are no future expenses', () => {
        // Given a range with no expenses dated after today
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote({count: 0, total: 0, currency: 'USD'}, buildSpendSummary(0));

        // Then the note is hidden
        expect(shouldShow).toBe(false);
    });

    it('hides the note when the headline summary is not loaded', () => {
        // Given future expenses and no headline summary
        // When deciding whether to show the note
        const shouldShow = shouldShowInsightsFutureExpensesNote(buildFutureExpenses(100), undefined);

        // Then the note is hidden
        expect(shouldShow).toBe(false);
    });
});
