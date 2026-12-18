/**
 * Save of the Spend expense table's edit mode: one UpdateMoneyRequest per expense, carrying every field the row
 * changed. Separate inline writes per field would each build their optimistic data from the same stale expense.
 */
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import {exitExpenseTableEdit, removeExpenseTableEditDrafts, waitForExpenseTableEditDrafts} from '@libs/actions/ExpenseTableEdit';
import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {markInFlightSearchRequestsStale} from '@libs/actions/Search';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Growl from '@libs/Growl';
import Log from '@libs/Log';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';

import {withSnapshotReportActions, withSnapshotReports, withSnapshotTransactions} from '@pages/Search/SearchEditMultiple/SearchEditMultipleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import {useRef} from 'react';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import usePermissions from './usePermissions';
import usePersonalPolicy from './usePersonalPolicy';

function useSaveExpenseTableEdit() {
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const delegateAccountID = useDelegateAccountID();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const personalPolicy = usePersonalPolicy();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    // The snapshot rows of the shown results update optimistically too.
    const {currentSearchHash: hash} = useSearchQueryContext();
    const {currentSearchResults} = useSearchResultsContext();
    const snapshotData = currentSearchResults?.data;
    const isSavingRef = useRef(false);

    /** Resolves with the IDs of the expenses it sent, and the drafted ones it couldn't find in Onyx or any snapshot */
    const commit = async (changesByTransactionID: Record<string, TransactionChanges>, snapshotHashes: Record<string, number> | undefined) => {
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
            ONYXKEYS.NVP_ACTIVE_POLICY_ID,
        ]);

        // A sort loads a new first page, which may not hold an expense drafted before it. That expense is read from the snapshot it was edited in.
        const isOnCurrentPage = (transactionID: string) => !!snapshotData?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        const olderSnapshotHashes = [
            ...new Set(
                Object.keys(changesByTransactionID)
                    .filter((transactionID) => !isOnCurrentPage(transactionID))
                    .map((transactionID) => snapshotHashes?.[transactionID])
                    .filter((snapshotHash): snapshotHash is number => snapshotHash !== undefined && snapshotHash !== hash),
            ),
        ];
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- reads snapshot keys by explicit hash, which are already the snapshot data, so no redirect applies, and the hashes are only known from the drafts at Save time
        const olderSnapshots = await Onyx.multiGet(olderSnapshotHashes.map((snapshotHash) => `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const));
        const snapshotDataByHash = new Map<number, SearchResults['data'] | undefined>([[hash, snapshotData]]);
        for (const [index, snapshotHash] of olderSnapshotHashes.entries()) {
            snapshotDataByHash.set(snapshotHash, olderSnapshots.at(index)?.data);
        }

        // The optimistic row goes into the snapshot the expense was found in. Writing a hidden expense into the current page would add it to the sorted results.
        const changesBySnapshotHash = new Map<number | undefined, Record<string, TransactionChanges>>();
        const missingTransactionIDs: string[] = [];
        for (const [transactionID, changes] of Object.entries(changesByTransactionID)) {
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
            const sourceHash = snapshotHashes?.[transactionID];
            let snapshotHash: number | undefined;
            if (isOnCurrentPage(transactionID)) {
                snapshotHash = hash;
            } else if (sourceHash !== undefined && snapshotDataByHash.get(sourceHash)?.[transactionKey]) {
                snapshotHash = sourceHash;
            } else if (!allTransactions?.[transactionKey]) {
                // An expense only live Onyx holds is saved without a snapshot row to update. One found nowhere keeps its draft.
                missingTransactionIDs.push(transactionID);
                continue;
            }
            changesBySnapshotHash.set(snapshotHash, {...changesBySnapshotHash.get(snapshotHash), [transactionID]: changes});
        }

        // Same as inline edits: a search response already in flight would otherwise overwrite the optimistic rows.
        for (const snapshotHash of snapshotDataByHash.keys()) {
            markInFlightSearchRequestsStale(snapshotHash);
        }
        const updatedTransactionIDs: string[] = [];
        for (const [snapshotHash, changes] of changesBySnapshotHash) {
            const groupSnapshotData = snapshotHash === undefined ? undefined : snapshotDataByHash.get(snapshotHash);
            const groupUpdatedTransactionIDs = updateMultipleMoneyRequests({
                translate,
                changesByTransactionID: changes,
                // Unreported expenses have no report policy, so they fall back to the active one, as inline edit does.
                policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(activePolicyID)}`],
                reports: withSnapshotReports(allReports, groupSnapshotData),
                transactions: withSnapshotTransactions(allTransactions, groupSnapshotData),
                reportActions: withSnapshotReportActions(allReportActions, groupSnapshotData),
                policyCategories,
                policyTags,
                policyTagsLoadingStates,
                violations,
                reportNameValuePairs,
                hash: snapshotHash,
                allPolicies: policies,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                delegateAccountID,
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                personalDetailsList: getAllPersonalDetails(),
                getCurrencyDecimals,
                getCurrencySymbol,
                rules,
                isVendorMatchingBetaEnabled,
            });
            updatedTransactionIDs.push(...groupUpdatedTransactionIDs);
        }
        return {updatedTransactionIDs, missingTransactionIDs};
    };

    return async () => {
        if (isSavingRef.current) {
            return;
        }
        isSavingRef.current = true;
        // Blurring runs the focused editor's blur cleanup, which can revert an invalid value, so wait for that write before reading the drafts.
        blurActiveElement();
        let sentTransactionIDs: string[] = [];
        let missingTransactionIDs: string[] = [];
        try {
            await waitForExpenseTableEditDrafts();
            const tableEdit = await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT);
            // A cell changed back to its original leaves an empty row behind.
            const changesByTransactionID = Object.fromEntries(Object.entries(tableEdit?.drafts ?? {}).filter(([, changes]) => Object.keys(changes).length > 0));
            if (Object.keys(changesByTransactionID).length > 0) {
                const result = await commit(changesByTransactionID, tableEdit?.snapshotHashes);
                missingTransactionIDs = result.missingTransactionIDs;
                const missing = new Set(missingTransactionIDs);
                sentTransactionIDs = Object.keys(changesByTransactionID).filter((transactionID) => !missing.has(transactionID));
                // Only the expenses that were sent count. One whose draft matches its current value sends nothing.
                const expenseCount = result.updatedTransactionIDs.length;
                if (expenseCount > 0) {
                    Growl.success({bodyText: translate('tableEditMode.expensesUpdated', {count: expenseCount}), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
                }
            }
        } catch (error) {
            Log.warn('[useSaveExpenseTableEdit] Save failed', {message: String(error)});
            // The drafts stay, so the user can retry.
            Growl.error({bodyText: translate('common.genericErrorMessage'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            return;
        } finally {
            isSavingRef.current = false;
        }
        if (missingTransactionIDs.length > 0) {
            // Their snapshots were evicted from storage. Edit mode stays with only these drafts, so they save once a search loads those expenses again.
            Log.warn('[useSaveExpenseTableEdit] Kept drafts of expenses not found in Onyx', {missingTransactionIDs});
            removeExpenseTableEditDrafts(sentTransactionIDs);
            return;
        }
        exitExpenseTableEdit();
    };
}

export default useSaveExpenseTableEdit;
