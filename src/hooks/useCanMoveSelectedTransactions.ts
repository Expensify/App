import {useSearchResultsContext} from '@components/Search/SearchContext';
import type {SelectedTransactions} from '@components/Search/types';

import {canEditFieldOfMoneyRequest} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

/** Whether every selected expense can be moved to another report. */
function useCanMoveSelectedTransactions(selectedTransactions: SelectedTransactions): boolean {
    const {currentSearchResults} = useSearchResultsContext();
    const [outstandingReportsByPolicyID] = useOnyx(ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const entries = Object.values(selectedTransactions);
    // `every` returns true for an empty selection, so check the length too. The destination page has nothing to move.
    return (
        entries.length > 0 &&
        entries.every((entry) => {
            // A group selected under its own key has no transaction to move
            if (!entry?.transaction) {
                return false;
            }
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${entry.policyID}` as const;
            return canEditFieldOfMoneyRequest({
                reportAction: entry.reportAction,
                fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT,
                outstandingReportsByPolicyID,
                transaction: entry.transaction,
                report: entry.report,
                policy: currentSearchResults?.data?.[policyKey] ?? policies?.[policyKey],
                reportNameValuePairs,
                rules,
            });
        })
    );
}

export default useCanMoveSelectedTransactions;
