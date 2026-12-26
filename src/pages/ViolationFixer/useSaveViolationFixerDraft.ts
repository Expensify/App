/** Saves a violation fixer card's draft as one batched write when the user presses Next or swipes right. */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import usePersonalPolicy from '@hooks/usePersonalPolicy';

import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type ViolationFixerDraft = {
    category?: string;
};

type SaveViolationFixerDraftParams = {
    transaction: OnyxEntry<Transaction>;

    /** The expense report the transaction is on */
    expenseReport: OnyxEntry<Report>;
};

function getTransactionChanges(draft: ViolationFixerDraft): TransactionChanges {
    const changes: TransactionChanges = {};
    if (draft.category !== undefined) {
        changes.category = draft.category;
    }
    return changes;
}

/** Whether the draft holds anything Next would save */
function hasDraftChanges(draft: ViolationFixerDraft, transaction: OnyxEntry<Transaction>): boolean {
    return !!transaction && Object.keys(getTransactionChanges(draft)).length > 0;
}

function useSaveViolationFixerDraft({transaction, expenseReport}: SaveViolationFixerDraftParams) {
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const personalPolicy = usePersonalPolicy();
    const {isBetaEnabledOrUnknown} = usePermissions();

    const saveDraft = async (draft: ViolationFixerDraft) => {
        if (!transaction) {
            return;
        }
        const {transactionID} = transaction;
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${expenseReport?.policyID}` as const;
        const [
            reports,
            transactions,
            reportActions,
            policyCategories,
            policyTags,
            policyTagsLoadingStates,
            violations,
            reportNameValuePairs,
            policies,
            rules,
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        ] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.REPORT,
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            ONYXKEYS.COLLECTION.POLICY,
            ONYXKEYS.COLLECTION.RULE,
        ]);
        const policy = policies?.[policyKey];

        // The batched field edit reads the expense from this collection, which may not hold it yet
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        const pendingTransactions: OnyxCollection<Transaction> = transactions?.[transactionKey] ? transactions : {...transactions, [transactionKey]: transaction};

        const changes = getTransactionChanges(draft);
        if (Object.keys(changes).length > 0) {
            updateMultipleMoneyRequests({
                translate,
                transactionIDs: [transactionID],
                changes,
                policy,
                reports,
                transactions: pendingTransactions,
                reportActions,
                policyCategories,
                policyTags,
                policyTagsLoadingStates,
                violations,
                reportNameValuePairs,
                allPolicies: policies,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                delegateAccountID,
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                personalDetailsList: getAllPersonalDetails(),
                getCurrencyDecimals,
                getCurrencySymbol,
                rules,
                isVendorMatchingBetaEnabled: isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING),
            });
        }
    };

    return saveDraft;
}

export default useSaveViolationFixerDraft;
export {getTransactionChanges, hasDraftChanges};
export type {ViolationFixerDraft};
