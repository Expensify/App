import type {LocalizedTranslate} from '@components/LocaleContextProvider';

/**
 * Helpers for the expense default rules stored in the `rules_` collection, which is what the merchant rule
 * editor reads and writes. Converts between the rules engine's filter tree and the flat form the editor
 * uses, and reports the rules the form can't represent so they stay read-only instead of losing data on save.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Rule} from '@src/types/onyx';
import type {ApprovalWorkflowAction} from '@src/types/onyx/ApprovalWorkflowRules';
import type {
    ExpenseDefaultAction,
    ExpenseDefaultActionField,
    ExpenseDefaultActions,
    ExpenseDefaultRule,
    ExpenseDefaultTaxValue,
    ExpenseDefaultTrigger,
    ExpenseDefaultTriggers,
} from '@src/types/onyx/ExpenseDefaultRules';
import type {RuleFilterComparison, RuleFilterNode} from '@src/types/onyx/RuleFilters';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {rand64} from './NumberUtils';
import Parser from './Parser';
import {getMatchableTaxCodes, resolveCurrentTaxCode} from './PolicyUtils/tax';
import {fromIndexMap, getRuleFilterLeaves, isExpenseDefaultRule, isRuleFilterComparison, isRuleFilterNode, toIndexMap} from './RuleUtils';

/** The form shape the merchant rule editor round-trips a rule through. */
type ExpenseDefaultFormValues = {
    /** The merchant string an expense has to match */
    merchantToMatch?: string;

    /** Whether the merchant has to match exactly (`eq`) or partially (`contains`) */
    matchType?: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;

    /** The categories an expense has to be in. The list is matched as an OR, so any one of them matches */
    categoriesToMatch?: string[];

    /** The tags an expense has to carry. The list is matched as an OR, so any one of them matches */
    tagsToMatch?: string[];

    /** The currencies an expense has to be in. The list is matched as an OR, so any one of them matches */
    currenciesToMatch?: string[];

    /** The external IDs of the tax rates an expense has to carry. The list is matched as an OR */
    taxRatesToMatch?: string[];

    /** Whether an expense has to be reimbursable. Left unset, the rule matches either way */
    reimbursableToMatch?: boolean;

    /** Whether an expense has to be billable. Left unset, the rule matches either way */
    billableToMatch?: boolean;

    /** The account IDs of the members whose expenses the rule applies to. The list is matched as an OR */
    submittersToMatch?: string[];

    /** The merchant categories an expense has to fall into. The list is matched as an OR */
    merchantTypesToMatch?: string[];

    /** The date an expense is compared against, as `YYYY-MM-DD` */
    dateToMatch?: string;

    /** Whether the expense date has to fall on (`eq`), before (`lt`) or after (`gt`) `dateToMatch` */
    dateMatchType?: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;

    /** The amount an expense is compared against, as whole cents or as major units with a comparison currency, such as `30.00 USD` */
    amountToMatch?: string;

    /** Whether the expense amount has to equal (`eq`), exceed (`gt`) or stay under (`lt`) `amountToMatch` */
    amountMatchType?: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;

    /** The parts an expense has to carry, such as a receipt or a category. The list is matched as an OR */
    hasToMatch?: string[];

    /** Whether the expense has to carry any one of `hasToMatch` (`eq`) or none of them (`neq`) */
    hasMatchType?: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;

    /** The IDs of the cards an expense has to be paid with. The list is matched as an OR */
    cardsToMatch?: string[];

    /** The merchant the expense is renamed to */
    merchant?: string;

    /** The category set on the expense */
    category?: string;

    /** The tag set on the expense */
    tag?: string;

    /** The external ID of the tax rate set on the expense */
    tax?: string;

    /** The amount set on the expense, as positive whole cents. A form input can only hold a string, and the rule stores the value negated */
    amount?: string;

    /** The external ID of the vendor set on the expense */
    vendorID?: string;

    /** The description set on the expense, as markdown */
    comment?: string;

    /** Whether the expense is reimbursable */
    reimbursable?: boolean;

    /** Whether the expense is billable */
    billable?: boolean;
};

/** A rule from the `rules_` collection together with the ID parsed out of its Onyx key. */
type RuleWithID = {
    /** The rule's ID, i.e. the `rules_` key suffix */
    ruleID: string;

    /** The rule itself, narrowed to the expense default shape by `getPolicyExpenseDefaultRules` */
    rule: Rule & ExpenseDefaultRule;
};

const {FIELD} = CONST.RULES.EXPENSE_DEFAULT;
const {TRIGGERS: TRIGGER, ACTIONS: ACTION} = CONST.RULES;
const {AND, EQUAL_TO, NOT_EQUAL_TO, CONTAINS, GREATER_THAN, LOWER_THAN} = CONST.SEARCH.SYNTAX_OPERATORS;
const {YES, NO} = CONST.SEARCH.BOOLEAN;

/**
 * The expense fields a rule can match on.
 *
 * These are search syntax filter keys, which is what the rules engine's filter tree speaks. They are not the
 * action field names, even where the two happen to spell a field the same way.
 */
const CONDITION = {
    MERCHANT: CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT,
    CATEGORY: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
    TAG: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
    CURRENCY: CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY,
    TAX_RATE: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
    REIMBURSABLE: CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE,
    BILLABLE: CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE,
    SUBMITTER: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
    DATE: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
    AMOUNT: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
    HAS: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
    CARD: CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID,
    // The rules engine matches merchant categories on its own key, which search has no equivalent for.
    MERCHANT_TYPE: 'merchantType',
} as const;

/**
 * The fields a rule can match on, which is what tells a condition the editor sets from one it has no control for.
 *
 * A field outside this set, such as a merchant category code, reaches the client only from somewhere other than
 * the editor, so it is left out of a rule's summary rather than counted as a condition nothing can word or remove.
 */
const CONDITION_FIELDS = new Set<string>(Object.values(CONDITION));

