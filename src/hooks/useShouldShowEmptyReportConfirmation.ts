import {hasEmptyReportsForPolicy} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';

import useOnyx from './useOnyx';

function reportIDsWithActiveTransactionsSelector(transactions: OnyxCollection<Transaction>): Record<string, boolean> {
    const result: Record<string, boolean> = {};
    if (!transactions) {
        return result;
    }
    for (const transaction of Object.values(transactions)) {
        if (transaction?.reportID && transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            result[transaction.reportID] = true;
        }
    }
    return result;
}

/** Whether to warn before creating a report: the user owns an open or submitted expense report on the workspace with no expenses, and hasn't turned the warning off */
function getShouldShowEmptyReportConfirmation(
    reports: Parameters<typeof hasEmptyReportsForPolicy>[0],
    policyID: string | undefined,
    reportIDsWithActiveTransactions: Record<string, boolean>,
    accountID: number | undefined,
    hasDismissedConfirmation: boolean | undefined,
): boolean {
    return !hasDismissedConfirmation && hasEmptyReportsForPolicy(reports, policyID, reportIDsWithActiveTransactions, accountID);
}

function useShouldShowEmptyReportConfirmation(policyID: string | undefined, skip?: boolean): boolean {
    const [hasDismissedConfirmation] = useOnyx(ONYXKEYS.NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED);
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const activeTransactionsSelector = (transactions: OnyxCollection<Transaction>) => {
        if (skip) {
            return {};
        }
        return reportIDsWithActiveTransactionsSelector(transactions);
    };
    const [reportIDsWithActiveTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {selector: activeTransactionsSelector});

    const [hasEmptyReport = false] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: (reports: Parameters<typeof hasEmptyReportsForPolicy>[0]) => {
            if (skip) {
                return false;
            }
            return getShouldShowEmptyReportConfirmation(reports, policyID, reportIDsWithActiveTransactions ?? {}, accountID, hasDismissedConfirmation);
        },
    });

    return hasEmptyReport;
}

export default useShouldShowEmptyReportConfirmation;
export {getShouldShowEmptyReportConfirmation, reportIDsWithActiveTransactionsSelector};
