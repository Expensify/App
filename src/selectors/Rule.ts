/**
 * Selectors for the `rules_` collection.
 *
 * The collection reference changes on any rule write. Consumers that need only a count or a flag reduce
 * the collection here to avoid comparing every field after each write.
 */
import {getExpenseDefaultRuleCount, hasExpenseDefaultRuleErrors} from '@libs/ExpenseDefaultRuleUtils';
import type {CategoryFlagLimits, FlagForReviewConditions} from '@libs/FlagForReviewRulesUtils';
import {getFlagCategoryLimit, getFlagForReviewConditions} from '@libs/FlagForReviewRulesUtils';
import {filterRulesForPolicy} from '@libs/RuleUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyCategory, Rule} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import type {OnyxCollection} from 'react-native-onyx';

type FlagForReviewRules = Record<string, FlagForReviewConditions & {pendingAction?: PendingAction; hasErrors: boolean}>;

function getFlagForReviewRulesForPolicy(rules: OnyxCollection<Rule>, policyID: string): FlagForReviewRules {
    const flags: FlagForReviewRules = {};
    for (const [ruleKey, rule] of Object.entries(filterRulesForPolicy(rules, policyID))) {
        const conditions = getFlagForReviewConditions(rule ?? undefined);
        if (conditions) {
            flags[ruleKey.slice(ONYXKEYS.COLLECTION.RULE.length)] = {...conditions, pendingAction: rule?.pendingAction, hasErrors: !!rule?.errors};
        }
    }
    return flags;
}

const createFlagForReviewRulesSelector = (policyID: string) => (rules: OnyxCollection<Rule>) => getFlagForReviewRulesForPolicy(rules, policyID);

function getCategoryFlagLimitsForPolicy(rules: OnyxCollection<Rule>, policyID: string, policyCategory?: PolicyCategory): CategoryFlagLimits {
    const ruleKeys: Array<[string, string]> = [];
    const byRuleKey: CategoryFlagLimits['byRuleKey'] = {};
    const migrationRuleKey = policyCategory?.maxExpenseAmountMigrationID ? `${ONYXKEYS.COLLECTION.RULE}${policyCategory.maxExpenseAmountMigrationID}` : undefined;
    for (const [ruleKey, rule] of Object.entries(filterRulesForPolicy(rules, policyID))) {
        const conditions = getFlagForReviewConditions(rule ?? undefined);
        const categoryName = conditions?.categoryName;
        const limit = getFlagCategoryLimit(conditions);
        if (!categoryName || !limit) {
            continue;
        }
        if (policyCategory && categoryName !== policyCategory.name && ruleKey !== migrationRuleKey) {
            continue;
        }
        // Keep a queued delete addressable until it settles so an editor can't create a duplicate cap.
        ruleKeys.push([categoryName, ruleKey]);
        byRuleKey[ruleKey] = {...limit, ruleID: ruleKey.slice(ONYXKEYS.COLLECTION.RULE.length), pendingAction: rule?.pendingAction};
    }
    return {byName: Object.fromEntries(ruleKeys), byRuleKey};
}

const createCategoryFlagLimitsSelector = (policyID: string, category?: PolicyCategory) => (rules: OnyxCollection<Rule>) => getCategoryFlagLimitsForPolicy(rules, policyID, category);

/** How many expense default rules the policy has, ignoring ones being deleted. */
const createExpenseDefaultRuleCountSelector = (policyID: string | undefined) => (rules: OnyxCollection<Rule>) => getExpenseDefaultRuleCount(rules, policyID);

/** Whether the policy has at least one expense default rule. */
const createHasExpenseDefaultRulesSelector = (policyID: string | undefined) => (rules: OnyxCollection<Rule>) => getExpenseDefaultRuleCount(rules, policyID) > 0;

/** Whether any of the policy's expense default rules failed to save. */
const createHasExpenseDefaultRuleErrorsSelector = (policyID: string | undefined) => (rules: OnyxCollection<Rule>) => hasExpenseDefaultRuleErrors(rules, policyID);

export {
    createCategoryFlagLimitsSelector,
    createExpenseDefaultRuleCountSelector,
    createHasExpenseDefaultRuleErrorsSelector,
    createHasExpenseDefaultRulesSelector,
    createFlagForReviewRulesSelector,
    getCategoryFlagLimitsForPolicy,
    getFlagForReviewRulesForPolicy,
};
export type {FlagForReviewRules};
