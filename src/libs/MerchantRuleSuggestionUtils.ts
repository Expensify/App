import CONST from '@src/CONST';
import type {ExpenseRuleForm, MerchantRuleForm} from '@src/types/form';
import type {MerchantRuleSuggestion, MerchantRuleSuggestionConfirmation, Policy, PolicyCategories, PolicyTagLists, Transaction} from '@src/types/onyx';
import type {MerchantRuleSuggestionField} from '@src/types/onyx/MerchantRuleSuggestion';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Parser from './Parser';
import {arePolicyRulesEnabled, findPolicyTagAtLevel, getTagLists, isControlPolicy, isPolicyAdmin, isPolicyEditor, matchesParentTagPath, resolveCurrentTaxCode} from './PolicyUtils';
import {trimTag} from './TagUtils';
import {getBillable, getCategory, getDescription, getMerchant, getReimbursable, getTag, getTagArrayFromName, getTaxCode, isMerchantMissing} from './TransactionUtils';

type RuleSuggestionTarget = ValueOf<typeof CONST.MERCHANT_RULE_SUGGESTION_TARGET>;

type GetRuleSuggestionTargetParams = {
    /** The workspace the edited expense belongs to */
    policy: OnyxEntry<Policy>;

    /** That workspace's categories, needed to tell whether Rules are reachable at all */
    policyCategories: OnyxEntry<PolicyCategories>;

    /** Whether the user can write the workspace's Rules */
    canWriteRules: boolean;

    /** The user's login, to read their role on a workspace that doesn't carry it yet */
    currentUserLogin: string;
};

/**
 * Which kind of rule an edit on this workspace can be offered as, or undefined when none can.
 */
function getRuleSuggestionTarget({policy, policyCategories, canWriteRules, currentUserLogin}: GetRuleSuggestionTargetParams): RuleSuggestionTarget | undefined {
    // Offer it to exactly who the rule page lets in: write access to Rules on a Control workspace. Admins today, and
    // editors, who can already create the same rule from workspace settings. The rule page is Control-only, so
    // without that check a Collect workspace would be offered a callout that lands on Not Found.
    if (canWriteRules && isControlPolicy(policy) && arePolicyRulesEnabled(policy, policyCategories)) {
        return CONST.MERCHANT_RULE_SUGGESTION_TARGET.WORKSPACE;
    }

    // Admins and editors are only ever offered a workspace rule, so on a workspace that can't hold one they see
    // nothing. The server doesn't check them for a personal rule they already have. The personal workspace is the
    // exception, because its owner is also its admin.
    if ((!isPolicyAdmin(policy, currentUserLogin) && !isPolicyEditor(policy, currentUserLogin)) || policy?.type === CONST.POLICY.TYPE.PERSONAL) {
        return CONST.MERCHANT_RULE_SUGGESTION_TARGET.PERSONAL;
    }

    return undefined;
}

/**
 * The fields of the offering expense a rule may carry: edited by the user and judged worth a rule by the server.
 *
 * Both halves are needed. An unedited field has nothing to seed from, and an unconfirmed one is an edit nobody
 * repeats, so a rule built from it would impose a one-off on every future expense from the merchant. Taken from the
 * canonical list rather than the records' own keys, so the order is fixed and only known fields reach the draft.
 *
 * Requiring both is also what keeps a verdict that outlives its session inert. The edits are RAM-only, so a stored
 * confirmation with nothing left to answer offers nothing.
 */
function getOfferableMerchantRuleSuggestionFields(suggestion: OnyxEntry<MerchantRuleSuggestion>, confirmation: OnyxEntry<MerchantRuleSuggestionConfirmation>): MerchantRuleSuggestionField[] {
    const transactionID = suggestion?.transactionID;
    if (!transactionID) {
        return [];
    }

    const editedFields = suggestion?.editedFields?.[transactionID];

    return Object.values(CONST.MERCHANT_RULE_SUGGESTION_FIELDS).filter((field) => !!editedFields?.[field] && !!confirmation?.[field]);
}

