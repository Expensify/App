/** Finds the workspace setting behind a violation type, for the Edit rule row of a Top violations item. */
import {isControlPolicy, isMaxExpenseAmountSet} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {Policy, PolicyCategories} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

const INSIGHTS_VIOLATION_RULE_SETTING = {
    REQUIRE_RECEIPTS: 'requireReceipts',
    MAX_EXPENSE_AMOUNT: 'maxExpenseAmount',
    MAX_EXPENSE_AGE: 'maxExpenseAge',
    PROHIBITED_EXPENSES: 'prohibitedExpenses',
    REQUIRE_COMPANY_CARD: 'requireCompanyCard',
    REQUIRE_FIELDS: 'requireFields',
} as const;

type InsightsViolationRule = {pendingAction?: PendingAction} & (
    | {
          setting: typeof INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_RECEIPTS;
          regularAmount: number | undefined;
          itemizedAmount: number | undefined;
          currency: string;
          route: string;
      }
    | {
          setting: typeof INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AMOUNT;
          amount: number | undefined;
          currency: string;
          route: string;
      }
    | {
          setting: typeof INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AGE;
          days: number | undefined;
          route: string;
      }
    | {
          setting: typeof INSIGHTS_VIOLATION_RULE_SETTING.PROHIBITED_EXPENSES;
          prohibitedExpenses: Array<ValueOf<typeof CONST.POLICY.PROHIBITED_EXPENSES>>;
          route: string;
      }
    | {setting: typeof INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS; policyID: string; route: string}
    | {setting: typeof INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_COMPANY_CARD; route: Route}
);

/** Whether a category sets its own receipt amount for the violation, so the violation may not come from the workspace default. */
function isReceiptRuleOverriddenByCategory(violation: string, categories: OnyxEntry<PolicyCategories>): boolean {
    if (violation !== CONST.VIOLATIONS.RECEIPT_REQUIRED && violation !== CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED) {
        return false;
    }
    return Object.values(categories ?? {}).some((category) => {
        const amount = violation === CONST.VIOLATIONS.RECEIPT_REQUIRED ? category?.maxAmountNoReceipt : category?.maxAmountNoItemizedReceipt;
        return isMaxExpenseAmountSet(amount ?? undefined);
    });
}

/** Returns the workspace setting that raises the violation, or undefined when the violation doesn't come from a single setting or the workspace's plan can't open its page. */
function getInsightsViolationRule(violation: string, policy: OnyxEntry<Policy>): InsightsViolationRule | undefined {
    if (!policy?.id) {
        return undefined;
    }
    const isControl = isControlPolicy(policy);

    switch (violation) {
        case CONST.VIOLATIONS.RECEIPT_REQUIRED:
        case CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED:
            if (!isControl) {
                return undefined;
            }
            return {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_RECEIPTS,
                regularAmount: isMaxExpenseAmountSet(policy.maxExpenseAmountNoReceipt) ? policy.maxExpenseAmountNoReceipt : undefined,
                itemizedAmount: isMaxExpenseAmountSet(policy.maxExpenseAmountNoItemizedReceipt) ? policy.maxExpenseAmountNoItemizedReceipt : undefined,
                currency: policy.outputCurrency,
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_RECEIPTS.getRoute(policy.id),
                pendingAction: policy.pendingFields?.maxExpenseAmountNoReceipt ?? policy.pendingFields?.maxExpenseAmountNoItemizedReceipt,
            };
        case CONST.VIOLATIONS.OVER_LIMIT:
            if (!isControl) {
                return undefined;
            }
            return {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AMOUNT,
                amount: isMaxExpenseAmountSet(policy.maxExpenseAmount) ? policy.maxExpenseAmount : undefined,
                currency: policy.outputCurrency,
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_MAX_EXPENSE_AMOUNT.getRoute(policy.id),
                pendingAction: policy.pendingFields?.maxExpenseAmount,
            };
        case CONST.VIOLATIONS.MAX_AGE:
            if (!isControl) {
                return undefined;
            }
            return {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AGE,
                days: isMaxExpenseAmountSet(policy.maxExpenseAge) ? policy.maxExpenseAge : undefined,
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_MAX_EXPENSE_AGE.getRoute(policy.id),
                pendingAction: policy.pendingFields?.maxExpenseAge,
            };
        case CONST.VIOLATIONS.PROHIBITED_EXPENSE:
            if (!isControl) {
                return undefined;
            }
            return {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.PROHIBITED_EXPENSES,
                prohibitedExpenses: Object.values(CONST.POLICY.PROHIBITED_EXPENSES).filter((prohibitedExpense) => policy.prohibitedExpenses?.[prohibitedExpense]),
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_PROHIBITED_EXPENSES.getRoute(policy.id),
                pendingAction: isEmptyObject(policy.prohibitedExpenses?.pendingFields) ? undefined : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            };
        case CONST.VIOLATIONS.MISSING_CATEGORY:
        case CONST.VIOLATIONS.MISSING_TAG:
        case CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED:
        case CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED:
            return {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS,
                policyID: policy.id,
                route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_FIELDS.getRoute(policy.id),
                pendingAction: policy.pendingFields?.requiresCategory ?? policy.pendingFields?.requiresTag,
            };
        case CONST.VIOLATIONS.COMPANY_CARD_REQUIRED:
            return {
                setting: INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_COMPANY_CARD,
                route: ROUTES.WORKSPACE_RULES.getRoute(policy.id, CONST.TAB.RULES.GENERAL),
                pendingAction: policy.pendingFields?.requireCompanyCardsEnabled,
            };
        default:
            return undefined;
    }
}

export {INSIGHTS_VIOLATION_RULE_SETTING, isReceiptRuleOverriddenByCategory};
export default getInsightsViolationRule;
