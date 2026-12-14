import {
    getCategoryRequireFieldRules,
    getPolicyRequireFieldRules,
    getRequireFieldRuleAmountThreshold,
    getRequireFieldRuleCategories,
    getRequireFieldRuleCategoryGroups,
    getRequireFieldRuleFields,
} from '@libs/RequireFieldRuleUtils';
import {isApprovalWorkflowRule, isExpenseDefaultRule, isRequireFieldRule, toIndexMap} from '@libs/RuleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Rule} from '@src/types/onyx';
import type {RequireFieldRule} from '@src/types/onyx/RequireFieldRules';
import type {RuleFilterNode} from '@src/types/onyx/RuleFilters';

const {TRIGGERS: TRIGGER, ACTIONS: ACTION} = CONST.RULES;
const {FIELD} = CONST.RULES.REQUIRE_FIELD;
const {EQUAL_TO, AND, GREATER_THAN_OR_EQUAL_TO} = CONST.SEARCH.SYNTAX_OPERATORS;
const CATEGORY = CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY;
const AMOUNT = CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT;

const POLICY_ID = 'ABC123';
const OTHER_POLICY_ID = 'DEF456';

const categoryFilter: RuleFilterNode = {left: CATEGORY, operator: EQUAL_TO, right: 'Car'};

/** The shape the issue spec gives a comment or attendees requirement, which applies to the whole category. */
function buildCategoryRule(field: RequireFieldRule['actions'][string]['field']): RequireFieldRule {
    return {
        triggers: toIndexMap([TRIGGER.CREATE_TRANSACTION, TRIGGER.UPDATE_TRANSACTION]),
        filters: categoryFilter,
        actions: toIndexMap([{name: ACTION.REQUIRE_FIELD, field}]),
    };
}

/** The shape the issue spec gives a receipt requirement, which only applies from a threshold upwards. */
function buildThresholdRule(field: RequireFieldRule['actions'][string]['field'], amount: string): RequireFieldRule {
    return {
        triggers: toIndexMap([TRIGGER.CREATE_TRANSACTION, TRIGGER.UPDATE_TRANSACTION]),
        filters: {left: categoryFilter, operator: AND, right: {left: AMOUNT, operator: GREATER_THAN_OR_EQUAL_TO, right: amount}},
        actions: toIndexMap([{name: ACTION.REQUIRE_FIELD, field}]),
    };
}

/** Builds a rule body no client writes, by overriding one part of a valid one. Rules arrive from the server. */
function buildRuleWithOverrides(overrides: Record<string, unknown>): RequireFieldRule {
    return {...buildCategoryRule(FIELD.COMMENT), ...overrides};
}

/** Wraps a rule body into a collection-shaped rule so the collection helpers can be tested. */
function asStoredRule(body: RequireFieldRule, scopeID = POLICY_ID, scope: Rule['scope'] = CONST.RULES.SCOPE.POLICY): Rule {
    return {...body, scope, scopeID};
}

