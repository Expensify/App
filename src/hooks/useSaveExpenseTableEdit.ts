/**
 * Save of the Spend expense table's edit mode: one UpdateMoneyRequest per expense, carrying every field the row
 * changed. Separate inline writes per field would each build their optimistic data from the same stale expense.
 */
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import {exitExpenseTableEdit, waitForExpenseTableEditDrafts} from '@libs/actions/ExpenseTableEdit';
import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {markInFlightSearchRequestsStale} from '@libs/actions/Search';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Growl from '@libs/Growl';
import Log from '@libs/Log';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';

import {withSnapshotReportActions, withSnapshotReports, withSnapshotTransactions} from '@pages/Search/SearchEditMultiple/SearchEditMultipleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import {useRef} from 'react';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import usePermissions from './usePermissions';
import usePersonalPolicy from './usePersonalPolicy';

function useSaveExpenseTableEdit() {
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const delegateAccountID = useDelegateAccountID();
    const personalPolicy = usePersonalPolicy();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    // The snapshot rows of the shown results update optimistically too.
    const {currentSearchHash: hash} = useSearchQueryContext();
    const {currentSearchResults} = useSearchResultsContext();
    const snapshotData = currentSearchResults?.data;
    const isSavingRef = useRef(false);

    const commit = async (changesByTransactionID: Record<string, TransactionChanges>) => {
        const [
            allTransactions,
            allReports,
            allReportActions,
            policies,
            policyCategories,
            policyTags,
            policyTagsLoadingStates,
            violations,
            reportNameValuePairs,
            rules,
            session,
            activePolicyID,
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live: updateMultipleMoneyRequests builds its optimistic data against the live keys, and the Search snapshot rows are layered on top with withSnapshot* below
        ] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.REPORT,
            ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            ONYXKEYS.COLLECTION.POLICY,
            ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.SESSION,
            ONYXKEYS.NVP_ACTIVE_POLICY_ID,
        ]);

        // Same as inline edits: a search response already in flight would otherwise overwrite the optimistic rows.
        markInFlightSearchRequestsStale(hash);
        updateMultipleMoneyRequests({
            translate,
            transactionIDs: Object.keys(changesByTransactionID),
            changesByTransactionID,
            // Unreported expenses have no report policy, so they fall back to the active one, as inline edit does.
            policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(activePolicyID)}`],
            reports: withSnapshotReports(allReports, snapshotData),
            transactions: withSnapshotTransactions(allTransactions, snapshotData),
            reportActions: withSnapshotReportActions(allReportActions, snapshotData),
            policyCategories,
            policyTags,
            policyTagsLoadingStates,
            violations,
            reportNameValuePairs,
            hash,
            allPolicies: policies,
            currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            delegateAccountID,
            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
            personalDetailsList: getAllPersonalDetails(),
            getCurrencyDecimals,
            getCurrencySymbol,
            rules,
            isVendorMatchingBetaEnabled,
        });
    };

    return async () => {
        if (isSavingRef.current) {
            return;
        }
        isSavingRef.current = true;
        // Blurring runs the focused editor's blur cleanup, which can revert an invalid value, so wait for that write before reading the drafts.
        blurActiveElement();
        try {
            await waitForExpenseTableEditDrafts();
            const tableEdit = await Onyx.get(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT);
            // A cell changed back to its original leaves an empty row behind. A cleared merchant is saved as "(none)", like inline editing does.
            const changesByTransactionID = Object.fromEntries(
                Object.entries(tableEdit?.drafts ?? {})
                    .filter(([, changes]) => Object.keys(changes).length > 0)
                    .map(([transactionID, changes]) => [transactionID, changes.merchant === '' ? {...changes, merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT} : changes]),
            );
            const expenseCount = Object.keys(changesByTransactionID).length;
            if (expenseCount > 0) {
                await commit(changesByTransactionID);
                Growl.success({bodyText: translate('tableEditMode.expensesUpdated', {count: expenseCount}), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            }
        } catch (error) {
            Log.warn('[useSaveExpenseTableEdit] Save failed', {message: String(error)});
            // The drafts stay, so the user can retry.
            Growl.error({bodyText: translate('common.genericErrorMessage'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            return;
        } finally {
            isSavingRef.current = false;
        }
        exitExpenseTableEdit();
    };
}

export default useSaveExpenseTableEdit;
