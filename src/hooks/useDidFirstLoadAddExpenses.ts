import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isMoneyRequestAction} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportLoadingState} from '@src/types/onyx';

import {useState} from 'react';

import useOnyx from './useOnyx';
import usePrevious from './usePrevious';

/**
 * Returns whether the answer to a report's first OpenReport brought its expenses together with everything they need, so the report doesn't have to be fetched again for them.
 * It is false while the report has fewer expenses than before, or one the user added is pending, because that answer may be for other expenses.
 */
function useDidFirstLoadAddExpenses(
    reportID: string | undefined,
    reportLoadingState: Partial<ReportLoadingState>,
    visibleExpenseCount: number,
    reportActions: ReportAction[],
    transactionThreadReportID: string | undefined,
): boolean {
    const isFirstLoadPending = !reportLoadingState.hasOnceLoadedReportActions && !!reportLoadingState.isLoadingInitialReportActions;
    // The end of the load is stored with the answer, so the current value can already be false when the expenses arrive.
    const wasFirstLoadPending = usePrevious(isFirstLoadPending);

    // An answer for more expenses can leave out the messages of the only one that is left.
    const [hasThreadActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {selector: Boolean});
    const isThreadMissing = !!transactionThreadReportID && !hasThreadActions;

    // Keep the highest count, not the previous one, because the thread of the remaining expense can arrive long after the deletion.
    const [highestExpenseCount, setHighestExpenseCount] = useState({reportID, count: visibleExpenseCount});
    if (highestExpenseCount.reportID !== reportID || visibleExpenseCount > highestExpenseCount.count) {
        setHighestExpenseCount({reportID, count: visibleExpenseCount});
    }

    return (
        wasFirstLoadPending &&
        !isThreadMissing &&
        visibleExpenseCount >= highestExpenseCount.count &&
        !reportActions.some((action) => isMoneyRequestAction(action) && action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD)
    );
}

export default useDidFirstLoadAddExpenses;