/** Search stores a boolean filter as one of these words rather than as a JSON boolean, and the rule tree follows it. */
const BOOLEAN_CONDITION_VALUES: Record<string, boolean> = {[YES]: true, [NO]: false};

/** The order actions are written in, which fixes the numeric keys a built rule uses. */
const ACTION_FIELD_ORDER = [FIELD.MERCHANT, FIELD.CATEGORY, FIELD.TAG, FIELD.TAX, FIELD.AMOUNT, FIELD.VENDOR_ID, FIELD.COMMENT, FIELD.REIMBURSABLE, FIELD.BILLABLE] as const;

/** Merchant match types the editor can represent. Any other operator on the merchant node makes a rule read-only. */
const SUPPORTED_MERCHANT_MATCH_TYPES = new Set<ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>>([EQUAL_TO, CONTAINS]);

/**
 * Comparisons the editor can represent on the date and the amount, which are the three each picker offers.
 *
 * A range would need two comparisons on the same field, which the one-leaf-per-field rule in
 * `getEditableConditions` rejects, so a stored range stays read-only for now.
 */
const SUPPORTED_COMPARISON_MATCH_TYPES = new Set<ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>>([EQUAL_TO, LOWER_THAN, GREATER_THAN]);

/** The has/doesn't have pair the picker offers, which is all the rules engine needs for a presence check. */
const SUPPORTED_HAS_MATCH_TYPES = new Set<ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>>([EQUAL_TO, NOT_EQUAL_TO]);

/**
 * The parts of an expense the editor can check for.
 *
 * Search also offers the submitted and approved violations, which are left out because a rule runs on
 * `CreateTransaction`, before an expense can carry either. `link` is left out because it only applies to chats.
 */
const HAS_OPTIONS = [CONST.SEARCH.HAS_VALUES.RECEIPT, CONST.SEARCH.HAS_VALUES.ATTACHMENT, CONST.SEARCH.HAS_VALUES.CATEGORY, CONST.SEARCH.HAS_VALUES.TAG] as const;

/**
 * The form key each action field reads back into, which makes reading a rule the mirror of writing one.
 *
 * A field that is absent here has no form input, so a rule setting it is read-only rather than landing in
 * whichever branch happens to catch it.
 */
const STRING_ACTION_FIELD_TO_FORM_KEY = {
    [FIELD.MERCHANT]: 'merchant',
    [FIELD.CATEGORY]: 'category',
    [FIELD.TAG]: 'tag',
    [FIELD.VENDOR_ID]: 'vendorID',
    [FIELD.COMMENT]: 'comment',
} as const satisfies Partial<Record<ExpenseDefaultActionField, keyof ExpenseDefaultFormValues>>;

/** See `STRING_ACTION_FIELD_TO_FORM_KEY`. */
const BOOLEAN_ACTION_FIELD_TO_FORM_KEY = {
    [FIELD.REIMBURSABLE]: 'reimbursable',
    [FIELD.BILLABLE]: 'billable',
} as const satisfies Partial<Record<ExpenseDefaultActionField, keyof ExpenseDefaultFormValues>>;

function isStringActionField(field: ExpenseDefaultActionField): field is keyof typeof STRING_ACTION_FIELD_TO_FORM_KEY {
    return field in STRING_ACTION_FIELD_TO_FORM_KEY;
}

function isBooleanActionField(field: ExpenseDefaultActionField): field is keyof typeof BOOLEAN_ACTION_FIELD_TO_FORM_KEY {
    return field in BOOLEAN_ACTION_FIELD_TO_FORM_KEY;
}

/**
 * The rule format has no notion of an empty value: a field the admin cleared is simply not set.
 *
 * The value is trimmed as well as tested, so a field holding only padding round-trips as unset rather than as
 * whitespace the admin never typed.
 */
function emptyToUndefined(value: string | undefined): string | undefined {
    const trimmed = value?.trim();
    if (!trimmed) {
        return undefined;
    }
    return trimmed;
}

/** Lists a rule's actions keyed by their stringified index. Rules of other kinds (approval workflows) carry actions of a different shape. */
function getRuleActionEntries(rule: Rule | ExpenseDefaultRule | undefined): Array<[string, ExpenseDefaultAction | ApprovalWorkflowAction]> {
    const actions: Record<string, ExpenseDefaultAction | ApprovalWorkflowAction> | undefined = rule?.actions;
    return Object.entries(actions ?? {});
}

/** Lists a rule's actions. See `getRuleActionEntries`. */
function getRuleActions(rule: Rule | ExpenseDefaultRule | undefined): Array<ExpenseDefaultAction | ApprovalWorkflowAction> {
    const actions: Record<string, ExpenseDefaultAction | ApprovalWorkflowAction> | undefined = rule?.actions;
    return fromIndexMap(actions);
}

/** `GetRules` returns every rule the user can see, so callers have to narrow the collection to one policy themselves. */
function isPolicyScopedRule(rule: Rule | undefined, policyID: string | undefined): boolean {
    return !!rule && !!policyID && rule.scope === CONST.RULES.SCOPE.POLICY && rule.scopeID === policyID;
}

/**
 * The order rules are applied in, which the backend decides by `priority` first and the client has to match.
 *
 * A category tax default migrated from the old `policy.rules.expenseRules` carries a priority of 40000 while one
 * written by the merchant rule editor carries 10000, so a migrated rule is applied after a newer rule and writes
 * over it. Rules sharing a priority go oldest first, falling back to the ID for two created in the same moment.
 * Leaving the rules in Onyx key order instead would hand the outcome to whichever one the `GetRules` response
 * happened to list first, which is not an order the client picks or can repeat.
 */
