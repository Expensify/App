/**
 * Builds the Save of an expense table in edit mode: one UpdateMoneyRequest per expense, carrying every field the row
 * changed. Separate inline writes per field would each build their optimistic data from the same stale expense.
 */
import {useSearchResultsContext} from '@components/Search/SearchContext';
import type {CommitRows} from '@components/TableEdit';

import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {markInFlightSearchRequestsStale} from '@libs/actions/Search';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getExpenseDraftChanges} from '@libs/TableEditExpenseDrafts';

import {withSnapshotReportActions, withSnapshotReports, withSnapshotTransactions} from '@pages/Search/SearchEditMultiple/SearchEditMultipleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import usePermissions from './usePermissions';
import usePersonalPolicy from './usePersonalPolicy';

/** Takes the Search snapshot hash, so the snapshot rows update optimistically too. */
function useExpenseDraftCommitter(hash: number): CommitRows {
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const delegateAccountID = useDelegateAccountID();
    const personalPolicy = usePersonalPolicy();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {currentSearchResults} = useSearchResultsContext();
    const snapshotData = currentSearchResults?.data;

    return async (drafts) => {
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
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the live collections are wanted here, as in SearchEditMultiplePage: the Search snapshot is layered on top explicitly with withSnapshot* below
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

        const changesByTransactionID: Record<string, TransactionChanges> = {};
        for (const [transactionID, fields] of drafts) {
            changesByTransactionID[transactionID] = getExpenseDraftChanges(fields);
        }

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
}

export default useExpenseDraftCommitter;
