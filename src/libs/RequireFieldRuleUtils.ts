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
import type {PolicyCategories} from '@src/types/onyx';
import type {OnyxData} from '@src/types/onyx/Request';
import type {RequireFieldAction, RequireFieldActionField, RequireFieldRule} from '@src/types/onyx/RequireFieldRules';
import type Rule from '@src/types/onyx/Rule';
import type {RuleFilterNode} from '@src/types/onyx/RuleFilters';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {RuleAction, RuleActionsByIndex} from './RuleUtils';

import {convertToBackendAmount, convertToFrontendAmountAsString} from './CurrencyUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from './ErrorUtils';
import {rand64} from './NumberUtils';
import {fromIndexMap, getRuleFilterLeaves, isRequireFieldRule, toIndexMap} from './RuleUtils';
import {formatAmountFilterValue, parseAmountFilterValue} from './SearchAmountFilterUtils';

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
 * The names a category's rules can be filed under.
 *
 * A rename only reaches the rule when the server answers, so until then its rules still name what the category was
 * called. The old name is left out once a category carries it again, since those rules belong to that one.
 */
function getCategoryRuleLookupNames(categoryName: string, policyCategories: PolicyCategories | undefined): string[] {
    const previousCategoryName = policyCategories?.[categoryName]?.previousCategoryName;

    if (!previousCategoryName || policyCategories?.[previousCategoryName]) {
        return [categoryName];
    }

    return [categoryName, previousCategoryName];
}

/**
 * The policy's field requirement rules that apply to a category.
 *
 * A rule that also matches on something else is included, because it applies to the category just as much.
 * `shouldExcludeRulesPendingDelete` leaves out a rule whose delete is still in flight, for callers that would
 * otherwise write to a rule the server is about to remove.
 */
function getCategoryRequireFieldRules(
    rulesCollection: OnyxCollection<Rule> | undefined,
    policyID: string | undefined,
    categoryName: string | undefined,
    shouldExcludeRulesPendingDelete = false,
    policyCategories?: PolicyCategories,
): RequireFieldRuleWithID[] {
    if (!categoryName) {
        return [];
    }

    const lookupNames = getCategoryRuleLookupNames(categoryName, policyCategories);

    return getPolicyRequireFieldRules(rulesCollection, policyID, shouldExcludeRulesPendingDelete).filter(({rule}) => {
        const ruleCategoryNames = getRequireFieldRuleCategories(rule);
        return lookupNames.some((lookupName) => ruleCategoryNames.includes(lookupName));
    });
}

/** Where each renamed category went, so a rule still naming the old one can be read against the new one. */
function getRenamedCategoryNameByPreviousName(policyCategories: PolicyCategories | undefined): Map<string, string> {
    const renamedCategoryNameByPreviousName = new Map<string, string>();

    for (const [name, category] of Object.entries(policyCategories ?? {})) {
        if (category.previousCategoryName === undefined || renamedCategoryNameByPreviousName.has(category.previousCategoryName)) {
            continue;
        }
        renamedCategoryNameByPreviousName.set(category.previousCategoryName, name);
    }

    return renamedCategoryNameByPreviousName;
}

/**
 * The policy's field requirement rules, grouped by the category they apply to.
 *
 * A category holds a rule per requirement, so grouping is what lets one category read as a single setting. A rule
 * naming several categories belongs to each of them, and one naming none applies to every expense, which groups
 * under an empty category name.
 */
