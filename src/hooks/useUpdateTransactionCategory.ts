import {useSearchQueryContext} from '@components/Search/SearchContext';

import {setMoneyRequestCategory, setDraftHasUserEdits} from '@libs/actions/IOU/MoneyRequest';
import {setDraftSplitTransaction} from '@libs/actions/IOU/Split';
import {updateMoneyRequestCategory} from '@libs/actions/IOU/UpdateMoneyRequest';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {arePolicyRulesEnabled} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';

import useAllTransactionViolations from './useAllTransactionViolations';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import {usePersonalDetail} from './usePersonalDetails';
import useReportTransactions from './useReportTransactions';
import useRulesPrefetch from './useRulesPrefetch';

type UseUpdateTransactionCategoryParams = {
    /** ID of the expense being written to, and of the draft a not-yet-created expense lives in */
    transactionID: string;

    /** Transaction whose category is being written */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** Report the transaction lives on. Required to edit an existing expense's category */
    report: OnyxEntry<OnyxTypes.Report>;

    /** Policy the category belongs to */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Categories configured on `policy`, needed to recompute violations after the write */
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;

    /** Whether an existing expense is being edited rather than a draft being filled in */
    isEditing: boolean;

    /** Whether the expense being edited is a split, which writes to the split draft instead */
    isEditingSplit: boolean;
};

type UseUpdateTransactionCategoryResult = {
    /**
     * Writes `category` to whichever of the three stores backs the expense being edited. Pass `updatedPolicyCategories`
     * when the category was just created or re-enabled, so violations are computed against it rather than the stale list.
     */
    updateCategory: (category: string, updatedPolicyCategories?: OnyxTypes.PolicyCategories) => void;

    /** Whether the write landed on the money request draft rather than a saved expense, for callers that navigate differently for each. */
    isDraftUpdate: boolean;
};

/**
 * Writes a category onto an expense, from wherever it is picked. The three stores an expense can live in (split
 * draft, saved transaction, money request draft) each take a different write, and each needs the same wide set of
 * policy and user data to recompute violations. Both the full-page selector and the anchored dropdown save
 * through here, so a pick in either lands in the same place.
 */
function useUpdateTransactionCategory({
    transactionID,
    transaction,
    report,
    policy,
    policyCategories,
    isEditing,
    isEditingSplit,
}: UseUpdateTransactionCategoryParams): UseUpdateTransactionCategoryResult {
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {translate} = useLocalize();
    const {currentSearchHash} = useSearchQueryContext();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();

    const policyID = policy?.id;

    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [policyRecentlyUsedCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES}${policyID}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const parentReportTransactions = useReportTransactions(parentReport?.reportID);
    const [reportPolicyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(parentReport?.policyID)}`);
    const [iouReportOwnerLogin] = usePersonalDetail(parentReport?.ownerAccountID, loginSelector);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    // A split's category tax is resolved when the category is written, so the rules have to be on their way before
    // the user picks one. Nothing recomputes it afterwards, because a split draft gets no server response.
    useRulesPrefetch(policyID, arePolicyRulesEnabled(policy, policyCategories));
    const allTransactionViolations = useAllTransactionViolations(transactionID);

    const isSplitUpdate = isEditingSplit && !!transaction;
    const isExistingExpenseUpdate = !isSplitUpdate && isEditing && !!transaction && !!report;

    const updateCategory = (category: string, updatedPolicyCategories?: OnyxTypes.PolicyCategories) => {
        if (isSplitUpdate) {
            setDraftSplitTransaction(
                translate,
                transaction.transactionID,
                splitDraftTransaction ?? transaction,
                {category},
                getCurrencyDecimals,
                getCurrencySymbol,
                policy,
                undefined,
                undefined,
                rules,
            );
            return;
        }

        if (isExistingExpenseUpdate) {
            updateMoneyRequestCategory({
                translate,
                isVendorMatchingBetaEnabled: isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING),
                transactionID: transaction.transactionID,
                transaction,
                transactionThreadReport: report,
                parentReport,
                iouReportTransactions: parentReportTransactions,
                iouReportOwnerLogin,
                category,
                policy,
                policyTagList: policyTags,
                policyCategories: updatedPolicyCategories ?? policyCategories,
                policyRecentlyUsedCategories,
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                hash: currentSearchHash,
                delegateAccountID,
                reportPolicyTags,
                isTrackIntentUser,
                violations: allTransactionViolations,
                getCurrencyDecimals,
                getCurrencySymbol,
                rules,
            });
            return;
        }

        setMoneyRequestCategory(transactionID, category, policy);
        setDraftHasUserEdits(transactionID);
    };

    return {updateCategory, isDraftUpdate: !isSplitUpdate && !isExistingExpenseUpdate};
}

export default useUpdateTransactionCategory;
