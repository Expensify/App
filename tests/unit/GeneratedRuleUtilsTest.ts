import type {CategoryFlagLimits} from '@libs/FlagForReviewRulesUtils';
import {doesDraftKeepGeneratedCategories, getGeneratedRuleDraft, isCategoryEligibleForGeneratedRule} from '@libs/GeneratedRuleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyCategories, PolicyCategory} from '@src/types/onyx';

const MEALS = 'Meals &amp; Entertainment';
const FEES = 'Fees';
const TRAVEL = 'Travel';

function buildCategory(name: string, overrides: Partial<PolicyCategory> = {}): PolicyCategory {
    return {name, enabled: true, ...overrides};
}

const policyCategories: PolicyCategories = {
    [MEALS]: buildCategory(MEALS),
    [FEES]: buildCategory(FEES, {areCommentsRequired: true}),
    [TRAVEL]: buildCategory(TRAVEL, {enabled: false}),
};

describe('GeneratedRuleUtils', () => {
    describe('getGeneratedRuleDraft', () => {
        it('rejects an answer without a rule type', () => {
            // Given an answer that names no rule type
            // When the app builds the editor draft from it
            const result = getGeneratedRuleDraft(undefined, {category: FEES}, {policyCategories});

            // Then no editor can open it, because the app does not know which editor the values belong to
            expect(result).toEqual({error: CONST.GENERATED_RULE.STATE.UNSUPPORTED});
        });

        it('rejects a rule type that the editor did not ask for', () => {
            // Given the Flag for review editor asks for a rule, and Concierge answers with an expense default
            // When the app builds the editor draft from the answer
            const result = getGeneratedRuleDraft(
                CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS,
                {category: FEES},
                {policyCategories, ruleType: CONST.GENERATED_RULE.RULE_TYPE.FLAG_FOR_REVIEW},
            );

            // Then the editor does not take the values, because they belong to a different form
            expect(result).toEqual({error: CONST.GENERATED_RULE.STATE.UNSUPPORTED});
        });

        it('uses the workspace spelling of each category and drops the categories that the workspace cannot use', () => {
            // Given a generated expense default that names a decoded category, a disabled category and an unknown category
            const values = {merchantToMatch: 'Uber', category: 'Meals & Entertainment', categoriesToMatch: ['Meals & Entertainment', TRAVEL, 'Unknown']};

            // When the app builds the draft without an editor rule type, as the Custom tab of an agent rule does
            const result = getGeneratedRuleDraft(CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS, values, {policyCategories, isCategoryEligible: isCategoryEligibleForGeneratedRule});

            // Then the draft keeps only the enabled workspace category, with the name that the workspace stores
            expect(result).toEqual({
                draft: {
                    ruleType: CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS,
                    values: {merchantToMatch: 'Uber', category: MEALS, categoriesToMatch: [MEALS]},
                },
            });
        });

        it('rejects a category that already has a rule of the generated rule type', () => {
            // Given a generated require fields rule for a category that already requires a description
            // When the app builds the draft and checks the category
            const result = getGeneratedRuleDraft(CONST.GENERATED_RULE.RULE_TYPE.REQUIRE_FIELDS, {category: FEES}, {policyCategories, isCategoryEligible: isCategoryEligibleForGeneratedRule});

            // Then no draft opens, because the editor of a new rule cannot use a category that has a rule
            expect(result).toEqual({error: CONST.GENERATED_RULE.DRAFT_ERROR.CATEGORY_HAS_RULE});
        });
    });

    describe('isCategoryEligibleForGeneratedRule', () => {
        it('accepts a category for a new flag for review rule only when the category has no amount limit', () => {
            // Given a saved flag for Fees and a legacy amount left on Meals
            const ruleID = '1';
            const ruleKey = `${ONYXKEYS.COLLECTION.RULE}${ruleID}`;
            const categoryFlagLimits: CategoryFlagLimits = {
                byName: {[FEES]: ruleKey},
                byRuleKey: {[ruleKey]: {amount: 5000, currency: CONST.CURRENCY.USD, expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE, ruleID}},
            };
            const mealsWithLegacyAmount = buildCategory(MEALS, {maxExpenseAmount: 5000});

            // When the app checks each category for a new flag for review rule
            const canUseFees = isCategoryEligibleForGeneratedRule(policyCategories[FEES], CONST.GENERATED_RULE.RULE_TYPE.FLAG_FOR_REVIEW, categoryFlagLimits);
            const canUseMeals = isCategoryEligibleForGeneratedRule(mealsWithLegacyAmount, CONST.GENERATED_RULE.RULE_TYPE.FLAG_FOR_REVIEW, categoryFlagLimits);

            // Then only the rule blocks a new flag, since legacy amounts can remain after a rule is deleted
            expect(canUseFees).toBe(false);
            expect(canUseMeals).toBe(true);
        });

        it('accepts any category for an expense default', () => {
            // Given a category that already has a require fields rule
            // When the app checks it for a new expense default
            // Then it is eligible, because one category can have many expense defaults
            expect(isCategoryEligibleForGeneratedRule(policyCategories[FEES], CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS)).toBe(true);
        });
    });

    describe('doesDraftKeepGeneratedCategories', () => {
        it('accepts a draft that keeps every generated category', () => {
            // Given a generated rule whose categories all exist in the workspace
            const generatedValues = {category: 'Meals & Entertainment', categoriesToMatch: [FEES]};
            const {draft} = getGeneratedRuleDraft(CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS, generatedValues, {policyCategories});

            // When the app compares the draft with the generated rule
            // Then the draft keeps the categories, because the workspace spelling of a category still counts as that category
            expect(draft && doesDraftKeepGeneratedCategories(generatedValues, draft.values)).toBe(true);
        });

        it('rejects a draft that lost a category condition or a category default', () => {
            // Given generated rules that name a disabled category, and a generated rule for a workspace without loaded categories
            const generatedConditionValues = {merchantToMatch: 'Uber', categoriesToMatch: [FEES, TRAVEL]};
            const generatedDefaultValues = {merchantToMatch: 'Uber', category: FEES};
            const {draft: conditionDraft} = getGeneratedRuleDraft(CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS, generatedConditionValues, {policyCategories});
            const {draft: defaultDraft} = getGeneratedRuleDraft(CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS, generatedDefaultValues, {policyCategories: undefined});

            // When the app compares each draft with its generated rule
            // Then neither draft keeps its categories, because a draft without them does not do what the rule asks for
            expect(conditionDraft && doesDraftKeepGeneratedCategories(generatedConditionValues, conditionDraft.values)).toBe(false);
            expect(defaultDraft && doesDraftKeepGeneratedCategories(generatedDefaultValues, defaultDraft.values)).toBe(false);
        });
    });
});
