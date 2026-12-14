import CONST from '@src/CONST';
import type {InsightsFutureExpenses} from '@src/types/onyx';
import type {InsightsHeadlineSummary} from '@src/types/onyx/InsightsDashboard';

/** Shows the note when future-dated spend is at least a set share of the headline summary's total. */
function shouldShowInsightsFutureExpensesNote(futureExpenses: InsightsFutureExpenses | undefined, headlineSummary: InsightsHeadlineSummary | undefined): boolean {
    if (!futureExpenses?.count || !headlineSummary || !('total' in headlineSummary.current)) {
        return false;
    }
    return futureExpenses.total >= headlineSummary.current.total * CONST.INSIGHTS.FUTURE_EXPENSES_NOTE_MIN_SHARE;
}

export default shouldShowInsightsFutureExpensesNote;
