/**
 * Edit's check that table edit mode would open at least one cell. Rows are virtualized, so it walks the loaded Search
 * rows instead of asking the mounted ones, and reads only the entries of the expense it is checking.
 */
import {useSearchResultsContext} from '@components/Search/SearchContext';

import {getTransactionEditParentReportAction, resolveTransactionEditPermissions} from '@libs/actions/TransactionInlineEdit';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {applyRules, doesNeedRules, getReportNameValuePairsCollection} from '@libs/ReportUtils';
import {isTransactionEntry} from '@libs/SearchUIUtils';
import {isExpenseUnreported} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

function useHasEditableExpense() {
    const {currentSearchResults} = useSearchResultsContext();
    const snapshotData = currentSearchResults?.data;

    /** Whether edit mode would open this expense's Merchant or Description, with the same permissions as the row's inline edit */
    const isEditable = async (snapshotTransaction: Transaction): Promise<boolean> => {
        // The user owns an unreported expense, so no report or policy can lock it.
        if (isExpenseUnreported(snapshotTransaction)) {
            const {canEditMerchant, canEditDescription} = applyRules(
                resolveTransactionEditPermissions({transaction: snapshotTransaction, parentReportAction: undefined, parentReport: undefined, parentReportActions: undefined}),
                undefined,
            );
            return canEditMerchant || canEditDescription;
        }

        // Like the rows, everything comes from the snapshot except the report actions and the policy, which the rows read live.
        const {transactionID, reportID} = snapshotTransaction;
        const report = snapshotData?.[`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`];
        const policyID = getNonEmptyStringOnyxID(report?.policyID);
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}` as const;
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live, as in the rows: the snapshot can miss the workflow actions and hold only part of the policy, which the edit permissions need
        const [liveReportActions, livePolicy] = await Onyx.multiGet([reportActionsKey, policyKey]);
        // The row links the money request action it finds among the snapshot's report actions.
        const linkedReportAction = getIOUActionForTransactionID(Object.values(snapshotData?.[reportActionsKey] ?? {}), transactionID);
        const parentReportAction = getTransactionEditParentReportAction(transactionID, liveReportActions, linkedReportAction?.reportActionID) ?? linkedReportAction;
        const threadReportID = getNonEmptyStringOnyxID(linkedReportAction?.childReportID ?? parentReportAction?.childReportID ?? snapshotTransaction.transactionThreadReportID);
        const permissions = resolveTransactionEditPermissions({
            transaction: snapshotTransaction,
            parentReportAction,
            parentReport: report,
            parentReportActions: liveReportActions,
            policy: livePolicy ?? snapshotData?.[policyKey],
            transactionThreadReport: snapshotData?.[`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`],
            transactionThreadNVP: snapshotData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${threadReportID}`],
            chatReportNVP: snapshotData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(report?.chatReportID)}`],
            reportNameValuePairs: getReportNameValuePairsCollection(reportID, snapshotData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(reportID)}`]),
        });
        // Like the rows, the approval rules are read only when the permissions depend on them.
        const approvalRulesByPolicyID = doesNeedRules(permissions) ? await Onyx.get(ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID) : undefined;
        const {canEditMerchant, canEditDescription} = applyRules(permissions, policyID ? approvalRulesByPolicyID?.[policyID] : undefined);
        return canEditMerchant || canEditDescription;
    };

    return async (): Promise<boolean> => {
        for (const key of Object.keys(snapshotData ?? {})) {
            const snapshotTransaction = isTransactionEntry(key) ? snapshotData?.[key] : undefined;
            // eslint-disable-next-line no-await-in-loop -- one expense at a time, so the first editable one ends the check without reading the rest
            if (snapshotTransaction && (await isEditable(snapshotTransaction))) {
                return true;
            }
        }
        return false;
    };
}

export default useHasEditableExpense;
