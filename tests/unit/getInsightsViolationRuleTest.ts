import getInsightsViolationRule, {INSIGHTS_VIOLATION_RULE_SETTING} from '@pages/Insights/details/getInsightsViolationRule';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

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
});