describe('RequireFieldRuleUtils', () => {
    describe('isRequireFieldRule', () => {
        it('accepts a rule carrying a RequireField action', () => {
            // Given a rule shaped the way the rules engine stores a comment requirement
            const rule = asStoredRule(buildCategoryRule(FIELD.COMMENT));

            // When the kind of the rule is read
            // Then it is a field requirement rule
            expect(isRequireFieldRule(rule)).toBe(true);
        });

        it('accepts a rule with no filters, because a requirement can cover the whole workspace', () => {
            // Given a rule that requires a receipt without matching on anything
            const rule = asStoredRule(buildRuleWithOverrides({filters: undefined}));

            // When the kind of the rule is read
            // Then it is still a field requirement rule, unlike an expense default which has to match on something
            expect(isRequireFieldRule(rule)).toBe(true);
        });

        it('rejects a rule that only fires on report events', () => {
            // Given a rule triggered by a report submission rather than by an expense
            const rule = asStoredRule(buildRuleWithOverrides({triggers: toIndexMap([TRIGGER.REPORT_SUBMIT])}));

            // When the kind of the rule is read
            // Then it is not a field requirement rule, because it never sees a transaction
            expect(isRequireFieldRule(rule)).toBe(false);
        });

        it('does not overlap with the other two rule kinds', () => {
            // Given a field requirement rule
            const rule = asStoredRule(buildCategoryRule(FIELD.RECEIPT));

            // When it is offered to the predicates for the other kinds
            // Then neither claims it, so it cannot be listed or deleted as one of them
            expect(isExpenseDefaultRule(rule)).toBe(false);
            expect(isApprovalWorkflowRule(rule)).toBe(false);
        });

        it('leaves an expense default rule to its own predicate', () => {
            // Given a rule that sets a category rather than requiring a field
            const rule = asStoredRule(buildRuleWithOverrides({actions: toIndexMap([{name: ACTION.SET, field: 'category', value: 'Coffee'}])}));

            // When the kind of the rule is read
            // Then it is an expense default and not a field requirement
            expect(isRequireFieldRule(rule)).toBe(false);
            expect(isExpenseDefaultRule(rule)).toBe(true);
        });
    });

    describe('getPolicyRequireFieldRules', () => {
        it('keeps only the field requirement rules of the given workspace', () => {
            // Given one requirement on this workspace, one on another, and an expense default on this one
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT)),
                [`${ONYXKEYS.COLLECTION.RULE}2`]: asStoredRule(buildCategoryRule(FIELD.ATTENDEES), OTHER_POLICY_ID),
                [`${ONYXKEYS.COLLECTION.RULE}3`]: asStoredRule(buildRuleWithOverrides({actions: toIndexMap([{name: ACTION.SET, field: 'category', value: 'Coffee'}])})),
            };

            // When the workspace's requirements are read
            const rules = getPolicyRequireFieldRules(collection, POLICY_ID);

            // Then only this workspace's requirement comes back, with its ID taken off the Onyx key
            expect(rules).toHaveLength(1);
            expect(rules.at(0)?.ruleID).toBe('1');
        });

        it('keeps a rule pending delete unless the caller asks for it to be left out', () => {
            // Given a requirement deleted while offline, which sticks around until the request goes through
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: {...asStoredRule(buildCategoryRule(FIELD.RECEIPT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            };

            // When the requirements are read both ways
            // Then the default keeps it, so the delete can be shown in flight, and the flag drops it
            expect(getPolicyRequireFieldRules(collection, POLICY_ID)).toHaveLength(1);
            expect(getPolicyRequireFieldRules(collection, POLICY_ID, true)).toHaveLength(0);
        });

        it('returns nothing without a workspace', () => {
            // Given a collection holding a requirement
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};

            // When the requirements are read with no workspace to scope them to
            // Then nothing comes back, rather than another workspace's rules
            expect(getPolicyRequireFieldRules(collection, undefined)).toEqual([]);
        });
    });

    describe('getRequireFieldRuleFields', () => {
        it('reads the field a requirement makes mandatory', () => {
            // Given a rule requiring an itemized receipt
            const rule = asStoredRule(buildThresholdRule(FIELD.ITEMIZED_RECEIPT, '25.00 USD'));

            // When its fields are read
            // Then the itemized receipt comes back, which is the only action the spec gives a rule
            expect(getRequireFieldRuleFields(rule)).toEqual([FIELD.ITEMIZED_RECEIPT]);
        });

        it('ignores actions of another kind', () => {
            // Given a rule that both requires a receipt and sets a category, which only a later client could write
            const rule = asStoredRule(
                buildRuleWithOverrides({
                    actions: toIndexMap([
                        {name: ACTION.SET, field: 'category', value: 'Coffee'},
                        {name: ACTION.REQUIRE_FIELD, field: FIELD.RECEIPT},
                    ]),
                }),
            );

            // When its fields are read
            // Then only the requirement is reported, so a Set action is never read as a field name
            expect(getRequireFieldRuleFields(rule)).toEqual([FIELD.RECEIPT]);
        });
    });

    describe('getRequireFieldRuleCategories', () => {
        it('reads the category off a rule that matches on it alone', () => {
            // Given a comment requirement on the Car category
            const rule = asStoredRule(buildCategoryRule(FIELD.COMMENT));

            // When its categories are read
            // Then the category comes back
            expect(getRequireFieldRuleCategories(rule)).toEqual(['Car']);
        });

        it('reads the category out of a tree that also compares the amount', () => {
            // Given a receipt requirement, which combines the category with a threshold
            const rule = asStoredRule(buildThresholdRule(FIELD.RECEIPT, '25.00 USD'));

            // When its categories are read
            // Then the category still comes back, with the amount comparison ignored
            expect(getRequireFieldRuleCategories(rule)).toEqual(['Car']);
        });

        it('reads every category an equals comparison lists', () => {
            // Given a rule whose category comparison names several categories, which the engine reads as an OR
            const rule = asStoredRule({...buildCategoryRule(FIELD.COMMENT), filters: {left: CATEGORY, operator: EQUAL_TO, right: ['Car', 'Travel']}});

            // When its categories are read
            // Then both come back, so the rule is listed under each one
            expect(getRequireFieldRuleCategories(rule)).toEqual(['Car', 'Travel']);
        });

        it('returns nothing for a rule that matches on no category', () => {
            // Given a requirement that applies to the whole workspace
            const rule = asStoredRule({...buildCategoryRule(FIELD.RECEIPT), filters: {left: AMOUNT, operator: GREATER_THAN_OR_EQUAL_TO, right: '25.00 USD'}});

            // When its categories are read
            // Then nothing comes back, so it is not filed under a category it never named
            expect(getRequireFieldRuleCategories(rule)).toEqual([]);
        });
    });

    describe('getRequireFieldRuleAmountThreshold', () => {
        it('reads major units with a currency as whole cents', () => {
            // Given a receipt requirement from $25.00 upwards, which the engine writes as major units
            const rule = asStoredRule(buildThresholdRule(FIELD.RECEIPT, '25.00 USD'));

            // When its threshold is read
            // Then it comes back in cents, which is what the category settings it replaces hold
            expect(getRequireFieldRuleAmountThreshold(rule)).toBe(2500);
        });

        it('reads a bare value as the cents it already is', () => {
            // Given a threshold written without a currency, which the search syntax stores in cents
            const rule = asStoredRule(buildThresholdRule(FIELD.RECEIPT, '2500'));

            // When its threshold is read
            // Then the value is kept as it stands rather than multiplied a second time
            expect(getRequireFieldRuleAmountThreshold(rule)).toBe(2500);
        });

        it('returns nothing when the rule compares no amount', () => {
            // Given a comment requirement, which applies to every expense in the category
            const rule = asStoredRule(buildCategoryRule(FIELD.COMMENT));

            // When its threshold is read
            // Then nothing comes back, so the requirement is not read as starting at zero
            expect(getRequireFieldRuleAmountThreshold(rule)).toBeUndefined();
        });
    });

    describe('getCategoryRequireFieldRules', () => {
        it('returns every requirement that reaches the category', () => {
            // Given a comment requirement and a receipt threshold on Car, plus one on another category
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT)),
                [`${ONYXKEYS.COLLECTION.RULE}2`]: asStoredRule(buildThresholdRule(FIELD.RECEIPT, '25.00 USD')),
                [`${ONYXKEYS.COLLECTION.RULE}3`]: asStoredRule({...buildCategoryRule(FIELD.COMMENT), filters: {left: CATEGORY, operator: EQUAL_TO, right: 'Travel'}}),
            };

            // When the category's requirements are read
            const rules = getCategoryRequireFieldRules(collection, POLICY_ID, 'Car');

            // Then both of its rules come back, because the spec splits one category's requirements across rules
            expect(rules.map(({ruleID}) => ruleID)).toEqual(['1', '2']);
        });

        it('returns nothing without a category', () => {
            // Given a collection holding a requirement
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};

            // When the requirements are read with no category to scope them to
            // Then nothing comes back
            expect(getCategoryRequireFieldRules(collection, POLICY_ID, undefined)).toEqual([]);
        });
    });
    describe('getRequireFieldRuleCategoryGroups', () => {
        it("puts a category's rules in one group", () => {
            // Given two requirements on one category and one on another, which is how the spec splits them up
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT)),
                [`${ONYXKEYS.COLLECTION.RULE}2`]: asStoredRule(buildCategoryRule(FIELD.ATTENDEES)),
                [`${ONYXKEYS.COLLECTION.RULE}3`]: asStoredRule({...buildCategoryRule(FIELD.COMMENT), filters: {left: CATEGORY, operator: EQUAL_TO, right: 'Travel'}}),
            };

            // When the rules are grouped
            const groups = getRequireFieldRuleCategoryGroups(collection, POLICY_ID);

            // Then each category gets one group holding every requirement that applies to it
            expect(groups.map(({categoryName}) => categoryName)).toEqual(['Car', 'Travel']);
            expect(groups.at(0)?.rules.map(({ruleID}) => ruleID)).toEqual(['1', '2']);
            expect(groups.at(1)?.rules.map(({ruleID}) => ruleID)).toEqual(['3']);
        });

        it('puts a rule naming several categories in each of their groups', () => {
            // Given one rule whose category comparison lists two categories, which the engine reads as alternatives
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule({...buildCategoryRule(FIELD.COMMENT), filters: {left: CATEGORY, operator: EQUAL_TO, right: ['Car', 'Travel']}}),
            };

            // When the rules are grouped
            const groups = getRequireFieldRuleCategoryGroups(collection, POLICY_ID);

            // Then both categories list it, since the requirement applies to each of them
            expect(groups.map(({categoryName}) => categoryName)).toEqual(['Car', 'Travel']);
            expect(groups.every(({rules}) => rules.length === 1)).toBe(true);
        });

        it('groups a rule naming no category under an empty name', () => {
            // Given a requirement with no category comparison, so it applies to every expense on the workspace
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildRuleWithOverrides({filters: {left: AMOUNT, operator: GREATER_THAN_OR_EQUAL_TO, right: '25.00 USD'}})),
            };

            // When the rules are grouped
            // Then it lands under the empty name, which the table uses to leave it out of the per-category rows
            expect(getRequireFieldRuleCategoryGroups(collection, POLICY_ID).map(({categoryName}) => categoryName)).toEqual(['']);
        });

        it("leaves out another policy's rules", () => {
            // Given a requirement belonging to a different workspace
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT), OTHER_POLICY_ID)};

            // When this policy's rules are grouped
            // Then nothing comes back
            expect(getRequireFieldRuleCategoryGroups(collection, POLICY_ID)).toEqual([]);
        });
    });
});
