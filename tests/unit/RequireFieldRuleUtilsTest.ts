import {
    buildRequireFieldRuleOnyxData,
    getCategoryNamesWithRequireFieldRules,
    getCategoryRequireFieldRules,
    getPolicyRequireFieldRules,
    getRequireFieldRuleAmountThreshold,
    getRequireFieldRuleCategories,
    getRequireFieldRuleCategoryGroups,
    getRequireFieldRuleFields,
} from '@libs/RequireFieldRuleUtils';
import type {RequireFieldRuleChange} from '@libs/RequireFieldRuleUtils';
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

        it('accepts a rule whose triggers are not the ones the client writes', () => {
            // Given a requirement the server stores under a different set of triggers, as a migration can
            const rule = asStoredRule(buildRuleWithOverrides({triggers: toIndexMap([TRIGGER.UPDATE_TRANSACTION])}));

            // When the kind of the rule is read
            // Then it is still a field requirement rule, so a trigger change cannot hide a live requirement
            expect(isRequireFieldRule(rule)).toBe(true);
        });

        it('accepts a rule with no triggers at all', () => {
            // Given a requirement stored without triggers
            const rule = asStoredRule(buildRuleWithOverrides({triggers: undefined}));

            // When the kind of the rule is read
            // Then the RequireField action alone decides it
            expect(isRequireFieldRule(rule)).toBe(true);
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

        it('finds a requirement under the name the category was renamed from', () => {
            // Given a requirement on Car, which the admin renamed to Vehicle before the server answered
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};
            const policyCategories = {Vehicle: {name: 'Vehicle', enabled: true, previousCategoryName: 'Car'}};

            // When the renamed category's requirements are read
            // Then the rule still naming the old category comes back, so saving updates it rather than writing a second one
            expect(getCategoryRequireFieldRules(collection, POLICY_ID, 'Vehicle', false, policyCategories).map(({ruleID}) => ruleID)).toEqual(['1']);
        });

        it('leaves the old name alone once a category carries it again', () => {
            // Given a requirement on Car, a category renamed away from Car, and a new category taking that name
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};
            const policyCategories = {
                Car: {name: 'Car', enabled: true},
                Vehicle: {name: 'Vehicle', enabled: true, previousCategoryName: 'Car'},
            };

            // When the renamed category's requirements are read
            // Then it claims nothing, because the rule belongs to the category that holds the name now
            expect(getCategoryRequireFieldRules(collection, POLICY_ID, 'Vehicle', false, policyCategories)).toEqual([]);
            expect(getCategoryRequireFieldRules(collection, POLICY_ID, 'Car', false, policyCategories).map(({ruleID}) => ruleID)).toEqual(['1']);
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

        it('reads a rule against the name a renamed category now carries', () => {
            // Given a requirement on a category the admin renamed, which the rule still names until the server answers
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};
            const policyCategories = {Vehicle: {name: 'Vehicle', enabled: true, previousCategoryName: 'Car'}};

            // When the rules are grouped against the categories the admin sees
            const groups = getRequireFieldRuleCategoryGroups(collection, POLICY_ID, policyCategories);

            // Then the requirement sits under the new name, so its row survives the rename
            expect(groups.map(({categoryName}) => categoryName)).toEqual(['Vehicle']);
            expect(groups.at(0)?.rules.map(({ruleID}) => ruleID)).toEqual(['1']);
        });

        it('leaves a rule alone when a category still carries its name', () => {
            // Given a requirement on Car, and another category that was once called Car before being renamed
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};
            const policyCategories = {
                Car: {name: 'Car', enabled: true},
                Vehicle: {name: 'Vehicle', enabled: true, previousCategoryName: 'Car'},
            };

            // When the rules are grouped
            // Then the live category keeps the requirement rather than the one that took its old name
            expect(getRequireFieldRuleCategoryGroups(collection, POLICY_ID, policyCategories).map(({categoryName}) => categoryName)).toEqual(['Car']);
        });

        it('merges a renamed category into the group its new name already has', () => {
            // Given one requirement naming the old name and another already naming the new one
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT)),
                [`${ONYXKEYS.COLLECTION.RULE}2`]: asStoredRule({...buildCategoryRule(FIELD.ATTENDEES), filters: {left: CATEGORY, operator: EQUAL_TO, right: 'Vehicle'}}),
            };
            const policyCategories = {Vehicle: {name: 'Vehicle', enabled: true, previousCategoryName: 'Car'}};

            // When the rules are grouped
            // Then one row holds both, rather than two rows sharing a name
            const groups = getRequireFieldRuleCategoryGroups(collection, POLICY_ID, policyCategories);
            expect(groups.map(({categoryName}) => categoryName)).toEqual(['Vehicle']);
            expect(groups.at(0)?.rules.map(({ruleID}) => ruleID)).toEqual(['1', '2']);
        });

        it("leaves out another policy's rules", () => {
            // Given a requirement belonging to a different workspace
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT), OTHER_POLICY_ID)};

            // When this policy's rules are grouped
            // Then nothing comes back
            expect(getRequireFieldRuleCategoryGroups(collection, POLICY_ID)).toEqual([]);
        });
    });

    describe('getCategoryNamesWithRequireFieldRules', () => {
        it('names a category that already has a requirement', () => {
            // Given a category carrying one requirement
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};

            // When the categories that already have requirements are collected
            // Then that category is one of them, so a picker can leave it out
            expect([...getCategoryNamesWithRequireFieldRules(collection, POLICY_ID)]).toEqual(['Car']);
        });

        it('leaves out a category whose only requirement is on its way out', () => {
            // Given a category whose requirement the admin cleared while offline
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: {...asStoredRule(buildCategoryRule(FIELD.COMMENT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            };

            // When the categories that already have requirements are collected
            // Then the category is offered again rather than waiting for the delete to reach the server
            expect([...getCategoryNamesWithRequireFieldRules(collection, POLICY_ID)]).toEqual([]);
        });

        it('keeps a category whose other requirement is staying', () => {
            // Given a category clearing one of its two requirements
            const collection = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: {...asStoredRule(buildCategoryRule(FIELD.COMMENT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                [`${ONYXKEYS.COLLECTION.RULE}2`]: asStoredRule(buildCategoryRule(FIELD.ATTENDEES)),
            };

            // When the categories that already have requirements are collected
            // Then it still counts as having one, so opening it stays an edit
            expect([...getCategoryNamesWithRequireFieldRules(collection, POLICY_ID)]).toEqual(['Car']);
        });

        it('names a renamed category under the name the admin sees', () => {
            // Given a requirement still naming what the category was called before the rename reaches the server
            const collection = {[`${ONYXKEYS.COLLECTION.RULE}1`]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};
            const policyCategories = {Vehicle: {name: 'Vehicle', enabled: true, previousCategoryName: 'Car'}};

            // When the categories that already have requirements are collected
            // Then the new name is named, so the picker doesn't offer a category that already has requirements
            expect([...getCategoryNamesWithRequireFieldRules(collection, POLICY_ID, policyCategories)]).toEqual(['Vehicle']);
        });
    });

    describe('buildRequireFieldRuleOnyxData', () => {
        const EXISTING_KEY = `${ONYXKEYS.COLLECTION.RULE}1`;
        const NEW_KEY_PATTERN = new RegExp(`^${ONYXKEYS.COLLECTION.RULE}[0-9]+$`);
        const CREATED = '2026-01-01T00:00:00.000Z';
        const collectionWithComment = {[EXISTING_KEY]: asStoredRule(buildCategoryRule(FIELD.COMMENT))};

        // A created rule carries the time it was written, which has to hold still for the whole rule to be compared.
        beforeAll(() => {
            jest.useFakeTimers().setSystemTime(new Date(CREATED));
        });

        afterAll(() => {
            jest.useRealTimers();
        });

        /** Runs the builder against the Car category, which every fixture in this block matches on. */
        function build(rulesCollection: Record<string, Rule> | undefined, changes: RequireFieldRuleChange[]) {
            return buildRequireFieldRuleOnyxData({rulesCollection, policyID: POLICY_ID, categoryName: 'Car', policyCurrency: CONST.CURRENCY.USD, changes});
        }

        /** The rule the builder is expected to write, spelled out the way the rules engine stores one. */
        function expectedRule(field: RequireFieldRule['actions'][string]['field'], value: boolean, pendingAction: string, filters: RuleFilterNode = categoryFilter) {
            return {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: POLICY_ID,
                created: CREATED,
                triggers: toIndexMap([TRIGGER.CREATE_TRANSACTION, TRIGGER.UPDATE_TRANSACTION]),
                actions: toIndexMap([{name: ACTION.REQUIRE_FIELD, field, value}]),
                filters,
                pendingAction,
                errors: null,
            };
        }

        it('writes an existing requirement back under its own ID', () => {
            // Given a category that already requires a description
            // When the requirement is saved again
            const onyxData = build(collectionWithComment, [{field: FIELD.COMMENT, value: true}]);

            // Then the rule the row is built from is replaced in place, so the row shows the new value while the request is in flight
            expect(onyxData.optimisticData).toEqual([{onyxMethod: 'set', key: EXISTING_KEY, value: expectedRule(FIELD.COMMENT, true, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE)}]);
        });

        it('replaces rather than merges, so a changed field cannot leave the old action behind', () => {
            // Given a category that already requires a description
            // When the requirement is saved
            const onyxData = build(collectionWithComment, [{field: FIELD.COMMENT, value: true}]);

            // Then the write is a set, because merging two actions would leave the category requiring both fields
            expect(onyxData.optimisticData?.at(0)?.onyxMethod).toBe('set');
        });

        it('clears the pending state of an edited rule once the request goes through', () => {
            // Given a category that already requires a description
            // When the requirement is saved
            const onyxData = build(collectionWithComment, [{field: FIELD.COMMENT, value: true}]);

            // Then the rule stays under its own ID and only loses its pending state, since the server knows this ID
            expect(onyxData.successData).toEqual([{onyxMethod: 'merge', key: EXISTING_KEY, value: {pendingAction: null, errors: null}}]);
        });

        it('puts the old rule back when the request fails', () => {
            // Given a category that already requires a description
            // When the save fails
            const onyxData = build(collectionWithComment, [{field: FIELD.COMMENT, value: true}]);

            // Then the rule returns to the body it had before the edit, rather than keeping the value that was refused
            expect(onyxData.failureData).toEqual([
                {
                    onyxMethod: 'set',
                    key: EXISTING_KEY,
                    value: {...asStoredRule(buildCategoryRule(FIELD.COMMENT)), pendingAction: null, errors: expect.anything() as unknown},
                },
            ]);
        });

        it('creates a rule under an ID of its own when the category has none', () => {
            // Given a category with no requirements at all
            // When a description requirement is added
            const onyxData = build({}, [{field: FIELD.COMMENT, value: true}]);

            // Then a rule appears right away, marked as newly added, so the row shows up while offline
            expect(onyxData.optimisticData?.at(0)?.key).toMatch(NEW_KEY_PATTERN);
            expect(onyxData.optimisticData?.at(0)?.value).toEqual(expectedRule(FIELD.COMMENT, true, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD));
        });

        it('drops the ID it made up once the server returns its own', () => {
            // Given a category with no requirements at all
            // When a description requirement is added
            const onyxData = build({}, [{field: FIELD.COMMENT, value: true}]);

            // Then our rule is removed rather than just settled, because the server's copy arrives under a different ID
            const madeUpKey = onyxData.optimisticData?.at(0)?.key;
            expect(onyxData.successData).toEqual([{onyxMethod: 'set', key: madeUpKey, value: null}]);
            expect(onyxData.failureData).toEqual([{onyxMethod: 'set', key: madeUpKey, value: null}]);
        });

        it('marks a cleared requirement for delete and removes it once the request goes through', () => {
            // Given a category that requires a description
            // When the requirement is cleared
            const onyxData = build(collectionWithComment, [{field: FIELD.COMMENT}]);

            // Then the rule is struck through while in flight and gone afterwards
            expect(onyxData.optimisticData).toEqual([{onyxMethod: 'merge', key: EXISTING_KEY, value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null}}]);
            expect(onyxData.successData).toEqual([{onyxMethod: 'set', key: EXISTING_KEY, value: null}]);
        });

        it('writes nothing when clearing a requirement the category never had', () => {
            // Given a category with no requirements
            // When a requirement is cleared anyway, which the save path does for a field the admin never touched
            const onyxData = build({}, [{field: FIELD.RECEIPT}]);

            // Then nothing is written, rather than a rule appearing only to be deleted
            expect(onyxData.optimisticData).toEqual([]);
            expect(onyxData.successData).toEqual([]);
            expect(onyxData.failureData).toEqual([]);
        });

        it('writes the amount the way the rules engine reads it back', () => {
            // Given a category with no requirements
            // When a receipt is required from $25 upwards, which the category settings hold as whole cents
            const onyxData = build({}, [{field: FIELD.RECEIPT, value: true, amountThreshold: 2500}]);

            // Then the rule matches on the category and the amount, written as major units with the workspace currency
            const filters: RuleFilterNode = {left: categoryFilter, operator: AND, right: {left: AMOUNT, operator: GREATER_THAN_OR_EQUAL_TO, right: '25.00 USD'}};
            expect(onyxData.optimisticData?.at(0)?.value).toEqual(expectedRule(FIELD.RECEIPT, true, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, filters));
        });

        it('reads back the threshold it wrote', () => {
            // Given a receipt requirement written from $25 upwards
            const onyxData = build({}, [{field: FIELD.RECEIPT, value: true, amountThreshold: 2500}]);
            const written = buildThresholdRule(FIELD.RECEIPT, '25.00 USD');

            // When the rule is read the way the rows read it
            // Then the same whole cents come back, so the row shows the amount the admin typed
            expect(onyxData.optimisticData?.at(0)?.value).toEqual(expect.objectContaining({filters: written.filters}));
            expect(getRequireFieldRuleAmountThreshold(written)).toBe(2500);
        });

        it('keeps a waive as a rule rather than deleting it', () => {
            // Given a category with no requirements
            // When a receipt is waived, which opts the category out of the workspace requirement
            const onyxData = build({}, [{field: FIELD.RECEIPT, value: false}]);

            // Then a rule is written carrying the waive, since removing it would read as inheriting the default instead
            expect(onyxData.optimisticData?.at(0)?.value).toEqual(expectedRule(FIELD.RECEIPT, false, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD));
        });

        it('handles the two receipt fields in one go', () => {
            // Given a category that requires a description
            // When both receipt fields change together, which is what the coupled command sends
            const onyxData = build(collectionWithComment, [
                {field: FIELD.RECEIPT, value: true, amountThreshold: 0},
                {field: FIELD.ITEMIZED_RECEIPT, value: false},
            ]);

            // Then each field gets its own rule, because a rule carries one requirement
            const zeroFilters: RuleFilterNode = {left: categoryFilter, operator: AND, right: {left: AMOUNT, operator: GREATER_THAN_OR_EQUAL_TO, right: '0.00 USD'}};
            expect(onyxData.optimisticData?.map((update) => update.value)).toEqual([
                expectedRule(FIELD.RECEIPT, true, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, zeroFilters),
                expectedRule(FIELD.ITEMIZED_RECEIPT, false, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD),
            ]);
        });

        it('leaves another field of the same category alone', () => {
            // Given a category that requires a description
            // When only the receipt changes
            const onyxData = build(collectionWithComment, [{field: FIELD.RECEIPT, value: true, amountThreshold: 0}]);

            // Then the description rule is untouched, so saving one setting cannot drop the others
            expect(onyxData.optimisticData?.some((update) => update.key === EXISTING_KEY)).toBe(false);
        });

        it('ignores a rule whose delete is still in flight', () => {
            // Given a description requirement the admin deleted while offline, which sticks around until the request goes through
            const deleting = {[EXISTING_KEY]: {...asStoredRule(buildCategoryRule(FIELD.COMMENT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}};

            // When the same requirement is added again before the delete reaches the server
            const onyxData = build(deleting, [{field: FIELD.COMMENT, value: true}]);

            // Then a new rule is written rather than the deleting one being revived, which the queued delete would take away again
            expect(onyxData.optimisticData?.at(0)?.key).not.toBe(EXISTING_KEY);
            expect(onyxData.optimisticData?.at(0)?.value).toEqual(expectedRule(FIELD.COMMENT, true, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD));
        });

        it('does not delete a rule twice', () => {
            // Given a requirement whose delete is already queued
            const deleting = {[EXISTING_KEY]: {...asStoredRule(buildCategoryRule(FIELD.COMMENT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}};

            // When it is cleared again
            const onyxData = build(deleting, [{field: FIELD.COMMENT}]);

            // Then nothing is written, since the rule is already on its way out
            expect(onyxData.optimisticData).toEqual([]);
        });

        it('keeps writing to a rule the server has not answered for yet, without settling it', () => {
            // Given a requirement added while offline, which sits under an ID we made up until the server answers
            const pendingAdd = {[EXISTING_KEY]: {...asStoredRule(buildCategoryRule(FIELD.RECEIPT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}};

            // When the same requirement is changed again before the first write goes through
            const onyxData = build(pendingAdd, [{field: FIELD.RECEIPT, value: true, amountThreshold: 2500}]);

            // Then the same made-up ID is written to, so the category still reads as one requirement rather than two
            expect(onyxData.optimisticData?.at(0)?.key).toBe(EXISTING_KEY);

            // And it is dropped rather than settled, because the server will answer both writes under its own ID
            expect(onyxData.successData).toEqual([{onyxMethod: 'set', key: EXISTING_KEY, value: null}]);
            expect(onyxData.failureData).toEqual([{onyxMethod: 'set', key: EXISTING_KEY, value: null}]);
        });

        it('leaves a rule the server has not answered for marked as newly added', () => {
            // Given a requirement added while offline
            const pendingAdd = {[EXISTING_KEY]: {...asStoredRule(buildCategoryRule(FIELD.COMMENT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}};

            // When it is written again before the server answers
            const onyxData = build(pendingAdd, [{field: FIELD.COMMENT, value: true}]);

            // Then it still reads as newly added rather than as an edit of something the server holds
            expect(onyxData.optimisticData?.at(0)?.value).toEqual(expectedRule(FIELD.COMMENT, true, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD));
        });

        it('drops rather than restores a cleared rule the server has not answered for', () => {
            // Given a requirement added while offline and cleared again before the server answered
            const pendingAdd = {[EXISTING_KEY]: {...asStoredRule(buildCategoryRule(FIELD.COMMENT)), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}};

            // When the clear fails
            const onyxData = build(pendingAdd, [{field: FIELD.COMMENT}]);

            // Then our made-up rule goes rather than coming back, since the write that created it answers under the server's own ID
            expect(onyxData.failureData).toEqual([{onyxMethod: 'set', key: EXISTING_KEY, value: null}]);
        });

        it('writes nothing for a rule the category shares with another one', () => {
            // Given one rule covering both Car and Travel, which the engine reads as an OR over the two
            const shared = {
                [EXISTING_KEY]: asStoredRule({...buildCategoryRule(FIELD.COMMENT), filters: {left: CATEGORY, operator: EQUAL_TO, right: ['Car', 'Travel']}}),
            };

            // When only Car's requirement is saved
            const onyxData = build(shared, [{field: FIELD.COMMENT, value: true}]);

            // Then nothing is written, since rewriting the rule for Car would take the requirement off Travel, and
            // what the others keep is the server's call
            expect(onyxData.optimisticData).toEqual([]);
            expect(onyxData.successData).toEqual([]);
            expect(onyxData.failureData).toEqual([]);
        });

        it('writes nothing when clearing a requirement the category shares with another one', () => {
            // Given one rule covering both Car and Travel
            const shared = {
                [EXISTING_KEY]: asStoredRule({...buildCategoryRule(FIELD.COMMENT), filters: {left: CATEGORY, operator: EQUAL_TO, right: ['Car', 'Travel']}}),
            };

            // When Car's requirement is cleared
            const onyxData = build(shared, [{field: FIELD.COMMENT}]);

            // Then the rule is left alone, rather than struck through on a category the admin never opened
            expect(onyxData.optimisticData).toEqual([]);
        });

        it('needs no currency for a requirement that applies to every expense', () => {
            // Given a category with no requirements
            // When a description requirement is added without a workspace currency, which carries no amount to spell
            const onyxData = buildRequireFieldRuleOnyxData({rulesCollection: {}, policyID: POLICY_ID, categoryName: 'Car', changes: [{field: FIELD.COMMENT, value: true}]});

            // Then the rule matches on the category alone, rather than needing a currency it would never use
            expect(onyxData.optimisticData?.at(0)?.value).toEqual(expectedRule(FIELD.COMMENT, true, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD));
        });

        it('writes nothing without a workspace', () => {
            // Given a requirement to write
            // When there is no workspace to scope the rule to
            const onyxData = buildRequireFieldRuleOnyxData({
                rulesCollection: collectionWithComment,
                policyID: undefined,
                categoryName: 'Car',
                changes: [{field: FIELD.COMMENT, value: true}],
            });

            // Then nothing is written, rather than a rule landing under an empty scope
            expect(onyxData).toEqual({});
        });
    });
});
