import {isMoneyRequestAction} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import type {ReportAction, ReportLoadingState} from '@src/types/onyx';

import usePrevious from './usePrevious';

/**
 * Returns whether the latest change to a report's expenses came from the answer to its first OpenReport.
 * That answer already includes the new expenses and their threads, so the report doesn't have to be fetched again for them.
 * It is false when an expense went away, because the answer may not include the thread of the expense that is left,
 * and while an expense the user added waits for the server, because the answer may have been sent without it.
 */
function useDidFirstLoadAddExpenses(reportLoadingState: Partial<ReportLoadingState>, visibleExpenseCount: number, reportActions: ReportAction[]): boolean {
    const isFirstLoadPending = !reportLoadingState.hasOnceLoadedReportActions && !!reportLoadingState.isLoadingInitialReportActions;
    const wasFirstLoadPending = usePrevious(isFirstLoadPending);
    const prevVisibleExpenseCount = usePrevious(visibleExpenseCount);

    return (
        wasFirstLoadPending &&
        visibleExpenseCount >= prevVisibleExpenseCount &&
        !reportActions.some((action) => isMoneyRequestAction(action) && action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD)
    );
}

export default useDidFirstLoadAddExpenses;
