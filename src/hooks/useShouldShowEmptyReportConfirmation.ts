import {hasEmptyReportsForPolicy} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';

import useOnyx from './useOnyx';

/** For each report with loaded expenses, whether at least one of them isn't being deleted. Reports with no loaded expenses aren't in the map. */
function reportIDsWithActiveTransactionsSelector(transactions: OnyxCollection<Transaction>): Record<string, boolean> {
    const result: Record<string, boolean> = {};
    if (!transactions) {
        return result;
    }
    for (const transaction of Object.values(transactions)) {
        if (transaction?.reportID) {
            result[transaction.reportID] = !!result[transaction.reportID] || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
        }
    }
    return result;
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
            if (skip || hasDismissedConfirmation) {
                return false;
            }
            return hasEmptyReportsForPolicy(reports, policyID, reportIDsWithActiveTransactions ?? {}, accountID);
        },
    });

    return hasEmptyReport;
}

export default useShouldShowEmptyReportConfirmation;
export {reportIDsWithActiveTransactionsSelector};
