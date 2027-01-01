import CONST from '@src/CONST';
import type {InsightsFutureExpenses} from '@src/types/onyx';
import type {InsightsHeadlineSummary} from '@src/types/onyx/InsightsDashboard';

/** Checks whether future-dated spend is a large enough share of the headline summary's total to show the note. */
function shouldShowInsightsFutureExpensesNote(futureExpenses: InsightsFutureExpenses | undefined, headlineSummary: InsightsHeadlineSummary | undefined): boolean {
    if (!futureExpenses?.count || !headlineSummary || !('total' in headlineSummary.current)) {
        return false;
    }
    return Math.abs(futureExpenses.total) >= Math.abs(headlineSummary.current.total) * CONST.INSIGHTS.FUTURE_EXPENSES_NOTE_MIN_SHARE;
}

export default shouldShowInsightsFutureExpensesNote;
