import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import {hasEmptyReportsForPolicy} from '@libs/ReportUtils';
import type {LoadedExpenses} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';

import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';

/** For each report with loaded expenses, how many are loaded and whether at least one of them isn't being deleted. Reports with no loaded expenses aren't in the map. */
function reportIDsWithActiveTransactionsSelector(transactions: OnyxCollection<Transaction>): Record<string, LoadedExpenses> {
    const result: Record<string, LoadedExpenses> = {};
    if (!transactions) {
        return result;
    }
    for (const transaction of Object.values(transactions)) {
        if (transaction?.reportID) {
            const loadedExpenses = result[transaction.reportID] ?? {count: 0, hasExpenseNotBeingDeleted: false};
            loadedExpenses.count += 1;
            if (transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                loadedExpenses.hasExpenseNotBeingDeleted = true;
            }
            result[transaction.reportID] = loadedExpenses;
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

    const isOnSearch = useIsOnSearch();

    return useOnyxState((state) => {
        if (skip || hasDismissedConfirmation || !policyID) {
            return false;
        }
        // On Search the reports come from the Search snapshot, which the index can't answer for
        if (isOnSearch) {
            return hasEmptyReportsForPolicy(state[ONYXKEYS.COLLECTION.REPORT], policyID, reportIDsWithActiveTransactions ?? {}, accountID);
        }
        const policyReports: NonNullable<OnyxCollection<Report>> = {};
        for (const reportID of state[`${ONYXKEYS.INDEXES.REPORT_IDS_BY_POLICY_ID}${policyID}`] ?? []) {
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
            policyReports[reportKey] = state[reportKey];
        }
        return hasEmptyReportsForPolicy(policyReports, policyID, reportIDsWithActiveTransactions ?? {}, accountID);
    });
}

export default useShouldShowEmptyReportConfirmation;
export {reportIDsWithActiveTransactionsSelector};
