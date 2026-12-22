import {getRuleSuggestionTarget} from '@libs/MerchantRuleSuggestionUtils';
import {canMemberWrite} from '@libs/PolicyUtils';
import {isCurrentUserSubmitter, isInvoiceReport, isSelfDM} from '@libs/ReportUtils';
import {isDistanceRequest, isMerchantMissing, isPerDiemRequest} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {MerchantRuleSuggestion, Policy, PolicyCategories, Report, Transaction} from '@src/types/onyx';
import type {MerchantRuleSuggestionField} from '@src/types/onyx/MerchantRuleSuggestion';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type TrackMerchantRuleSuggestionParams = {
    /** The edited expense */
    transactionID: string | undefined;

    /** The field that was edited */
    field: MerchantRuleSuggestionField;

    /** The edited expense's transaction thread, where the callout can show */
    reportID: string | undefined;

    /** The workspace that would own the rule */
    policy: OnyxEntry<Policy>;

    /** That workspace's categories, needed to tell whether Rules are reachable at all */
    policyCategories: OnyxEntry<PolicyCategories>;

    /** The edited expense itself, which decides whether a merchant rule could ever match it */
    transaction: OnyxEntry<Transaction>;

    /** The report holding the expense, which is what says the expense is really on this workspace */
    parentReport: OnyxEntry<Report>;

    /** Which levels of a multi-level tag were edited */
    editedTagLevels?: number[];

    /** The editor's login, which decides whether they can write the workspace's Rules */
    currentUserLogin: string;

    /** The editor's account ID, which decides whether the expense is theirs */
    currentUserAccountID: number;
};

/**
 * Records an edit that could become a merchant rule, so the expense can offer to create one.
 *
 * Only the server can tell whether an edit repeats, since it alone sees the user's history, so the record starts
 * unconfirmed and Auth answers it in `suggestNewRuleCreation_<transactionID>`. Recording here rather than waiting
 * keeps the workspace and expense checks at the call site, where the data already is, and lets an edit made offline
 * still offer once its queued write is sent.
 *
 * Edits accumulate per expense until the offer is taken, so one rule can carry category, tag and tax together. Only
 * the most recently edited expense offers. `useMerchantRuleSuggestion` decides who actually sees the callout, and
 * whether it offers a workspace rule or a personal one.
 */
