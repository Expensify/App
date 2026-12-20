/** Classifies reports with financial details; sent-money threads retain ordinary chat behavior. */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isSentMoneyReportAction, isTransactionThread} from '@libs/ReportActionsUtils';
import {isExpenseReport, isInvoiceReport, isMoneyRequestReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {getParentReportActionSelector} from '@src/selectors/ReportAction';

import useOnyxState from './useOnyxState';

function useIsFinancialReportOrExpenseThread(reportID: string | undefined): boolean {
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}` as const;
    return useOnyxState((state) => {
        const report = state[reportKey];
        if (isMoneyRequestReport(report) || isInvoiceReport(report)) {
            return true;
        }

        const parentReportActions = report?.parentReportID && report.parentReportActionID ? state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`] : undefined;
        const parentReportAction = getParentReportActionSelector(parentReportActions, report?.parentReportActionID);
        if (!isTransactionThread(parentReportAction)) {
            return false;
        }

        // A sent-money thread shows its expense once its report moves to a workspace and becomes an expense report, as
        // ReportActionsListItemRenderer does, so it opens at the top like any expense thread
        return !isSentMoneyReportAction(parentReportAction) || isExpenseReport(state[`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`]);
    });
}

export default useIsFinancialReportOrExpenseThread;
