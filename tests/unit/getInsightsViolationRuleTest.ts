import getInsightsViolationRule, {INSIGHTS_VIOLATION_RULE_SETTING, isReceiptRuleOverriddenByCategory} from '@pages/Insights/details/getInsightsViolationRule';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, PolicyCategories} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';

const POLICY: Policy = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
    id: 'ABC123',
    outputCurrency: CONST.CURRENCY.USD,
    maxExpenseAmountNoReceipt: 7500,
    maxExpenseAmountNoItemizedReceipt: 20000,
    maxExpenseAmount: 100000,
    maxExpenseAge: 90,
    prohibitedExpenses: {alcohol: true, gambling: true, tobacco: false},
};

describe('getInsightsViolationRule', () => {
    it.each([
        [
            CONST.VIOLATIONS.RECEIPT_REQUIRED,
            {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_RECEIPTS,
                regularAmount: 7500,
                itemizedAmount: 20000,
                currency: CONST.CURRENCY.USD,
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_RECEIPTS.getRoute('ABC123'),
            },
        ],
        [
            CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED,
            {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_RECEIPTS,
                regularAmount: 7500,
                itemizedAmount: 20000,
                currency: CONST.CURRENCY.USD,
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_RECEIPTS.getRoute('ABC123'),
            },
        ],
        [
            CONST.VIOLATIONS.OVER_LIMIT,
            {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AMOUNT,
                amount: 100000,
                currency: CONST.CURRENCY.USD,
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_MAX_EXPENSE_AMOUNT.getRoute('ABC123'),
            },
        ],
        [CONST.VIOLATIONS.MAX_AGE, {setting: INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AGE, days: 90, route: DYNAMIC_ROUTES.INSIGHTS_RULES_MAX_EXPENSE_AGE.getRoute('ABC123')}],
        [
            CONST.VIOLATIONS.PROHIBITED_EXPENSE,
            {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.PROHIBITED_EXPENSES,
                prohibitedExpenses: [CONST.POLICY.PROHIBITED_EXPENSES.ALCOHOL, CONST.POLICY.PROHIBITED_EXPENSES.GAMBLING],
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_PROHIBITED_EXPENSES.getRoute('ABC123'),
            },
        ],
        [
            CONST.VIOLATIONS.MISSING_CATEGORY,
            {setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS, policyID: 'ABC123', route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_FIELDS.getRoute('ABC123')},
        ],
        [CONST.VIOLATIONS.MISSING_TAG, {setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS, policyID: 'ABC123', route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_FIELDS.getRoute('ABC123')}],
        [
            CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED,
            {setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS, policyID: 'ABC123', route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_FIELDS.getRoute('ABC123')},
        ],
        [
            CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED,
            {setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS, policyID: 'ABC123', route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_FIELDS.getRoute('ABC123')},
        ],
        [CONST.VIOLATIONS.COMPANY_CARD_REQUIRED, {setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_COMPANY_CARD, route: ROUTES.WORKSPACE_RULES.getRoute('ABC123', CONST.TAB.RULES.GENERAL)}],
    ])('names the workspace setting behind %s', (violation, expectedRule) => {
        // Given a workspace with every rule turned on

        // When the setting behind the violation is looked up
        const rule = getInsightsViolationRule(violation, POLICY);

        // Then the row names that setting and links to its page in workspace settings
        expect(rule).toEqual(expectedRule);
    });

    it.each([
        [CONST.VIOLATIONS.RECEIPT_REQUIRED, {maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE}, {regularAmount: undefined}],
        [CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED, {maxExpenseAmountNoItemizedReceipt: undefined}, {itemizedAmount: undefined}],
        [CONST.VIOLATIONS.OVER_LIMIT, {maxExpenseAmount: CONST.DISABLED_MAX_EXPENSE_VALUE}, {amount: undefined}],
        [CONST.VIOLATIONS.MAX_AGE, {maxExpenseAge: CONST.DISABLED_MAX_EXPENSE_VALUE}, {days: undefined}],
        [CONST.VIOLATIONS.PROHIBITED_EXPENSE, {prohibitedExpenses: undefined}, {prohibitedExpenses: []}],
    ])('still names the setting behind %s when it is off', (violation, disabledSetting, expectedValue) => {
        // Given a workspace whose setting behind the violation has since been turned off
        const policy = {...POLICY, ...disabledSetting};

        // When the setting behind the violation is looked up
        const rule = getInsightsViolationRule(violation, policy);

        // Then the row stays, showing the setting as off, so the admin can turn it back on
        expect(rule).toMatchObject(expectedValue);
    });

    it.each([
        [CONST.VIOLATIONS.RECEIPT_REQUIRED, undefined],
        [CONST.VIOLATIONS.OVER_LIMIT, undefined],
        [CONST.VIOLATIONS.MAX_AGE, undefined],
        [CONST.VIOLATIONS.PROHIBITED_EXPENSE, undefined],
        [CONST.VIOLATIONS.MISSING_CATEGORY, INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS],
        [CONST.VIOLATIONS.COMPANY_CARD_REQUIRED, INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_COMPANY_CARD],
    ])('on a Collect workspace, names the setting behind %s only when its page opens on Collect', (violation, expectedSetting) => {
        // Given a Collect workspace, where some setting pages are Control-only
        const policy = {...POLICY, type: CONST.POLICY.TYPE.TEAM};

        // When the setting behind the violation is looked up
        const rule = getInsightsViolationRule(violation, policy);

        // Then only settings whose page opens on Collect are named, so Edit rule never leads to Not Found
        expect(rule?.setting).toBe(expectedSetting);
    });

    it.each([CONST.VIOLATIONS.DUPLICATED_TRANSACTION, CONST.VIOLATIONS.OVER_CATEGORY_LIMIT, CONST.VIOLATIONS.SMARTSCAN_FAILED])(
        'returns nothing for %s, which no single workspace setting raises',
        (violation) => {
            // Given a workspace with every rule turned on

            // When the setting behind a violation that doesn't come from one setting is looked up
            const rule = getInsightsViolationRule(violation, POLICY);

            // Then there's no setting to name, so the row is hidden
            expect(rule).toBeUndefined();
        },
    );

    describe('isReceiptRuleOverriddenByCategory', () => {
        const categories: PolicyCategories = {
            Meals: {name: 'Meals', enabled: true, maxAmountNoItemizedReceipt: 5000},
            Travel: {name: 'Travel', enabled: true, maxAmountNoReceipt: null},
        };

        it('returns true when a category sets its own amount for the receipt rule', () => {
            // Given a category with its own itemized receipt amount

            // When an itemized receipt violation is checked against the categories
            const isOverridden = isReceiptRuleOverriddenByCategory(CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED, categories);

            // Then it may come from that category, so the workspace default can't be named
            expect(isOverridden).toBe(true);
        });

        it('returns false when no category sets its own amount for the receipt rule', () => {
            // Given categories where the regular receipt amount is only cleared, not set

            // When a regular receipt violation is checked against the categories
            const isOverridden = isReceiptRuleOverriddenByCategory(CONST.VIOLATIONS.RECEIPT_REQUIRED, categories);

            // Then only the workspace default can raise it
            expect(isOverridden).toBe(false);
        });

        it('returns false when a category sets the receipt rule to Never', () => {
            // Given a category that never requires a receipt
            const categoriesSetToNever: PolicyCategories = {Meals: {name: 'Meals', enabled: true, maxAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE}};

            // When a regular receipt violation is checked against the categories
            const isOverridden = isReceiptRuleOverriddenByCategory(CONST.VIOLATIONS.RECEIPT_REQUIRED, categoriesSetToNever);

            // Then that category can't raise it, so it comes from the workspace default
            expect(isOverridden).toBe(false);
        });

        it("returns false for violations categories can't override", () => {
            // Given a category with its own receipt amounts
            const categoriesWithReceiptAmounts: PolicyCategories = {Meals: {name: 'Meals', enabled: true, maxAmountNoReceipt: 2500, maxAmountNoItemizedReceipt: 5000}};

            // When a violation that has no category-level setting is checked
            const isOverridden = isReceiptRuleOverriddenByCategory(CONST.VIOLATIONS.MAX_AGE, categoriesWithReceiptAmounts);

            // Then the categories don't matter for it
            expect(isOverridden).toBe(false);
        });
    });
});