function compareByApplicationOrder({ruleID: ruleIDA, rule: ruleA}: RuleWithID, {ruleID: ruleIDB, rule: ruleB}: RuleWithID): number {
    const priorityA = ruleA.priority ?? CONST.RULES.EXPENSE_DEFAULT.PRIORITY;
    const priorityB = ruleB.priority ?? CONST.RULES.EXPENSE_DEFAULT.PRIORITY;
    if (priorityA !== priorityB) {
        return priorityA - priorityB;
    }

    if (ruleA.created !== ruleB.created) {
        // An age the rule does not carry is not an age that predates anything, so it goes last rather than
        // outranking a rule that does carry one.
        if (!ruleA.created) {
            return 1;
        }
        if (!ruleB.created) {
            return -1;
        }
        return ruleA.created < ruleB.created ? -1 : 1;
    }

    if (ruleIDA === ruleIDB) {
        return 0;
    }

    return ruleIDA < ruleIDB ? -1 : 1;
}

/**
 * Returns the policy's expense default rules, in the order they are applied, with each rule's ID parsed out of
 * its Onyx key.
 *
 * A rule deleted offline sticks around until the request goes through. `shouldExcludeRulesPendingDelete` leaves
 * those out, for callers that would otherwise keep offering a deleted rule.
 */