/**
 * Whether a stored offer still stands: the server judged at least one of its edits worth a rule, and it was not left
 * behind or dismissed this session.
 *
 * An edit is recorded before the server has answered, so a record on its own is not yet an offer. Callers mount the
 * callout on this, and a pending record would spend its entrance animation before there was anything to show.
 */
function isMerchantRuleSuggestionLive(suggestion: OnyxEntry<MerchantRuleSuggestion>, confirmation: OnyxEntry<MerchantRuleSuggestionConfirmation>): boolean {
    const transactionID = suggestion?.transactionID;
    if (!transactionID || suggestion?.retiredTransactionIDs?.[transactionID]) {
        return false;
    }
    if (getOfferableMerchantRuleSuggestionFields(suggestion, confirmation).length === 0) {
        return false;
    }
    return !suggestion?.dismissedTransactionIDs?.includes(transactionID);
}

/**
 * Which levels of a multi-level tag changed. Editing one level of `A:B:C` should seed a rule for that level alone,
 * and the update action only sees the whole joined tag, so the levels are worked out by comparing before with after.
 */
function getChangedTagLevels(previousTag: string, nextTag: string): number[] {
    const previousLevels = getTagArrayFromName(previousTag);
    const nextLevels = getTagArrayFromName(nextTag);
    const changed: number[] = [];

    for (let level = 0; level < Math.max(previousLevels.length, nextLevels.length); level++) {
        if ((previousLevels.at(level) ?? '') === (nextLevels.at(level) ?? '')) {
            continue;
        }
        changed.push(level);
    }

    return changed;
}

/**
 * The tag a rule carries for the edited levels of an expense's tag. A tag that only applies under certain parents
 * keeps the expense's parents, the same check the rule's tag picker makes, so the picker can still select it.
 */
function getRuleTag(tag: string, editedTagLevels: Record<string, boolean>, policyTags: OnyxEntry<PolicyTagLists>): string {
    const tagLevels = getTagArrayFromName(tag);
    const ruleTagLevels = tagLevels.map((level, index) => (editedTagLevels[index] ? level : ''));
    const tagLists = getTagLists(policyTags);

    for (let index = ruleTagLevels.length - 1; index > 0; index--) {
        const tagName = ruleTagLevels.at(index);
        const policyTag = tagName ? findPolicyTagAtLevel(tagLists.find((tagList) => tagList.orderWeight === index)?.tags, tagName, tagLevels.slice(0, index).join(':')) : undefined;
        if (policyTag && !matchesParentTagPath(policyTag, ruleTagLevels.slice(0, index).join(':'))) {
            return trimTag([...tagLevels.slice(0, index), ...ruleTagLevels.slice(index)].join(':'));
        }
    }

    return trimTag(ruleTagLevels.join(':'));
}

/** The expense's tax rate code as the workspace holds it now, since the rate may have been renamed since. */
function getCurrentTransactionTaxCode(transaction: OnyxEntry<Transaction>, policy: OnyxEntry<Policy>): string | undefined {
    const storedTaxCode = getTaxCode(transaction);
    const taxCode = storedTaxCode ? resolveCurrentTaxCode(policy, storedTaxCode) : undefined;
    return taxCode && policy?.taxRates?.taxes?.[taxCode] ? taxCode : undefined;
}

/**
 * Whether a personal rule would apply the expense's own tax rate. A personal rule holds only the code and applies on
 * every workspace, so a code another workspace holds at a different rate would apply that rate there.
 */
function canSeedPersonalRuleTax(transaction: OnyxEntry<Transaction>, policy: OnyxEntry<Policy>, policies: OnyxCollection<Policy>): boolean {
    const taxCode = getCurrentTransactionTaxCode(transaction, policy);
    if (!taxCode) {
        return false;
    }
    const taxValue = policy?.taxRates?.taxes?.[taxCode]?.value;
    return Object.values(policies ?? {}).every((workspace) => {
        const taxRate = workspace?.taxRates?.taxes?.[taxCode];
        return !taxRate || taxRate.value === taxValue;
    });
}

