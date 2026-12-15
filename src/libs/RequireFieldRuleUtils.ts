/**
 * Readers for the field requirement rules in the `rules_` collection, which are what the category settings used to
 * keep on `policyCategories_` as `areCommentsRequired`, `areAttendeesRequired`, `maxAmountNoReceipt` and
 * `maxAmountNoItemizedReceipt`.
 *
 * Each requirement is its own rule carrying a single `RequireField` action, so one category requiring a
 * description and a receipt over $25 is two rules rather than one.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {RequireFieldAction, RequireFieldActionField, RequireFieldRule} from '@src/types/onyx/RequireFieldRules';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection} from 'react-native-onyx';

import type {RuleAction, RuleActionsByIndex} from './RuleUtils';

import {convertToBackendAmount} from './CurrencyUtils';
import {fromIndexMap, getRuleFilterLeaves, isRequireFieldRule} from './RuleUtils';
import {parseAmountFilterValue} from './SearchAmountFilterUtils';

type RequireFieldRuleWithID = {
    /** The rule's ID, i.e. the `rules_` key suffix */
    ruleID: string;

    /** The rule itself, narrowed to the field requirement shape by `getPolicyRequireFieldRules` */
    rule: Rule & RequireFieldRule;
};

type RequireFieldRuleCategoryGroup = {
    /** The category the rules apply to, or an empty string for rules that name no category */
    categoryName: string;

    /** Every field requirement rule that applies to the category */
    rules: RequireFieldRuleWithID[];
};

const CONDITION = {
    CATEGORY: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
    AMOUNT: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
} as const;

/**
 * Returns the policy's field requirement rules, with each rule's ID parsed out of its Onyx key.
 *
 * The order is whatever the collection holds. Requirements add up rather than write over one another, so unlike an
 * expense default there is no last-one-wins to put them in.
 *
 * A rule deleted offline sticks around until the request goes through. `shouldExcludeRulesPendingDelete` leaves
 * those out, for callers that would otherwise keep enforcing a requirement that is on its way out.
 */
function getPolicyRequireFieldRules(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined, shouldExcludeRulesPendingDelete = false): RequireFieldRuleWithID[] {
    if (!policyID) {
        return [];
    }

    const rules: RequireFieldRuleWithID[] = [];

    for (const [onyxKey, rule] of Object.entries(rulesCollection ?? {})) {
        if (!rule || rule.scope !== CONST.RULES.SCOPE.POLICY || rule.scopeID !== policyID || !isRequireFieldRule(rule)) {
            continue;
        }
        if (shouldExcludeRulesPendingDelete && rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        rules.push({ruleID: onyxKey.slice(ONYXKEYS.COLLECTION.RULE.length), rule});
    }

    return rules;
}

function isRequireFieldAction(action: RuleAction | undefined): action is RequireFieldAction {
    return action?.name === CONST.RULES.ACTIONS.REQUIRE_FIELD;
}

/** The `RequireField` actions a rule carries. The spec gives a rule one action, so this is normally a single entry. */
function getRequireFieldRuleActions(rule: Rule | RequireFieldRule | undefined): RequireFieldAction[] {
    const actions: RuleActionsByIndex | undefined = rule?.actions;

    return fromIndexMap(actions).filter(isRequireFieldAction);
}

/** The fields a rule names, whether it requires them or waives them. */
function getRequireFieldRuleFields(rule: Rule | RequireFieldRule | undefined): RequireFieldActionField[] {
    return getRequireFieldRuleActions(rule).map((action) => action.field);
}

/**
 * The categories a rule applies to, read off every equals comparison on the category in its filter tree.
 *
 * The rules engine reads the values of an equals comparison as a list of alternatives, so a single comparison can
 * name several categories.
 */
function getRequireFieldRuleCategories(rule: Rule | RequireFieldRule | undefined): string[] {
    return getRuleFilterLeaves(rule?.filters)
        .filter((leaf) => leaf.left === CONDITION.CATEGORY && leaf.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO)
        .flatMap((leaf) => [leaf.right].flat())
        .map((value) => String(value));
}

/**
 * The amount a rule starts applying from, in whole cents, or undefined when it applies to every expense.
 *
 * A receipt requirement only takes effect from a threshold upwards, which the rule carries as an amount
 * comparison alongside its category. The engine writes that amount as major units with the policy currency, such
 * as `25.00 USD`, while the category settings this replaces hold whole cents.
 */
function getRequireFieldRuleAmountThreshold(rule: Rule | RequireFieldRule | undefined): number | undefined {
    const amountLeaf = getRuleFilterLeaves(rule?.filters).find((leaf) => leaf.left === CONDITION.AMOUNT);
    const rawValue = [amountLeaf?.right].flat().at(0);
    if (rawValue === undefined) {
        return undefined;
    }

    const {amount, currency} = parseAmountFilterValue(String(rawValue));
    const parsedAmount = Number(amount);
    if (!amount || !Number.isFinite(parsedAmount)) {
        return undefined;
    }

    return currency ? convertToBackendAmount(parsedAmount) : parsedAmount;
}

/**
 * The policy's field requirement rules that apply to a category.
 *
 * A rule that also matches on something else is included, because it applies to the category just as much.
 */
function getCategoryRequireFieldRules(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined, categoryName: string | undefined): RequireFieldRuleWithID[] {
    if (!categoryName) {
        return [];
    }

    return getPolicyRequireFieldRules(rulesCollection, policyID).filter(({rule}) => getRequireFieldRuleCategories(rule).includes(categoryName));
}

/** Whether a category already spells out any field requirement, which is what makes opening it an edit rather than a create. */
function categoryHasAnyRequireFieldRule(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined, categoryName: string | undefined): boolean {
    return getCategoryRequireFieldRules(rulesCollection, policyID, categoryName).length > 0;
}

/**
 * The policy's field requirement rules, grouped by the category they apply to.
 *
 * A category holds a rule per requirement, so grouping is what lets one category read as a single setting. A rule
 * naming several categories belongs to each of them, and one naming none applies to every expense, which groups
 * under an empty category name.
 */
function getRequireFieldRuleCategoryGroups(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined): RequireFieldRuleCategoryGroup[] {
    const groups = new Map<string, RequireFieldRuleWithID[]>();

    for (const ruleWithID of getPolicyRequireFieldRules(rulesCollection, policyID)) {
        const categoryNames = getRequireFieldRuleCategories(ruleWithID.rule);

        for (const categoryName of categoryNames.length > 0 ? categoryNames : ['']) {
            const existingRules = groups.get(categoryName);
            if (existingRules) {
                existingRules.push(ruleWithID);
            } else {
                groups.set(categoryName, [ruleWithID]);
            }
        }
    }

    return [...groups].map(([categoryName, rules]) => ({categoryName, rules}));
}

export {
    categoryHasAnyRequireFieldRule,
    getCategoryRequireFieldRules,
    getPolicyRequireFieldRules,
    getRequireFieldRuleActions,
    getRequireFieldRuleAmountThreshold,
    getRequireFieldRuleCategories,
    getRequireFieldRuleCategoryGroups,
    getRequireFieldRuleFields,
};

export type {RequireFieldRuleCategoryGroup, RequireFieldRuleWithID};