function getPolicyExpenseDefaultRules(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined, shouldExcludeRulesPendingDelete = false): RuleWithID[] {
    if (!policyID) {
        return [];
    }

    const rules: RuleWithID[] = [];

    for (const [onyxKey, rule] of Object.entries(rulesCollection ?? {})) {
        if (!rule || !isPolicyScopedRule(rule, policyID) || !isExpenseDefaultRule(rule)) {
            continue;
        }
        if (shouldExcludeRulesPendingDelete && rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        rules.push({ruleID: onyxKey.slice(ONYXKEYS.COLLECTION.RULE.length), rule});
    }

    return rules.sort(compareByApplicationOrder);
}

/** Builds the `tax` action value, which carries the rate's name and value alongside its external ID for display. */
function buildTaxActionValue(taxKey: string | undefined, policy: Policy | undefined): ExpenseDefaultTaxValue | undefined {
    if (!taxKey) {
        return undefined;
    }

    // A rate is keyed by its code, so renaming the code leaves a rule setting a key no rate answers to.
    const externalID = resolveCurrentTaxCode(policy, taxKey);
    const tax = policy?.taxRates?.taxes?.[externalID];

    return {
        // field_id_TAX is the name the rules engine gives this key, so it can't follow our casing convention
        // eslint-disable-next-line @typescript-eslint/naming-convention
        field_id_TAX: {
            externalID,
            ...(tax ? {value: tax.value, name: tax.name} : {}),
        },
    };
}

/**
 * Builds the `amount` action value.
 *
 * The rules engine stores an expense amount negated, so $30.00 is saved as -3000. The form holds what the admin
 * typed, and the sign is applied here so only one place knows the convention.
 */
function buildAmountActionValue(amount: string | undefined): number | undefined {
    const amountInCents = Number(amount);
    if (!amount || !Number.isFinite(amountInCents)) {
        return undefined;
    }

    // Zero is a default an admin can set, and negating it would store -0.
    return amountInCents === 0 ? 0 : -Math.abs(amountInCents);
}

/** A merchant rule as this editor builds it, which is the stored shape minus the fields the server fills in. */
type BuiltExpenseDefaultRule = Omit<ExpenseDefaultRule, 'filters'> & {
    /** The conditions the expense has to meet, ANDed together. */
    filters: RuleFilterNode;
};

/** Drops the blanks a multi-select leaves behind, so an emptied picker reads as no condition at all. */
function getNonEmptyValues(values: string[] | undefined): string[] {
    return (values ?? []).map((value) => value.trim()).filter(Boolean);
}

/**
 * Builds the filter tree for a merchant rule, ANDing every condition the form set.
 *
 * The tree is left nested, so three conditions become `and(and(a, b), c)`. Each node only takes two children,
 * and nesting to the left keeps the order the form reads them back in.
 *
 * `policy` is what a tax rate condition is widened against. A caller that only asks whether the form matches on
 * anything can leave it out.
 */
function buildExpenseDefaultFilters(formValues: Partial<ExpenseDefaultFormValues>, policy?: Policy): RuleFilterNode | undefined {
    const comparisons: RuleFilterComparison[] = [];

    const merchantToMatch = formValues.merchantToMatch?.trim();
    if (merchantToMatch) {
        comparisons.push({left: CONDITION.MERCHANT, operator: formValues.matchType ?? CONTAINS, right: merchantToMatch});
    }

    const categoriesToMatch = getNonEmptyValues(formValues.categoriesToMatch);
    if (categoriesToMatch.length > 0) {
        comparisons.push({left: CONDITION.CATEGORY, operator: EQUAL_TO, right: categoriesToMatch});
    }

    const tagsToMatch = getNonEmptyValues(formValues.tagsToMatch);
    if (tagsToMatch.length > 0) {
        comparisons.push({left: CONDITION.TAG, operator: EQUAL_TO, right: tagsToMatch});
    }

    const currenciesToMatch = getNonEmptyValues(formValues.currenciesToMatch);
    if (currenciesToMatch.length > 0) {
        comparisons.push({left: CONDITION.CURRENCY, operator: EQUAL_TO, right: currenciesToMatch});
    }

    const taxRatesToMatch = getNonEmptyValues(formValues.taxRatesToMatch);
    if (taxRatesToMatch.length > 0) {
        const taxCodesToMatch = [...new Set(taxRatesToMatch.flatMap((taxRateKey) => getMatchableTaxCodes(policy, taxRateKey)))];
        comparisons.push({left: CONDITION.TAX_RATE, operator: EQUAL_TO, right: taxCodesToMatch});
    }

    if (formValues.reimbursableToMatch !== undefined) {
        comparisons.push({left: CONDITION.REIMBURSABLE, operator: EQUAL_TO, right: formValues.reimbursableToMatch ? YES : NO});
    }

    if (formValues.billableToMatch !== undefined) {
        comparisons.push({left: CONDITION.BILLABLE, operator: EQUAL_TO, right: formValues.billableToMatch ? YES : NO});
    }

    const submittersToMatch = getNonEmptyValues(formValues.submittersToMatch);
    if (submittersToMatch.length > 0) {
        comparisons.push({left: CONDITION.SUBMITTER, operator: EQUAL_TO, right: submittersToMatch});
    }

    const merchantTypesToMatch = getNonEmptyValues(formValues.merchantTypesToMatch);
    if (merchantTypesToMatch.length > 0) {
        comparisons.push({left: CONDITION.MERCHANT_TYPE, operator: EQUAL_TO, right: merchantTypesToMatch});
    }

    const dateToMatch = formValues.dateToMatch?.trim();
    if (dateToMatch) {
        comparisons.push({left: CONDITION.DATE, operator: formValues.dateMatchType ?? EQUAL_TO, right: dateToMatch});
    }

    const amountToMatch = formValues.amountToMatch?.trim();
    if (amountToMatch) {
        comparisons.push({left: CONDITION.AMOUNT, operator: formValues.amountMatchType ?? EQUAL_TO, right: amountToMatch});
    }

    const hasToMatch = getNonEmptyValues(formValues.hasToMatch);
    if (hasToMatch.length > 0) {
        comparisons.push({left: CONDITION.HAS, operator: formValues.hasMatchType ?? EQUAL_TO, right: hasToMatch});
    }

    const cardsToMatch = getNonEmptyValues(formValues.cardsToMatch);
    if (cardsToMatch.length > 0) {
        comparisons.push({left: CONDITION.CARD, operator: EQUAL_TO, right: cardsToMatch});
    }

    const [firstComparison, ...rest] = comparisons;
    if (!firstComparison) {
        return undefined;
    }

    return rest.reduce<RuleFilterNode>((left, right) => ({operator: AND, left, right}), firstComparison);
}

type MerchantType = ValueOf<typeof CONST.RULES.MERCHANT_TYPE>;

const MERCHANT_TYPES: MerchantType[] = Object.values(CONST.RULES.MERCHANT_TYPE);

function isMerchantType(value: string): value is MerchantType {
    return MERCHANT_TYPES.some((merchantType) => merchantType === value);
}

/** A merchant type's label, falling back to the raw value so a type the app doesn't know yet still shows. */
function getMerchantTypeLabel(merchantType: string, translate: LocalizedTranslate): string {
    return isMerchantType(merchantType) ? translate(`workspace.rules.merchantRules.merchantTypes.${merchantType}`) : merchantType;
}

/** Whether the form matches on anything. A rule with no conditions would apply to every expense, and the API rejects it. */
function hasExpenseDefaultConditions(formValues: Partial<ExpenseDefaultFormValues>): boolean {
    return !!buildExpenseDefaultFilters(formValues);
}

/** A card expense takes its amount from the card, so a rule cannot both match on a card and set an amount. */
function hasCardAndAmountConflict(cardsToMatch: string[] | undefined, amount: string | undefined): boolean {
    return !!cardsToMatch?.length && !!amount;
}

/** Compares two multi-select conditions, which are ORed lists rather than ordered ones. */
function haveSameConditionValues(first: string[] | undefined, second: string[] | undefined): boolean {
    const sortedFirst = getNonEmptyValues(first).sort();
    const sortedSecond = getNonEmptyValues(second).sort();

    return sortedFirst.length === sortedSecond.length && sortedFirst.every((value, index) => value === sortedSecond.at(index));
}

/** Compares a comparison condition, whose match type only tells two rules apart when they both carry a value. */
function haveSameComparisonCondition(
    first: Partial<ExpenseDefaultFormValues>,
    second: Partial<ExpenseDefaultFormValues>,
    valueKey: 'dateToMatch' | 'amountToMatch',
    matchTypeKey: 'dateMatchType' | 'amountMatchType',
): boolean {
    const firstValue = first[valueKey]?.trim() ?? '';
    const secondValue = second[valueKey]?.trim() ?? '';

    if (firstValue !== secondValue) {
        return false;
    }

    return !firstValue || (first[matchTypeKey] ?? EQUAL_TO) === (second[matchTypeKey] ?? EQUAL_TO);
}

/** Compares the has condition, whose match type only tells two rules apart when they both check for something. */
function haveSameHasCondition(first: Partial<ExpenseDefaultFormValues>, second: Partial<ExpenseDefaultFormValues>): boolean {
    if (!haveSameConditionValues(first.hasToMatch, second.hasToMatch)) {
        return false;
    }

    return getNonEmptyValues(first.hasToMatch).length === 0 || (first.hasMatchType ?? EQUAL_TO) === (second.hasMatchType ?? EQUAL_TO);
}

/** Whether two rules match on the same expenses, which is what makes one a duplicate of the other. */
function haveSameConditions(first: Partial<ExpenseDefaultFormValues>, second: Partial<ExpenseDefaultFormValues>): boolean {
    const firstMerchant = first.merchantToMatch?.trim().toLowerCase() ?? '';
    const secondMerchant = second.merchantToMatch?.trim().toLowerCase() ?? '';

    if (firstMerchant !== secondMerchant) {
        return false;
    }

    // The match type only tells two rules apart when they both match on a merchant.
    if (firstMerchant && (first.matchType ?? CONTAINS) !== (second.matchType ?? CONTAINS)) {
        return false;
    }

    return (
        haveSameConditionValues(first.categoriesToMatch, second.categoriesToMatch) &&
        haveSameConditionValues(first.tagsToMatch, second.tagsToMatch) &&
        haveSameConditionValues(first.currenciesToMatch, second.currenciesToMatch) &&
        haveSameConditionValues(first.taxRatesToMatch, second.taxRatesToMatch) &&
        first.reimbursableToMatch === second.reimbursableToMatch &&
        first.billableToMatch === second.billableToMatch &&
        haveSameConditionValues(first.submittersToMatch, second.submittersToMatch) &&
        haveSameConditionValues(first.merchantTypesToMatch, second.merchantTypesToMatch) &&
        haveSameComparisonCondition(first, second, 'dateToMatch', 'dateMatchType') &&
        haveSameComparisonCondition(first, second, 'amountToMatch', 'amountMatchType') &&
        haveSameHasCondition(first, second) &&
        haveSameConditionValues(first.cardsToMatch, second.cardsToMatch)
    );
}

/** Builds the `Set` actions for a merchant rule, keyed by a stringified index in a fixed field order. */
function buildExpenseDefaultActions(formValues: Partial<ExpenseDefaultFormValues>, policy: Policy | undefined): ExpenseDefaultActions {
    const comment = emptyToUndefined(formValues.comment);
    const valuesByField: Partial<Record<ExpenseDefaultActionField, ExpenseDefaultAction['value'] | undefined>> = {
        [FIELD.MERCHANT]: emptyToUndefined(formValues.merchant),
        [FIELD.CATEGORY]: emptyToUndefined(formValues.category),
        [FIELD.TAG]: emptyToUndefined(formValues.tag),
        [FIELD.TAX]: buildTaxActionValue(formValues.tax, policy),
        [FIELD.AMOUNT]: buildAmountActionValue(formValues.amount),
        [FIELD.VENDOR_ID]: emptyToUndefined(formValues.vendorID),
        [FIELD.COMMENT]: comment ? Parser.replace(comment) : undefined,
        [FIELD.REIMBURSABLE]: formValues.reimbursable,
        [FIELD.BILLABLE]: formValues.billable,
    };

    const actions: ExpenseDefaultAction[] = [];

    for (const field of ACTION_FIELD_ORDER) {
        const value = valuesByField[field];
        if (value === undefined) {
            continue;
        }
        actions.push({name: ACTION.SET, field, value});
    }

    return toIndexMap(actions);
}

/**
 * Builds the rules engine body for a merchant rule. It is what the `rules_` collection stores and what is sent
 * as the `value` param of `SetRule`.
 * Returns undefined when the form has nothing to match on or nothing to set, which the API rejects.
 */
function buildExpenseDefaultRule(formValues: Partial<ExpenseDefaultFormValues>, policy: Policy | undefined, existingTriggers?: Rule['triggers']): BuiltExpenseDefaultRule | undefined {
    const filters = buildExpenseDefaultFilters(formValues, policy);
    const actions = buildExpenseDefaultActions(formValues, policy);

    if (!filters || Object.keys(actions).length === 0) {
        return undefined;
    }

    // The form has no input for which events a rule fires on, so an edit hands back the triggers the rule already
    // carries rather than rebuilding them and dropping any the editor does not offer.
    const triggers: ExpenseDefaultTriggers = getEditableTriggers(existingTriggers) ?? toIndexMap([TRIGGER.CREATE_TRANSACTION, TRIGGER.UPDATE_TRANSACTION]);

    return {triggers, filters, actions};
}

/** A tax action value is the only non-primitive value a `Set` action can carry. */
function isExpenseDefaultTaxValue(value: unknown): value is ExpenseDefaultTaxValue {
    if (!value || typeof value !== 'object' || !('field_id_TAX' in value)) {
        return false;
    }

    const taxField: unknown = value.field_id_TAX;
    return !!taxField && typeof taxField === 'object' && 'externalID' in taxField && typeof taxField.externalID === 'string';
}

function isExpenseDefaultTrigger(trigger: string): trigger is ExpenseDefaultTrigger {
    return trigger === TRIGGER.CREATE_TRANSACTION || trigger === TRIGGER.UPDATE_TRANSACTION;
}

/**
 * The rule's triggers when the editor knows every one of them, otherwise undefined.
 *
 * The form has no trigger input, so it can only save a rule whose triggers it is able to hand back untouched.
 */
function getEditableTriggers(triggers: Rule['triggers'] | undefined): ExpenseDefaultTriggers | undefined {
    const triggerValues = fromIndexMap(triggers);
    const editableTriggers = triggerValues.filter(isExpenseDefaultTrigger);
    if (editableTriggers.length === 0 || editableTriggers.length !== triggerValues.length) {
        return undefined;
    }
    return toIndexMap(editableTriggers);
}

/** The conditions the editor renders, read back off a rule's filter tree. */
type EditableConditions = Pick<
    ExpenseDefaultFormValues,
    | 'matchType'
    | 'merchantToMatch'
    | 'categoriesToMatch'
    | 'tagsToMatch'
    | 'currenciesToMatch'
    | 'taxRatesToMatch'
    | 'reimbursableToMatch'
    | 'billableToMatch'
    | 'submittersToMatch'
    | 'merchantTypesToMatch'
    | 'dateToMatch'
    | 'dateMatchType'
    | 'amountToMatch'
    | 'amountMatchType'
    | 'hasToMatch'
    | 'hasMatchType'
    | 'cardsToMatch'
>;

/**
 * Reads one leaf comparison into the conditions it sets.
 *
 * Returns undefined when the form can't represent the leaf, which makes the whole rule read-only.
 */
function getConditionFromLeaf(leaf: RuleFilterComparison, policy: Policy | undefined): EditableConditions | undefined {
    // The backend ORs a list of values together, and stores a single value unwrapped.
    const values: string[] = [];
    for (const value of [leaf.right].flat()) {
        if (typeof value !== 'string' || !value) {
            return undefined;
        }
        values.push(value);
    }

    if (values.length === 0) {
        return undefined;
    }

    if (leaf.left === CONDITION.MERCHANT) {
        const merchantToMatch = values.at(0);
        // The form has a single merchant input, so only one value round-trips.
        if (values.length !== 1 || !merchantToMatch || !SUPPORTED_MERCHANT_MATCH_TYPES.has(leaf.operator)) {
            return undefined;
        }
        return {merchantToMatch, matchType: leaf.operator};
    }

    if (leaf.left === CONDITION.DATE) {
        const dateToMatch = values.at(0);
        // The form has a single date input, so only one value round-trips.
        if (values.length !== 1 || !dateToMatch || !SUPPORTED_COMPARISON_MATCH_TYPES.has(leaf.operator)) {
            return undefined;
        }
        return {dateToMatch, dateMatchType: leaf.operator};
    }

    if (leaf.left === CONDITION.AMOUNT) {
        const amountToMatch = values.at(0);
        // The form has a single amount input, so only one value round-trips.
        if (values.length !== 1 || !amountToMatch || !SUPPORTED_COMPARISON_MATCH_TYPES.has(leaf.operator)) {
            return undefined;
        }
        return {amountToMatch, amountMatchType: leaf.operator};
    }

    if (leaf.left === CONDITION.HAS) {
        if (values.length === 0 || !SUPPORTED_HAS_MATCH_TYPES.has(leaf.operator)) {
            return undefined;
        }
        return {hasToMatch: values, hasMatchType: leaf.operator};
    }

    if (leaf.left === CONDITION.CARD && leaf.operator === EQUAL_TO) {
        return {cardsToMatch: values};
    }

    if (leaf.operator !== EQUAL_TO) {
        return undefined;
    }

    if (leaf.left === CONDITION.CATEGORY) {
        return {categoriesToMatch: values};
    }

    if (leaf.left === CONDITION.TAG) {
        return {tagsToMatch: values};
    }

    if (leaf.left === CONDITION.CURRENCY) {
        return {currenciesToMatch: values};
    }

    if (leaf.left === CONDITION.TAX_RATE) {
        // A rule matches on every code its rate has answered to, which is one condition the editor shows as one
        // rate rather than as a row per code. The code the rule carries is the one kept, so a rename that rolls
        // back while the editor is open leaves the draft on a code the policy still has.
        const seenTaxRates = new Set<string>();
        const taxRatesToMatch = values.filter((value) => {
            const currentTaxCode = resolveCurrentTaxCode(policy, value);
            if (seenTaxRates.has(currentTaxCode)) {
                return false;
            }
            seenTaxRates.add(currentTaxCode);
            return true;
        });
        return {taxRatesToMatch};
    }

    if (leaf.left === CONDITION.SUBMITTER) {
        return {submittersToMatch: values};
    }

    if (leaf.left === CONDITION.MERCHANT_TYPE) {
        return {merchantTypesToMatch: values};
    }

    if (leaf.left === CONDITION.REIMBURSABLE || leaf.left === CONDITION.BILLABLE) {
        const booleanValue = values.length === 1 ? BOOLEAN_CONDITION_VALUES[values.at(0) ?? ''] : undefined;
        if (booleanValue === undefined) {
            return undefined;
        }
        return leaf.left === CONDITION.REIMBURSABLE ? {reimbursableToMatch: booleanValue} : {billableToMatch: booleanValue};
    }

    return undefined;
}

/** The conditions the editor can show for a rule, or undefined when its filter tree can't be represented. */
function getEditableConditions(filters: RuleFilterNode | undefined, policy: Policy | undefined): EditableConditions | undefined {
    // Rules arrive from the server, so a node can be malformed even though the type says otherwise.
    if (!filters || !isRuleFilterNode(filters)) {
        return undefined;
    }

    if (isRuleFilterComparison(filters)) {
        return getConditionFromLeaf(filters, policy);
    }

    // The form lists conditions that all have to match, so only an `and` tree round-trips.
    if (filters.operator !== AND) {
        return undefined;
    }

    const left = getEditableConditions(filters.left, policy);
    const right = getEditableConditions(filters.right, policy);
    if (!left || !right) {
        return undefined;
    }

    // The form has one input per field, so a field matched on twice would lose a condition on save.
    if (Object.keys(left).some((field) => field in right)) {
        return undefined;
    }

    return {...left, ...right};
}

/**
 * Converts a stored rule back into the values the merchant rule editor renders.
 *
 * Returns undefined when the rule can't be represented by the form, such as a nested filter tree, a filter on a
 * field the form has no input for, an unknown trigger or action, or two actions writing the same field.
 * Callers MUST treat undefined as "show this rule read-only": rendering a partial form and saving it back
 * would silently drop everything the form couldn't represent.
 */
function getExpenseDefaultFormValues(rule: Rule | ExpenseDefaultRule | undefined, policy?: Policy): ExpenseDefaultFormValues | undefined {
    // Every trigger has to be one the editor knows about, otherwise saving the form would drop the rest.
    if (!rule || !getEditableTriggers(rule.triggers)) {
        return undefined;
    }

    const conditions = getEditableConditions(rule.filters, policy);
    if (!conditions) {
        return undefined;
    }

    const formValues: ExpenseDefaultFormValues = {...conditions};

    const actions = getRuleActions(rule);
    if (actions.length === 0) {
        return undefined;
    }

    const seenFields = new Set<ExpenseDefaultActionField>();

    for (const action of actions) {
        // An action the form can't produce - a non-`Set` action, an unknown field, or a second action on a
        // field the form has a single input for - means saving the form would drop it.
        if (!action || action.name !== ACTION.SET || !('field' in action) || !('value' in action) || seenFields.has(action.field)) {
            return undefined;
        }
        seenFields.add(action.field);

        const {field, value} = action;

        if (isStringActionField(field)) {
            if (typeof value !== 'string') {
                return undefined;
            }
            // Descriptions are stored as HTML and edited as markdown. Every other string field is stored as typed.
            formValues[STRING_ACTION_FIELD_TO_FORM_KEY[field]] = field === FIELD.COMMENT ? Parser.htmlToMarkdown(value) : value;
            continue;
        }

        if (isBooleanActionField(field)) {
            if (typeof value !== 'boolean') {
                return undefined;
            }
            formValues[BOOLEAN_ACTION_FIELD_TO_FORM_KEY[field]] = value;
            continue;
        }

        if (field === FIELD.AMOUNT) {
            // A rule setting a credit rather than an expense has no input in the form, so it stays read-only.
            // Zero is not a credit, so it reads back as the amount it is.
            if (typeof value !== 'number' || value > 0) {
                return undefined;
            }
            formValues.amount = String(Math.abs(value));
            continue;
        }

        if (field === FIELD.TAX) {
            if (!isExpenseDefaultTaxValue(value)) {
                return undefined;
            }
            formValues.tax = value.field_id_TAX.externalID;
            continue;
        }

        return undefined;
    }

    return formValues;
}

/** A merchant a rule matches on, with the way it matches, since a rule can match a merchant exactly or by substring. */
type MerchantCondition = {
    /** The merchant text the rule matches against */
    value: string;

    /** Whether the merchant has to match in full rather than only contain the text */
    isExactMatch: boolean;
};

/** A condition on any field other than merchant, category and tag, which the table words from the field itself. */
type OtherCondition = {
    /** The field the rule matches on, which is one of the `CONDITION` keys */
    field: string;

    /** How the field is compared, which tells `greater than` from `equal to` and `has` from `doesn't have` */
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;

    /** The values the field is compared against, matched as an OR */
    values: string[];
};

/** The values a rule matches on, grouped by field. */
type ExpenseDefaultConditionSummary = {
    /** The merchants the rule matches on */
    merchants: MerchantCondition[];

    /** The categories the rule matches on, as they are stored on the policy */
    categories: string[];

    /** The tags the rule matches on, as they are stored on the policy */
    tags: string[];

    /**
     * Every other field the rule matches on, in the order the filter tree holds them.
     *
     * Kept as raw field and values rather than a named property each, so a field added to the editor later reaches
     * the table without this type and its callers having to grow alongside it.
     */
    others: OtherCondition[];
};

/**
 * Groups a rule's conditions by field, for the rules table's condition text and its search tokens.
 *
 * Derived from the filter tree rather than from `getExpenseDefaultFormValues`, so a rule the editor can't
 * represent still shows what it matches and can still be found by it while staying read-only.
 */
function getExpenseDefaultConditionSummary(filters: RuleFilterNode | undefined): ExpenseDefaultConditionSummary {
    const summary: ExpenseDefaultConditionSummary = {merchants: [], categories: [], tags: [], others: []};

    for (const leaf of getRuleFilterLeaves(filters)) {
        const values = [leaf.right].flat().filter((value): value is string => typeof value === 'string');

        if (leaf.left === CONDITION.MERCHANT) {
            summary.merchants.push(...values.map((value) => ({value, isExactMatch: leaf.operator === EQUAL_TO})));
        } else if (leaf.left === CONDITION.CATEGORY) {
            summary.categories.push(...values);
        } else if (leaf.left === CONDITION.TAG) {
            summary.tags.push(...values);
        } else if (values.length > 0 && CONDITION_FIELDS.has(leaf.left)) {
            summary.others.push({field: leaf.left, operator: leaf.operator, values});
        }
    }

    return summary;
}

/**
 * Every expense default the policy has that matches on the given category, which is what category settings lists.
 *
 * A rule that also matches on a merchant or a tag is included, because it applies to the category just as much.
 * The Rules page lists that rule under its own multiple conditions heading, so it is listed in one place there.
 *
 * Rules pending delete are kept, so category settings can strike one through while the delete is in flight.
 */
function getCategoryExpenseDefaultRules(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined, categoryName: string | undefined): RuleWithID[] {
    if (!categoryName) {
        return [];
    }

    return getPolicyExpenseDefaultRules(rulesCollection, policyID).filter(({rule}) => getExpenseDefaultConditionSummary(rule.filters).categories.includes(categoryName));
}

/**
 * The categories a rule matches on when it matches on nothing else, or an empty list when its shape is wider.
 *
 * Reads the condition rather than the summary, which keeps a category's name whatever the operator is. A rule
 * matching on anything else is narrower than the category, and a single leaf is the only shape that matches the
 * category and nothing more. The rules engine reads the values of an equals condition as a list of alternatives,
 * so every category the leaf names is one the rule covers.
 */
function getCategoryOnlyFilterValues(rule: Rule): Array<string | number> {
    const leaves = getRuleFilterLeaves(rule.filters);
    const categoryLeaf = leaves.at(0);
    if (leaves.length !== 1 || categoryLeaf?.left !== CONDITION.CATEGORY || categoryLeaf.operator !== EQUAL_TO) {
        return [];
    }

    return [categoryLeaf.right].flat();
}

/**
 * The tax rate a category's own expense default applies, or undefined when the category has none.
 *
 * Only a rule matching on the category alone counts. A rule that also matches on a merchant or a tag is narrower
 * than the category, so taking its tax here would put that rate on expenses the rule never meant to reach.
 *
 * The engine applies every matching rule in turn and each one writes over what the last left, so where two rules
 * put a tax on the same category the newest is the rate the expense ends up with. Stopping at the first match
 * would predict a rate the server then replaces.
 *
 * A rule pending delete is skipped, so an expense does not pick up a rate that is on its way out.
 */
function getCategoryOnlyExpenseDefaultTaxID(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined, categoryName: string | undefined): string | undefined {
    if (!categoryName) {
        return undefined;
    }

    let appliedTaxID: string | undefined;

    for (const {rule} of getPolicyExpenseDefaultRules(rulesCollection, policyID, true)) {
        if (!getCategoryOnlyFilterValues(rule).includes(categoryName)) {
            continue;
        }

        appliedTaxID = getExpenseDefaultTaxID(rule) ?? appliedTaxID;
    }

    return appliedTaxID;
}

/** Whether the policy has an expense default that puts a tax rate on a category. */
function hasCategoryExpenseDefaultTaxRule(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined): boolean {
    return getPolicyExpenseDefaultRules(rulesCollection, policyID, true).some(({rule}) => getCategoryOnlyFilterValues(rule).length > 0 && !!getExpenseDefaultTaxID(rule));
}

/** The tax rate a rule applies, if it sets one. */
function getExpenseDefaultTaxID(rule: Rule | ExpenseDefaultRule | undefined): string | undefined {
    for (const action of getRuleActions(rule)) {
        if (action?.name === ACTION.SET && 'field' in action && action.field === FIELD.TAX && isExpenseDefaultTaxValue(action.value)) {
            return action.value.field_id_TAX.externalID;
        }
    }

    return undefined;
}

/** A single field a rule sets, normalized for display. */
type ExpenseDefaultRuleSummaryField = {
    /** The expense field being set */
    field: ExpenseDefaultActionField;

    /** The value the field is set to. `comment` is converted back to markdown; `tax` keeps its object shape */
    value: ExpenseDefaultAction['value'];
};

/**
 * Lists the fields a rule sets, in action-key order. Works for any rule, including ones the editor
 * can't open, so the rules list can summarize them without going through the form.
 */
function getExpenseDefaultRuleSummaryFields(rule: Rule | ExpenseDefaultRule | undefined): ExpenseDefaultRuleSummaryField[] {
    // Keys are stringified indexes, so "10" has to sort after "2" rather than before it.
    const sortedEntries = getRuleActionEntries(rule).sort(([leftKey], [rightKey]) => Number(leftKey) - Number(rightKey));

    const summaryFields: ExpenseDefaultRuleSummaryField[] = [];

    for (const [, action] of sortedEntries) {
        if (!action || action.name !== ACTION.SET || !('field' in action) || !('value' in action)) {
            continue;
        }
        summaryFields.push({
            field: action.field,
            value: action.field === FIELD.COMMENT && typeof action.value === 'string' ? Parser.htmlToMarkdown(action.value) : action.value,
        });
    }

    // Read back in the same field order the editor writes, not the order the actions happen to be indexed in.
    // The backend reindexes the actions it stores, so ordering the summary by index reshuffles the text once a
    // save comes back.
    return summaryFields.sort((first, second) => ACTION_FIELD_ORDER.indexOf(first.field) - ACTION_FIELD_ORDER.indexOf(second.field));
}

/**
 * Builds copies of a policy's expense default rules for another policy, as `ruleID -> rule`.
 *
 * Rules live in their own collection and carry the ID of the policy they belong to, so copying a workspace
 * can't reuse the source's rules: each copy is a new rule, with a new ID, scoped to the target policy.
 */
function buildCopiedExpenseDefaultRules(rules: OnyxCollection<Rule> | undefined, sourcePolicyID: string | undefined, targetPolicyID: string): Record<string, Rule> {
    const copiedRules: Record<string, Rule> = {};
    const created = new Date().toISOString();

    for (const {rule} of getPolicyExpenseDefaultRules(rules, sourcePolicyID, true)) {
        copiedRules[rand64()] = {
            triggers: rule.triggers,
            filters: rule.filters,
            actions: rule.actions,
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: targetPolicyID,
            priority: rule.priority ?? CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
            created,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        };
    }

    return copiedRules;
}

/** How many expense default rules the policy has, ignoring ones being deleted. Used by the copy/duplicate feature lists. */
function getExpenseDefaultRuleCount(rules: OnyxCollection<Rule> | undefined, policyID: string | undefined): number {
    return getPolicyExpenseDefaultRules(rules, policyID, true).length;
}

/** Whether any of the policy's expense default rules failed to save. */
function hasExpenseDefaultRuleErrors(rules: OnyxCollection<Rule> | undefined, policyID: string | undefined): boolean {
    return getPolicyExpenseDefaultRules(rules, policyID).some(({rule}) => Object.keys(rule.errors ?? {}).length > 0);
}

/** Whether the merchant rule editor can safely open this rule. See `getExpenseDefaultFormValues`. */
function isEditableExpenseDefaultRule(rule: Rule | ExpenseDefaultRule | undefined): boolean {
    return !!getExpenseDefaultFormValues(rule);
}

/**
 * Whether the merchant rule editor is allowed to open this rule for the given policy.
 *
 * The `rules_` collection holds every kind of rule for every workspace the user can see, so a ruleID from a
 * stale link or a bookmark can resolve to another policy's rule or to an approval workflow. Saving from the
 * editor writes a freshly built merchant rule over that same ruleID, so anything it can't represent has to be
 * refused rather than opened. A rule the form can edit is already an expense default rule, because the form only
 * accepts `CreateTransaction` and `UpdateTransaction` triggers and `Set` actions.
 */
function canEditExpenseDefaultRule(rule: Rule | undefined, policyID: string | undefined): boolean {
    return isPolicyScopedRule(rule, policyID) && isEditableExpenseDefaultRule(rule);
}

export type {ExpenseDefaultFormValues, ExpenseDefaultRuleSummaryField, OtherCondition};
export {
    CONDITION,
    buildCopiedExpenseDefaultRules,
    buildExpenseDefaultFilters,
    buildExpenseDefaultRule,
    getMerchantTypeLabel,
    MERCHANT_TYPES,
    HAS_OPTIONS,
    canEditExpenseDefaultRule,
    getExpenseDefaultTaxID,
    getCategoryExpenseDefaultRules,
    getCategoryOnlyExpenseDefaultTaxID,
    getExpenseDefaultConditionSummary,
    getExpenseDefaultRuleCount,
    getExpenseDefaultRuleSummaryFields,
    getExpenseDefaultFormValues,
    getPolicyExpenseDefaultRules,
    hasCardAndAmountConflict,
    hasExpenseDefaultConditions,
    hasCategoryExpenseDefaultTaxRule,
    hasExpenseDefaultRuleErrors,
    haveSameConditions,
    isEditableExpenseDefaultRule,
    isExpenseDefaultTaxValue,
};
