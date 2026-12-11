/** Finds the workspace setting behind a violation type, for the Edit rule row of a Top violations item. */
import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type InsightsViolationRule =
    | {
          type: typeof CONST.VIOLATIONS.RECEIPT_REQUIRED | typeof CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED | typeof CONST.VIOLATIONS.OVER_LIMIT;
          amount: number;
          currency: string;
          route: string;
      }
    | {type: typeof CONST.VIOLATIONS.MAX_AGE; days: number; route: string}
    | {type: typeof CONST.VIOLATIONS.MISSING_CATEGORY; route: string};

/** Returns the amount a rule flags expenses above, or undefined when the rule is off. */
function getEnabledLimit(limit: number | undefined): number | undefined {
    return limit === undefined || limit === CONST.DISABLED_MAX_EXPENSE_VALUE ? undefined : limit;
}

/** Returns the workspace setting that raises the violation, or undefined when the violation doesn't come from a single setting or the setting is off. */
function getInsightsViolationRule(violation: string, policy: OnyxEntry<Policy>): InsightsViolationRule | undefined {
    if (!policy?.id) {
        return undefined;
    }

    switch (violation) {
        case CONST.VIOLATIONS.RECEIPT_REQUIRED: {
            const amount = getEnabledLimit(policy.maxExpenseAmountNoReceipt);
            return amount === undefined
                ? undefined
                : {type: violation, amount, currency: policy.outputCurrency, route: DYNAMIC_ROUTES.INSIGHTS_RULES_RECEIPT_REQUIRED_AMOUNT.getRoute(policy.id)};
        }
        case CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED: {
            const amount = getEnabledLimit(policy.maxExpenseAmountNoItemizedReceipt);
            return amount === undefined
                ? undefined
                : {type: violation, amount, currency: policy.outputCurrency, route: DYNAMIC_ROUTES.INSIGHTS_RULES_ITEMIZED_RECEIPT_REQUIRED_AMOUNT.getRoute(policy.id)};
        }
        case CONST.VIOLATIONS.OVER_LIMIT: {
            const amount = getEnabledLimit(policy.maxExpenseAmount);
            return amount === undefined ? undefined : {type: violation, amount, currency: policy.outputCurrency, route: DYNAMIC_ROUTES.INSIGHTS_RULES_MAX_EXPENSE_AMOUNT.getRoute(policy.id)};
        }
        case CONST.VIOLATIONS.MAX_AGE: {
            const days = getEnabledLimit(policy.maxExpenseAge);
            return days === undefined ? undefined : {type: violation, days, route: DYNAMIC_ROUTES.INSIGHTS_RULES_MAX_EXPENSE_AGE.getRoute(policy.id)};
        }
        case CONST.VIOLATIONS.MISSING_CATEGORY:
            return policy.requiresCategory ? {type: violation, route: DYNAMIC_ROUTES.INSIGHTS_RULES_REQUIRE_FIELDS.getRoute(policy.id)} : undefined;
        default:
            return undefined;
    }
}

export default getInsightsViolationRule;