function getRequireFieldRuleCategoryGroups(
    rulesCollection: OnyxCollection<Rule> | undefined,
    policyID: string | undefined,
    policyCategories?: PolicyCategories,
): RequireFieldRuleCategoryGroup[] {
    const groups = new Map<string, RequireFieldRuleWithID[]>();
    const renamedCategoryNameByPreviousName = getRenamedCategoryNameByPreviousName(policyCategories);

    for (const ruleWithID of getPolicyRequireFieldRules(rulesCollection, policyID)) {
        const categoryNames = getRequireFieldRuleCategories(ruleWithID.rule);

        for (const ruleCategoryName of categoryNames.length > 0 ? categoryNames : ['']) {
            // A rename only reaches the rule once the server answers, so until then the rule still names the category
            // the admin renamed and its row belongs to the name they now see.
            const categoryName = policyCategories?.[ruleCategoryName] ? ruleCategoryName : (renamedCategoryNameByPreviousName.get(ruleCategoryName) ?? ruleCategoryName);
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

/**
 * The categories that already spell out a field requirement, which is what makes opening one an edit rather than a
 * create.
 *
 * Built once so a picker can ask about each of its categories without walking every rule again. A requirement whose
 * delete is still queued is left out, so the category can be picked afresh while the delete is on its way.
 */
function getCategoryNamesWithRequireFieldRules(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined, policyCategories?: PolicyCategories): Set<string> {
    const renamedCategoryNameByPreviousName = getRenamedCategoryNameByPreviousName(policyCategories);
    const categoryNames = new Set<string>();

    for (const {rule} of getPolicyRequireFieldRules(rulesCollection, policyID, true)) {
        for (const ruleCategoryName of getRequireFieldRuleCategories(rule)) {
            categoryNames.add(policyCategories?.[ruleCategoryName] ? ruleCategoryName : (renamedCategoryNameByPreviousName.get(ruleCategoryName) ?? ruleCategoryName));
        }
    }

    return categoryNames;
}

/**
 * A change to one of a category's field requirements, as the legacy per-category commands express it.
 *
 * Leaving `value` out drops the requirement, which is what clearing a setting does.
 */
type RequireFieldRuleChange = {
    /** The expense field whose requirement is changing. */
    field: RequireFieldActionField;

    /** Whether the field becomes required (`true`) or waived (`false`). Omitted to drop the requirement. */
    value?: boolean;

    /** The amount in cents the requirement starts from. Only the receipt fields carry one. */
    amountThreshold?: number;
};

/**
 * The filter tree a field requirement rule carries: the category on its own, or the category and the amount the
 * requirement starts from.
 */
function buildRequireFieldRuleFilters(categoryName: string, amountThreshold: number | undefined, policyCurrency: string | undefined): RuleFilterNode {
    const categoryFilter = {left: CONDITION.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: categoryName};

    if (amountThreshold === undefined) {
        return categoryFilter;
    }

    return {
        left: categoryFilter,
        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
        right: {
            left: CONDITION.AMOUNT,
            operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
            right: formatAmountFilterValue(convertToFrontendAmountAsString(amountThreshold, CONST.DEFAULT_CURRENCY_DECIMALS), policyCurrency),
        },
    };
}

/**
 * The Onyx writes that keep the rules collection in step with a per-category command while it is in flight.
 *
 * The category commands only write `policyCategories_`, so without this the rules the field requirement rows are
 * built from stay at their old values until the server answers, and an offline edit shows nothing at all.
 *
 * A requirement the category does not have yet has no rule to write to, so it goes under an ID of our own. The
 * server assigns its own and returns it on the same response, which is why the success data drops ours rather than
 * clearing its pending state.
 */
function buildRequireFieldRuleOnyxData({
    rulesCollection,
    policyID,
    categoryName,
    policyCurrency,
    policyCategories,
    changes,
}: {
    rulesCollection: OnyxCollection<Rule> | undefined;
    policyID: string | undefined;
    categoryName: string;

    /** Only a threshold needs one, so the fields that apply to every expense leave it out. */
    policyCurrency?: string;

    /** Read so a requirement on a category the admin just renamed is updated rather than written a second time. */
    policyCategories?: PolicyCategories;
    changes: RequireFieldRuleChange[];
}): OnyxData<typeof ONYXKEYS.COLLECTION.RULE> {
    if (!policyID) {
        return {};
    }

    // A rule whose delete is still queued is on its way out, so writing to it would show the requirement coming
    // back and then losing it again once the delete reaches the server.
    const categoryRules = getCategoryRequireFieldRules(rulesCollection, policyID, categoryName, true, policyCategories);
    const onyxData: Required<Pick<OnyxData<typeof ONYXKEYS.COLLECTION.RULE>, 'optimisticData' | 'successData' | 'failureData'>> = {
        optimisticData: [],
        successData: [],
        failureData: [],
    };

    for (const change of changes) {
        const existing = categoryRules.find(({rule}) => getRequireFieldRuleFields(rule).includes(change.field));

        // A rule shared with other categories cannot be rewritten for this one without deciding what the others
        // keep, which is the server's call. Writing nothing leaves the row stale until the response lands, where
        // guessing would change a category the admin never opened.
        if (existing && getRequireFieldRuleCategories(existing.rule).length > 1) {
            continue;
        }

        const existingKey = existing ? (`${ONYXKEYS.COLLECTION.RULE}${existing.ruleID}` as const) : undefined;
        // A rule still pending add was made up by an earlier write of ours that the server has not answered yet, so
        // it holds no ID the server knows. Settling one would write it back after that earlier write removed it.
        const isKnownToServer = !!existing && existing.rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

        if (change.value === undefined) {
            if (!existingKey) {
                continue;
            }

            onyxData.optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key: existingKey, value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null}});
            onyxData.successData.push({onyxMethod: Onyx.METHOD.SET, key: existingKey, value: null});
            onyxData.failureData.push(
                isKnownToServer
                    ? {
                          onyxMethod: Onyx.METHOD.MERGE,
                          key: existingKey,
                          value: {pendingAction: null, errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                      }
                    : {onyxMethod: Onyx.METHOD.SET, key: existingKey, value: null},
            );
            continue;
        }

        const ruleKey = existingKey ?? (`${ONYXKEYS.COLLECTION.RULE}${rand64()}` as const);
        const optimisticRule: Rule = {
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: policyID,
            created: existing?.rule.created ?? new Date().toISOString(),
            triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION, CONST.RULES.TRIGGERS.UPDATE_TRANSACTION]),
            actions: toIndexMap([{name: CONST.RULES.ACTIONS.REQUIRE_FIELD, field: change.field, value: change.value}]),
            filters: buildRequireFieldRuleFilters(categoryName, change.amountThreshold, policyCurrency),
            pendingAction: isKnownToServer ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        };

        // SET rather than MERGE: a requirement that changes field or threshold would otherwise keep the old action alongside the new one.
        onyxData.optimisticData.push({onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: {...optimisticRule, errors: null}});

        if (isKnownToServer && existing) {
            onyxData.successData.push({onyxMethod: Onyx.METHOD.MERGE, key: ruleKey, value: {pendingAction: null, errors: null}});
            onyxData.failureData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: ruleKey,
                value: {...existing.rule, pendingAction: null, errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            });
            continue;
        }

        // The rule the server made is already in the same response under its own ID, and the error belongs on the
        // category the command failed to write, so either way ours has nothing left to show.
        onyxData.successData.push({onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: null});
        onyxData.failureData.push({onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: null});
    }

    return onyxData;
}

export {
    buildRequireFieldRuleOnyxData,
    getCategoryNamesWithRequireFieldRules,
    getCategoryRequireFieldRules,
    getPolicyRequireFieldRules,
    getRequireFieldRuleActions,
    getRequireFieldRuleAmountThreshold,
    getRequireFieldRuleCategories,
    getRequireFieldRuleCategoryGroups,
    getRequireFieldRuleFields,
};

export type {RequireFieldRuleChange, RequireFieldRuleWithID};
