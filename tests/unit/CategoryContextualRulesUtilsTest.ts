import getCategoryContextualRules from '@libs/CategoryContextualRulesUtils';
import {toIndexMap} from '@libs/RuleUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, PolicyCategory, Rule} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {convertToDisplayString, convertToDisplayStringWithoutCurrency, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const policy = {
    ...createRandomPolicy(0),
    id: 'policy123',
    outputCurrency: CONST.CURRENCY.USD,
};

describe('getCategoryContextualRules', () => {
    beforeEach(() => {
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    it('returns an empty list when the category has no Rules Revamp overrides', () => {
        const category: PolicyCategory = {name: 'Travel', enabled: true};

        expect(
            getCategoryContextualRules({
                policy,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            }),
        ).toEqual([]);
    });

    // A field requirement is an ordinary rule matching the category and requiring a field on it.
    const requireDescriptionRule: Rule = {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policy.id,
        triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
        filters: {left: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Travel'},
        actions: toIndexMap([{name: CONST.RULES.ACTIONS.REQUIRE_FIELD, field: CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT}]),
    };
    const requireFieldsRules: OnyxCollection<Rule> = {[`${ONYXKEYS.COLLECTION.RULE}requireFieldsRule`]: requireDescriptionRule};
    const deletingRequireFieldsRules: OnyxCollection<Rule> = {
        [`${ONYXKEYS.COLLECTION.RULE}requireFieldsRule`]: {...requireDescriptionRule, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
    };

    it('returns flag-for-review and require-fields summaries with category dynamic edit routes', () => {
        // Given a category carrying a flag amount and a field requirement rule matching it
        const category: PolicyCategory = {
            name: 'Travel',
            enabled: true,
            maxExpenseAmount: 20000,
            expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE,
        };

        // When the category details RHP builds its rules
        const rules = getCategoryContextualRules({
            policy,
            policyRules: requireFieldsRules,
            category,
            categoryName: 'Travel',
            translate: translateLocal,
            convertToDisplayString,
            convertToDisplayStringWithoutCurrency,
            isOffline: false,
        });

        // Then both are listed, and the field requirement row opens the category's settings
        expect(rules).toHaveLength(2);
        expect(rules.at(0)?.summary).toContain('flag for review');
        expect(rules.at(0)?.summary).toContain('200');
        expect(rules.at(0)?.dynamicRoutePath).toBe(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_RULES_FLAG_FOR_REVIEW_EDIT.path);
        expect(rules.at(1)?.summary).toContain('Require description');
        expect(rules.at(1)?.dynamicRoutePath).toBe(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_RULES_REQUIRE_FIELDS_EDIT.path);
    });

    it("collapses a category's field requirement rules into one row", () => {
        // Given two field requirement rules on the same category, which is how the engine stores two requirements
        const twoRules: OnyxCollection<Rule> = {
            ...requireFieldsRules,
            [`${ONYXKEYS.COLLECTION.RULE}requireFieldsRule2`]: {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: policy.id,
                triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                filters: {left: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Travel'},
                actions: toIndexMap([{name: CONST.RULES.ACTIONS.REQUIRE_FIELD, field: CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES}]),
            },
        };

        // When the category details RHP builds its rules
        const rules = getCategoryContextualRules({
            policy,
            policyRules: twoRules,
            category: {name: 'Travel', enabled: true},
            categoryName: 'Travel',
            translate: translateLocal,
            convertToDisplayString,
            convertToDisplayStringWithoutCurrency,
            isOffline: false,
        });

        // Then the category reads as one setting, with both requirements in its summary
        expect(rules).toHaveLength(1);
        expect(rules.at(0)?.dynamicRoutePath).toBe(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_RULES_REQUIRE_FIELDS_EDIT.path);
        // The summary capitalizes the first requirement and lowercases the rest, so it reads as one sentence.
        expect(rules.at(0)?.summary).toBe('Require description, require attendees');
    });

    it('does not list a field requirement rule belonging to another category', () => {
        // Given a rule that only matches Travel
        // When the rules are built for a different category
        const rules = getCategoryContextualRules({
            policy,
            policyRules: requireFieldsRules,
            category: {name: 'Meals', enabled: true},
            categoryName: 'Meals',
            translate: translateLocal,
            convertToDisplayString,
            convertToDisplayStringWithoutCurrency,
            isOffline: false,
        });

        // Then nothing is listed, since the requirement does not reach this category
        expect(rules).toEqual([]);
    });

    it('keeps optimistically deleted rules listed and disabled while offline', () => {
        // Given a flag amount and a field requirement rule both deleted while offline
        const category: PolicyCategory = {
            name: 'Travel',
            enabled: true,
            maxExpenseAmount: 20000,
            expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE,
            pendingFields: {
                maxExpenseAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            },
        };

        // When the category details RHP builds its rules offline
        const rules = getCategoryContextualRules({
            policy,
            policyRules: deletingRequireFieldsRules,
            category,
            categoryName: 'Travel',
            translate: translateLocal,
            convertToDisplayString,
            convertToDisplayStringWithoutCurrency,
            isOffline: true,
        });

        // Then both stay listed and struck through, so the pending delete is visible until it goes through
        expect(rules).toHaveLength(2);
        expect(rules.at(0)?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        expect(rules.at(0)?.isDisabled).toBe(true);
        expect(rules.at(1)?.summary).toContain('Require description');
        expect(rules.at(1)?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        expect(rules.at(1)?.isDisabled).toBe(true);
    });

    it('drops optimistically deleted rules once back online', () => {
        // Given the same deletes, with the requests now reaching the server
        const category: PolicyCategory = {
            name: 'Travel',
            enabled: true,
            maxExpenseAmount: 20000,
            expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE,
            pendingFields: {
                maxExpenseAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            },
        };

        // When the category details RHP builds its rules online
        // Then neither row is listed, because the deletes resolve in a moment
        expect(
            getCategoryContextualRules({
                policy,
                policyRules: deletingRequireFieldsRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            }),
        ).toEqual([]);
    });

    describe('category tax default', () => {
        const policyWithTaxRule: Policy = {
            ...policy,
            tax: {trackingEnabled: true},
            taxRates: {
                name: 'Tax',
                defaultExternalID: 'TAX_EXEMPT',
                defaultValue: '0%',
                foreignTaxDefault: 'TAX_EXEMPT',
                taxes: {
                    TAX_EXEMPT: {name: 'Tax exempt', value: '0%'},
                    TAX_VAT: {name: 'VAT', value: '20%'},
                },
            },
        };
        // A category's tax default is an ordinary rule matching that category alone and setting a tax.
        const taxDefaultRules: OnyxCollection<Rule> = {
            [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: policy.id,
                triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                // eslint-disable-next-line @typescript-eslint/naming-convention -- matches the rules engine's tax value shape
                actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.TAX, value: {field_id_TAX: {externalID: 'TAX_VAT'}}}]),
            },
        };
        const category: PolicyCategory = {name: 'Travel', enabled: true};

        it('lists the tax default the Rules page shows for the category', () => {
            // Given a category whose tax default lives in the policy's expense rules rather than on the category
            // When the category details RHP builds its rules
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: taxDefaultRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then the tax default is listed and opens the category-scoped editor, so the RHP matches the Rules page
            expect(rules).toHaveLength(1);
            expect(rules.at(0)?.summary).toBe('Update tax to "VAT (20%)"');
            expect(rules.at(0)?.dynamicRoutePath).toBe(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_RULES_TAX_EDIT.getRoute('rule1'));
        });

        it('hides a tax-only rule while workspace taxes are off', () => {
            // Given a category with a saved tax default, but workspace taxes are off
            const policyWithTaxesOff = {...policyWithTaxRule, tax: {trackingEnabled: false}};

            // When opening the category details
            const rules = getCategoryContextualRules({
                policy: policyWithTaxesOff,
                policyRules: taxDefaultRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then the paused default does not get a row
            expect(rules).toEqual([]);
        });

        it('does not list a tax default belonging to another category', () => {
            // Given a tax default that only matches Travel
            // When the rules are built for a different category
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: taxDefaultRules,
                category: {name: 'Meals', enabled: true},
                categoryName: 'Meals',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then nothing is listed, since the workspace default rate is not a rule of its own
            expect(rules).toEqual([]);
        });

        it('leaves the tax default listed while the category it matches on is being deleted', () => {
            // Given the category is pending delete, which the server does not take the rule down with
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: taxDefaultRules,
                category: {...category, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: true,
            });

            // Then the rule reads as it always does, because striking it through would promise a removal that never comes
            expect(rules).toHaveLength(1);
            expect(rules.at(0)?.pendingAction).toBeUndefined();
            expect(rules.at(0)?.isDisabled).toBe(false);
        });

        it('shows the tax default as deleting offline while its rate is being deleted', () => {
            // Given the rate the tax default uses is pending delete, which takes the rule down with it
            const policyWithDeletingRate: Policy = {
                ...policyWithTaxRule,
                taxRates: {
                    ...policyWithTaxRule.taxRates,
                    name: 'Tax',
                    defaultExternalID: 'TAX_EXEMPT',
                    defaultValue: '0%',
                    foreignTaxDefault: 'TAX_EXEMPT',
                    taxes: {
                        TAX_EXEMPT: {name: 'Tax exempt', value: '0%'},
                        TAX_VAT: {name: 'VAT', value: '20%', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    },
                },
            };
            const params = {
                policy: policyWithDeletingRate,
                policyRules: taxDefaultRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
            };

            // When the rules are built offline and online
            const offlineRules = getCategoryContextualRules({...params, isOffline: true});
            const onlineRules = getCategoryContextualRules({...params, isOffline: false});

            // Then offline keeps it listed but disabled, and online drops it since the delete resolves in a moment
            expect(offlineRules.at(0)?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(offlineRules.at(0)?.isDisabled).toBe(true);
            expect(onlineRules).toEqual([]);
        });

        it('lists a rule that sets no tax', () => {
            // Given a rule saved from the category that sets an amount rather than a tax
            const amountOnlyRules: OnyxCollection<Rule> = {
                [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.AMOUNT, value: -1000}]),
                },
            };

            // When the category details RHP builds its rules
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: amountOnlyRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then it is listed, because the row describes the rule rather than a tax the rule need not set
            expect(rules).toHaveLength(1);
            expect(rules.at(0)?.summary).toBe('Update amount to "$10.00"');
        });

        it('keeps the non-tax actions visible while workspace taxes are off', () => {
            // Given a rule that sets a tax and an amount
            const taxAndAmountRules: OnyxCollection<Rule> = {
                [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                    actions: toIndexMap([
                        // eslint-disable-next-line @typescript-eslint/naming-convention -- matches the rules engine's tax value shape
                        {name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.TAX, value: {field_id_TAX: {externalID: 'TAX_VAT'}}},
                        {name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.AMOUNT, value: -1000},
                    ]),
                },
            };

            // When the category details show a rule for a workspace with taxes turned off
            const rules = getCategoryContextualRules({
                policy: {...policyWithTaxRule, tax: {trackingEnabled: false}},
                policyRules: taxAndAmountRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then the amount still applies and the tax action is hidden
            expect(rules.at(0)?.summary).toBe('Update amount to "$10.00"');
        });

        it('shows what a rule matches on, so two rules with the same action can be told apart', () => {
            // Given two rules setting the same description, one of which also matches on a merchant
            const sameActionRules: OnyxCollection<Rule> = {
                [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                        left: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'Starbucks'},
                        right: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                    },
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.COMMENT, value: 'test desc'}]),
                },
                [`${ONYXKEYS.COLLECTION.RULE}rule2`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.COMMENT, value: 'test desc'}]),
                },
            };

            // When the category details RHP builds its rules
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: sameActionRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then the merchant rule names its merchant, and the category-only rule has nothing left to name,
            // so the two rows are no longer identical
            const conditionSummaries = rules.map((rule) => rule.conditionSummary);
            expect(conditionSummaries).toContain('Merchant contains "Starbucks"');
            expect(conditionSummaries).toContain('');
        });

        it('leaves the category out of the condition line, since the page already names it', () => {
            // Given a rule matching the category the admin is looking at together with a tag
            const categoryAndTagRules: OnyxCollection<Rule> = {
                [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                        left: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                        right: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.TAG, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Engineering']},
                    },
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.COMMENT, value: 'test desc'}]),
                },
            };

            // When the category details RHP builds its rules
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: categoryAndTagRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then only the tag is named, because repeating the category the page is already about reads as noise
            expect(rules.at(0)?.conditionSummary).toBe('Tag is "Engineering"');
        });

        it('lists a rule that also matches on a merchant', () => {
            // Given the category's own rule and a second rule matching the category together with a merchant
            const withMerchantRule: OnyxCollection<Rule> = {
                ...taxDefaultRules,
                [`${ONYXKEYS.COLLECTION.RULE}rule2`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                        left: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                        right: {left: CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'Starbucks'},
                    },
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.AMOUNT, value: -1000}]),
                },
            };

            // When the category details RHP builds its rules
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: withMerchantRule,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then both are listed, because a rule matching the category applies to it whatever else it matches
            // on. The Rules page still groups the merchant one with the merchants, so it is shown once there
            expect(rules).toHaveLength(2);
        });

        it('keeps a rule deleted offline listed and struck through', () => {
            // Given the category's rule, deleted while offline so the request has not gone through yet
            const deletingRules: OnyxCollection<Rule> = {
                [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.AMOUNT, value: -1000}]),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            };
            const params = {
                policy: policyWithTaxRule,
                policyRules: deletingRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
            };

            // When the rules are built offline and online
            const offlineRules = getCategoryContextualRules({...params, isOffline: true});
            const onlineRules = getCategoryContextualRules({...params, isOffline: false});

            // Then offline keeps it listed but not openable, the way the Rules table does, and online drops it
            expect(offlineRules).toHaveLength(1);
            expect(offlineRules.at(0)?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(offlineRules.at(0)?.isDisabled).toBe(true);
            expect(onlineRules).toEqual([]);
        });

        it('lists a row per rule the category decides on its own, each opening its own rule', () => {
            // Given two rules that each match the category alone, which saving past the duplicate prompt allows
            const twoOwnRules: OnyxCollection<Rule> = {
                ...taxDefaultRules,
                [`${ONYXKEYS.COLLECTION.RULE}rule2`]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.COMMENT, value: 'Test'}]),
                },
            };

            // When the category details RHP builds its rules
            const rules = getCategoryContextualRules({
                policy: policyWithTaxRule,
                policyRules: twoOwnRules,
                category,
                categoryName: 'Travel',
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
            });

            // Then both are listed rather than the second being hidden, and each row carries the rule it opens
            expect(rules).toHaveLength(2);
            expect(rules.map((rule) => rule.dynamicRoutePath)).toEqual(['rules/tax/rule1', 'rules/tax/rule2']);
        });
    });
});
