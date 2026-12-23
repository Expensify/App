import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {
    canSeedPersonalRuleTax,
    getMerchantRuleDraftFromTransaction,
    getOfferableMerchantRuleSuggestionFields,
    getRuleSuggestionTarget,
    isMerchantRuleSuggestionLive,
} from '@libs/MerchantRuleSuggestionUtils';
import {getMerchant, isExpenseUnreported, isMerchantMissing} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/MerchantRuleForm';
import type {MerchantRuleSuggestion, Policy, PolicyTagLists, Transaction} from '@src/types/onyx';
import type {MerchantRuleSuggestionField} from '@src/types/onyx/MerchantRuleSuggestion';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';
import usePolicyFeatureWriteAccess from './usePolicyFeatureWriteAccess';
import usePolicyForMovingExpenses from './usePolicyForMovingExpenses';
import useReportTransactions from './useReportTransactions';
import useTransactionThreadReportID from './useTransactionThreadReportID';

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

    /** The workspace whose options the edit used, which the rule is pre-seeded from */
    policy: Policy | undefined;

    /** That workspace's tag lists, to tell which parents a selected tag needs */
    policyTags: PolicyTagLists | undefined;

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
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const offeringTransactionID = storedSuggestion?.transactionID;
    const [confirmation] = useOnyx(`${ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION}${getNonEmptyStringOnyxID(offeringTransactionID)}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(offeringTransactionID)}`);
    const {canWrite: canWriteRules} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.RULES);
    const {policyForMovingExpenses} = usePolicyForMovingExpenses();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();

    // The callout belongs on a screen showing the expense itself: its transaction thread, or a report holding only
    // that expense. A report listing several shows no expense detail, and neither does one holding a single expense
    // that the user switched to the table view. Asking the report what it holds beats trusting whichever report was
    // in scope during the edit.
    const reportTransactions = useReportTransactions(reportID);
    const {isSingleExpenseTableView} = useTransactionThreadReportID(reportID);
    const isOneExpenseReportForSuggestion = !isSingleExpenseTableView && reportTransactions.length === 1 && reportTransactions.at(0)?.transactionID === offeringTransactionID;
    const suggestionReportID = offeringTransactionID ? storedSuggestion?.reportIDs?.[offeringTransactionID] : undefined;
    const isHostingReport = !!reportID && (reportID === suggestionReportID || isOneExpenseReportForSuggestion);
    const isForThisExpenseView = isMerchantRuleSuggestionLive(storedSuggestion, confirmation) && isHostingReport;
    const ruleTarget = getRuleSuggestionTarget({policy, policyCategories, canWriteRules, currentUserLogin});
    const isPersonalRule = ruleTarget === CONST.MERCHANT_RULE_SUGGESTION_TARGET.PERSONAL;
    const suggestion = isForThisExpenseView && !!ruleTarget ? storedSuggestion : undefined;

    // A tracked expense is on no workspace, so its edits offered the options of the workspace it would move to, the
    // same one its edit pages use.
    const isTrackedExpense = isExpenseUnreported(transaction);
    const draftPolicy = isTrackedExpense ? policyForMovingExpenses : policy;
    const [draftPolicyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(draftPolicy?.id)}`);
    const [isTaxRateSafeForPersonalRule = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => canSeedPersonalRuleTax(transaction, draftPolicy, policies),
    });

    // The personal rule page lists tags from the active workspace only, so a tag from any other workspace would show
    // under the wrong list.
    const tagPolicyID = offeringTransactionID ? storedSuggestion?.tagPolicyIDs?.[offeringTransactionID] : undefined;
    const canSeedTag = !isPersonalRule || (!!tagPolicyID && tagPolicyID === activePolicyID);
    // A tax code picked from another workspace may hold a different rate in the one the draft reads.
    const taxPolicyID = offeringTransactionID ? storedSuggestion?.taxPolicyIDs?.[offeringTransactionID] : undefined;
    const canSeedTax = !isPersonalRule || (!!taxPolicyID && taxPolicyID === draftPolicy?.id && isTaxRateSafeForPersonalRule);
    // An expense moved since the edit, like a tracked expense moved to a workspace, could turn an edit judged for a
    // personal rule into a workspace rule.
    const editLocation = isTrackedExpense ? CONST.REPORT.CHAT_TYPE.SELF_DM : policyID;
    const editedFieldLocations = offeringTransactionID ? storedSuggestion?.editedFieldLocations?.[offeringTransactionID] : undefined;
    const fields = suggestion
        ? getOfferableMerchantRuleSuggestionFields(suggestion, confirmation).filter(
              (field) =>
                  editedFieldLocations?.[field] === editLocation &&
                  (canSeedTag || field !== CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG) &&
                  (canSeedTax || field !== CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX),
          )
        : [];
    const tagLevelPolicyIDs = suggestion && offeringTransactionID ? suggestion.editedTagLevels?.[offeringTransactionID] : undefined;
    const editedTagLevels = tagLevelPolicyIDs ? Object.fromEntries(Object.entries(tagLevelPolicyIDs).map(([level, levelPolicyID]) => [level, levelPolicyID === tagPolicyID])) : undefined;
    // Built here rather than only on press, so an offer that would apply nothing never appears. Clearing a field is
    // still an edit worth recording, but the rule it would make sets that field to empty, which changes nothing.
    const draft = suggestion && transaction ? getMerchantRuleDraftFromTransaction(transaction, fields, draftPolicy, editedTagLevels, draftPolicyTags) : undefined;
    const hasUpdatesToApply = !!draft && Object.keys(draft).some((key) => key !== INPUT_IDS.MERCHANT_TO_MATCH);

    // A rule matches on merchant, so an expense without one (a receipt still scanning) can't seed one. Nor can an
    // offer with nothing recorded, which is how an expense reads once its fields are cleared. A personal rule reads a
    // merchant of `.` as any merchant, so one seeded from it would apply to every expense.
    const isAnyMerchantForPersonalRule = isPersonalRule && getMerchant(transaction) === '.';
    if (!suggestion || !transaction || isMerchantMissing(transaction) || isAnyMerchantForPersonalRule || fields.length === 0 || !hasUpdatesToApply) {
        return {
            suggestion: undefined,
            transactionID: undefined,
            fields: [],
            editedTagLevels: undefined,
            transaction: undefined,
            policy: undefined,
            policyTags: undefined,
            isPersonalRule: false,
        };
    }

    return {suggestion, transactionID: offeringTransactionID, fields, editedTagLevels, transaction, policy: draftPolicy, policyTags: draftPolicyTags, isPersonalRule};
}

export default useMerchantRuleSuggestion;
