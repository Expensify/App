/**
 * Selectors for the `rules_` collection.
 *
 * The collection reference changes on any rule write. A consumer that only needs a count or a flag reduces the collection to that
 * value here, which keeps `useOnyx` from deep-comparing a filtered copy of it on each of those writes.
 */
import {getExpenseDefaultRuleCount, hasExpenseDefaultRuleErrors} from '@libs/ExpenseDefaultRuleUtils';
import {groupRulesByPolicyID, isApprovalWorkflowRule} from '@libs/RuleUtils';

import type {ApprovalRulesByPolicyID, Rule} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';

/** How many expense default rules the policy has, ignoring ones being deleted. */
const createExpenseDefaultRuleCountSelector = (policyID: string | undefined) => (rules: OnyxCollection<Rule>) => getExpenseDefaultRuleCount(rules, policyID);

/** Whether the policy has at least one expense default rule. */
const createHasExpenseDefaultRulesSelector = (policyID: string | undefined) => (rules: OnyxCollection<Rule>) => getExpenseDefaultRuleCount(rules, policyID) > 0;

/** Whether any of the policy's expense default rules failed to save. */
const createHasExpenseDefaultRuleErrorsSelector = (policyID: string | undefined) => (rules: OnyxCollection<Rule>) => hasExpenseDefaultRuleErrors(rules, policyID);

let lastRules: OnyxCollection<Rule> | undefined;
let lastApprovalRulesByPolicyID: ApprovalRulesByPolicyID | undefined;

/**
 * The approval workflow rules, grouped by the policy ID they belong to. Every consumer gets the same object for the same
 * rules, and keeps it across writes that leave the grouped rules equal, because the to-do classification reuses its
 * result only while every param is the same reference.
 */
function approvalRulesByPolicyIDSelector(rules: OnyxCollection<Rule>): ApprovalRulesByPolicyID {
    if (lastApprovalRulesByPolicyID && rules === lastRules) {
        return lastApprovalRulesByPolicyID;
    }
    const approvalRules = Object.fromEntries(Object.entries(rules ?? {}).filter(([, rule]) => !!rule && isApprovalWorkflowRule(rule)));
    const approvalRulesByPolicyID = groupRulesByPolicyID(approvalRules);
    lastRules = rules;
    if (!lastApprovalRulesByPolicyID || !deepEqual(approvalRulesByPolicyID, lastApprovalRulesByPolicyID)) {
        lastApprovalRulesByPolicyID = approvalRulesByPolicyID;
    }
    return lastApprovalRulesByPolicyID;
}

export {approvalRulesByPolicyIDSelector, createExpenseDefaultRuleCountSelector, createHasExpenseDefaultRuleErrorsSelector, createHasExpenseDefaultRulesSelector};