function trackMerchantRuleSuggestion({
    transactionID,
    field,
    reportID,
    policy,
    policyCategories,
    transaction,
    parentReport,
    editedTagLevels,
    currentUserLogin,
    currentUserAccountID,
}: TrackMerchantRuleSuggestionParams) {
    if (!transactionID || !reportID) {
        return;
    }

    // A tracked expense belongs to no workspace yet, so only a personal rule can come from it and the workspace checks
    // below don't apply.
    if (!isSelfDM(parentReport)) {
        // The policy handed in is the one whose fields the editor offered, which is not always the one that owns the
        // expense, and an edit recorded against the wrong workspace would offer a rule there. Invoices are excluded
        // outright, since rules govern expenses.
        if (parentReport?.policyID !== policy?.id || isInvoiceReport(parentReport)) {
            return;
        }

        // An edit that no rule could come from isn't recorded, otherwise one made with Rules off would surface the
        // moment somebody turned Rules on.
        const canWriteRules = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.RULES);
        const ruleTarget = getRuleSuggestionTarget({policy, policyCategories, canWriteRules, currentUserLogin});
        if (!ruleTarget) {
            return;
        }

        // A personal rule only changes the editor's own expenses, so an approver editing someone else's expense would
        // be offered a rule that never applies to it.
        if (ruleTarget === CONST.MERCHANT_RULE_SUGGESTION_TARGET.PERSONAL && !isCurrentUserSubmitter(parentReport, currentUserAccountID)) {
            return;
        }
    }

    // A rule matches on merchant, so an expense that has none, or whose merchant is not the user's to set, can never
    // be matched by the rule this offer would create. Distance and per diem expenses derive their merchant.
    if (isMerchantMissing(transaction) || isDistanceRequest(transaction) || isPerDiemRequest(transaction)) {
        return;
    }

    const editLocation = isSelfDM(parentReport) ? CONST.REPORT.CHAT_TYPE.SELF_DM : policy?.id;

    // Merged rather than set, so dismissals survive and `editedFields` accumulates.
    Onyx.merge(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {
        transactionID,
        reportIDs: {[transactionID]: reportID},
        editedFields: {[transactionID]: {[field]: true}},
        ...(editLocation ? {editedFieldLocations: {[transactionID]: {[field]: editLocation}}} : {}),
        // Keyed by level so editing several levels of one tag accumulates, the same way fields do. Each level keeps the
        // workspace it was picked from, so a level picked from another workspace's tag list doesn't carry into this one.
        ...(editedTagLevels?.length && policy?.id ? {editedTagLevels: {[transactionID]: Object.fromEntries(editedTagLevels.map((level) => [level, policy.id]))}} : {}),
        ...(field === CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG && policy?.id ? {tagPolicyIDs: {[transactionID]: policy.id}} : {}),
        ...(field === CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX && policy?.id ? {taxPolicyIDs: {[transactionID]: policy.id}} : {}),
        // Editing this expense again asks afresh, so whatever became of its last offer is behind it now.
        retiredTransactionIDs: {[transactionID]: null},
        seenInReportID: null,
        seenTransactionID: null,
    });

    // A fresh edit of this field answers to its own response, so an earlier verdict on it must not stand in for one
    // until Auth replaces it. Other fields keep theirs, which is what lets an offer earned on category survive
    // editing the tag.
    Onyx.merge(`${ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION}${transactionID}`, {[field]: false});
}

/**
 * Records what the callout showed and where, which is what makes leaving that report retire the offer.
 *
 * The expense is recorded here rather than looked up on the way out, so a verdict landing for another expense while
 * this callout is on screen cannot redirect the retirement onto an offer nobody has seen.
 *
 * @param reportID - the report hosting the expense detail view the callout appeared on
 * @param transactionID - the expense the callout offered for
 */
function markMerchantRuleSuggestionSeen(reportID: string, transactionID: string) {
    Onyx.merge(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {seenInReportID: reportID, seenTransactionID: transactionID});
}

/**
 * Hides the callout for this expense for the rest of the session. Other expenses still offer, and a new session
 * offers this one again.
 */
function dismissMerchantRuleSuggestion(suggestion: MerchantRuleSuggestion, transactionID: string) {
    Onyx.merge(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {
        dismissedTransactionIDs: [...new Set([...(suggestion.dismissedTransactionIDs ?? []), transactionID])],
        // Cleared so leaving the report does not also retire what the user has already taken away.
        seenInReportID: null,
        seenTransactionID: null,
    });
}

/**
 * Forgets an expense's recorded fields, and the tag levels alongside them, so the next rule starts fresh. Called when
 * the offer is taken.
 */
function clearMerchantRuleSuggestionFields(transactionID: string) {
    Onyx.merge(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {
        editedFields: {[transactionID]: null},
        editedFieldLocations: {[transactionID]: null},
        editedTagLevels: {[transactionID]: null},
        tagPolicyIDs: {[transactionID]: null},
        taxPolicyIDs: {[transactionID]: null},
        reportIDs: {[transactionID]: null},
    });
    Onyx.merge(`${ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION}${transactionID}`, null);
}

/**
 * Ends an expense's offer without silencing the expense. Returning shows nothing, and editing it again offers afresh.
 */
function retireMerchantRuleSuggestion(transactionID: string) {
    Onyx.merge(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {retiredTransactionIDs: {[transactionID]: true}});
}

export {trackMerchantRuleSuggestion, dismissMerchantRuleSuggestion, markMerchantRuleSuggestionSeen, retireMerchantRuleSuggestion, clearMerchantRuleSuggestionFields};
