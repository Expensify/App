import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getMerchantRuleDraftFromTransaction, getOfferableMerchantRuleSuggestionFields, isMerchantRuleSuggestionLive} from '@libs/MerchantRuleSuggestionUtils';
import {arePolicyRulesEnabled, isControlPolicy, isPolicyAdmin} from '@libs/PolicyUtils';
import {isMerchantMissing} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/MerchantRuleForm';
import type {MerchantRuleSuggestion, Policy, Transaction} from '@src/types/onyx';
import type {MerchantRuleSuggestionField} from '@src/types/onyx/MerchantRuleSuggestion';

import useOnyx from './useOnyx';
import usePolicyFeatureWriteAccess from './usePolicyFeatureWriteAccess';
import useReportTransactions from './useReportTransactions';

type MerchantRuleSuggestionResult = {
    /** The edits that can be turned into a merchant rule, or undefined when no callout should render */
    suggestion: MerchantRuleSuggestion | undefined;

    /** The expense being offered for, which is the one edited most recently */
    transactionID: string | undefined;

    /** The confirmed edits on that expense, which the rule is pre-seeded from */
    fields: MerchantRuleSuggestionField[];

    /** Which levels of a multi-level tag were edited, so untouched levels stay out of the rule */
    editedTagLevels: Record<string, boolean> | undefined;

    /** The edited expense, needed to pre-seed the rule */
    transaction: Transaction | undefined;

    /** The workspace that would own the rule */
    policy: Policy | undefined;

    /** Whether the offer is a personal expense rule, for someone who can't create a workspace rule */
    isPersonalRule: boolean;
};

/**
 * Resolves the "Create a rule" callout: someone just edited a field a rule can govern, and hasn't dismissed the offer
 * for that expense. Those who can write workspace rules are offered a workspace rule, and members a personal one.
 *
 * @param reportID - the report showing the expense: its transaction thread, or a report holding only that expense
 */
function useMerchantRuleSuggestion(reportID: string | undefined, policyID: string | undefined): MerchantRuleSuggestionResult {
    const [storedSuggestion] = useOnyx(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const offeringTransactionID = storedSuggestion?.transactionID;
    const [confirmation] = useOnyx(`${ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION}${getNonEmptyStringOnyxID(offeringTransactionID)}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(offeringTransactionID)}`);
    const {canWrite: canWriteRules} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.RULES);

    // The callout belongs on a screen showing the expense itself: its transaction thread, or a report holding only
    // that expense. A report listing several shows no expense detail. Asking the report what it holds beats trusting
    // whichever report was in scope during the edit.
    const reportTransactions = useReportTransactions(reportID);
    const isOneExpenseReportForSuggestion = reportTransactions.length === 1 && reportTransactions.at(0)?.transactionID === offeringTransactionID;
    const suggestionReportID = offeringTransactionID ? storedSuggestion?.reportIDs?.[offeringTransactionID] : undefined;
    const isHostingReport = !!reportID && (reportID === suggestionReportID || isOneExpenseReportForSuggestion);
    const isForThisExpenseView = isMerchantRuleSuggestionLive(storedSuggestion, confirmation) && isHostingReport;
    // Offer it to exactly who the rule page lets in: write access to Rules on a Control workspace. Admins today, and
    // editors, who can already create the same rule from workspace settings. The rule page is Control-only, so
    // without that check a Collect workspace would be offered a callout that lands on Not Found.
    const canCreateMerchantRule = canWriteRules && isControlPolicy(policy) && arePolicyRulesEnabled(policy, policyCategories);
    // Admins are only ever offered a workspace rule, so on a workspace that can't hold one they see nothing. The
    // personal workspace is the exception, because its owner is also its admin.
    const canCreatePersonalRule = !canCreateMerchantRule && (!isPolicyAdmin(policy) || policy?.type === CONST.POLICY.TYPE.PERSONAL);
    const suggestion = isForThisExpenseView && (canCreateMerchantRule || canCreatePersonalRule) ? storedSuggestion : undefined;

    const fields = suggestion ? getOfferableMerchantRuleSuggestionFields(suggestion, confirmation) : [];
    const editedTagLevels = suggestion && offeringTransactionID ? suggestion.editedTagLevels?.[offeringTransactionID] : undefined;
    // Built here rather than only on press, so an offer that would apply nothing never appears. Clearing a field is
    // still an edit worth recording, but the rule it would make sets that field to empty, which changes nothing.
    const draft = suggestion && transaction ? getMerchantRuleDraftFromTransaction(transaction, fields, policy, editedTagLevels) : undefined;
    const hasUpdatesToApply = !!draft && Object.keys(draft).some((key) => key !== INPUT_IDS.MERCHANT_TO_MATCH);

    // A rule matches on merchant, so an expense without one (a receipt still scanning) can't seed one. Nor can an
    // offer with nothing recorded, which is how an expense reads once its fields are cleared.
    if (!suggestion || !transaction || isMerchantMissing(transaction) || fields.length === 0 || !hasUpdatesToApply) {
        return {suggestion: undefined, transactionID: undefined, fields: [], editedTagLevels: undefined, transaction: undefined, policy: undefined, isPersonalRule: false};
    }

    return {suggestion, transactionID: offeringTransactionID, fields, editedTagLevels, transaction, policy, isPersonalRule: canCreatePersonalRule};
}

export default useMerchantRuleSuggestion;