/** The rule draft for one edited field, in the shape the rule form expects. */
function getDraftForField(
    field: MerchantRuleSuggestionField,
    transaction: Transaction,
    policy: OnyxEntry<Policy>,
    editedTagLevels: Record<string, boolean> | undefined,
    policyTags: OnyxEntry<PolicyTagLists>,
): Partial<MerchantRuleForm> {
    switch (field) {
        case CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY: {
            const category = getCategory(transaction);
            return category ? {category} : {};
        }
        case CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG: {
            // Multi-level tags keep their colon-joined form, which the rule form expects too. Levels the user did not
            // edit are blanked, so a rule from one edited level leaves the rest for the matched expense to decide.
            // Without recorded levels, which is any single-level tag, the whole tag is carried over.
            const tag = getTag(transaction);
            if (!editedTagLevels) {
                return tag ? {tag} : {};
            }
            const editedTag = getRuleTag(tag, editedTagLevels, policyTags);
            return editedTag ? {tag: editedTag} : {};
        }
        case CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX: {
            const taxCode = getCurrentTransactionTaxCode(transaction, policy);
            return taxCode ? {tax: taxCode} : {};
        }
        case CONST.MERCHANT_RULE_SUGGESTION_FIELDS.DESCRIPTION: {
            // An expense description is stored as HTML, while the rule form edits markdown
            const description = getDescription(transaction);
            return description ? {comment: Parser.htmlToMarkdown(description)} : {};
        }
        // Use the helpers so an unset value seeds what the expense view shows. Unset `reimbursable` displays as
        // reimbursable, but the raw field would seed "Don't change".
        case CONST.MERCHANT_RULE_SUGGESTION_FIELDS.BILLABLE:
            return {billable: getBillable(transaction)};
        case CONST.MERCHANT_RULE_SUGGESTION_FIELDS.REIMBURSABLE:
            return {reimbursable: getReimbursable(transaction)};
        default:
            return {};
    }
}

/**
 * Builds the draft that pre-seeds the rule flow, carrying every field edited so far. Returns undefined when the
 * expense has no merchant, since a rule cannot match without one.
 */
function getMerchantRuleDraftFromTransaction(
    transaction: OnyxEntry<Transaction>,
    fields: MerchantRuleSuggestionField[],
    policy: OnyxEntry<Policy>,
    editedTagLevels?: Record<string, boolean>,
    policyTags?: OnyxEntry<PolicyTagLists>,
): Partial<MerchantRuleForm> | undefined {
    if (!transaction || isMerchantMissing(transaction)) {
        return undefined;
    }

    // The callout only ever creates a merchant rule, so it names the type itself. Without it the editor bounces to the
    // type chooser, which would drop the user a step back from where the callout promised to take them.
    const draft: Partial<MerchantRuleForm> = {merchantToMatch: getMerchant(transaction)};

    // Each field sets a different property, so edit order does not matter.
    for (const field of fields) {
        Object.assign(draft, getDraftForField(field, transaction, policy, editedTagLevels, policyTags));
    }

    return draft;
}

/**
 * Builds the draft that pre-seeds a personal expense rule. Carries the same fields as the workspace rule, but the
 * personal form stores billable and reimbursable as strings.
 */
function getExpenseRuleDraftFromTransaction(
    transaction: OnyxEntry<Transaction>,
    fields: MerchantRuleSuggestionField[],
    policy: OnyxEntry<Policy>,
    editedTagLevels?: Record<string, boolean>,
    policyTags?: OnyxEntry<PolicyTagLists>,
): Partial<ExpenseRuleForm> | undefined {
    const merchantRuleDraft = getMerchantRuleDraftFromTransaction(transaction, fields, policy, editedTagLevels, policyTags);
    if (!merchantRuleDraft) {
        return undefined;
    }

    const {billable, reimbursable, ...sharedFields} = merchantRuleDraft;
    return {
        ...sharedFields,
        ...(billable === undefined ? {} : {billable: billable ? 'true' : 'false'}),
        ...(reimbursable === undefined ? {} : {reimbursable: reimbursable ? 'true' : 'false'}),
    };
}

export {
    canSeedPersonalRuleTax,
    getChangedTagLevels,
    getExpenseRuleDraftFromTransaction,
    getMerchantRuleDraftFromTransaction,
    getOfferableMerchantRuleSuggestionFields,
    getRuleSuggestionTarget,
    isMerchantRuleSuggestionLive,
};
