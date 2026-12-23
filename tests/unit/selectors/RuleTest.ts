/* eslint-disable @typescript-eslint/naming-convention -- rule triggers and actions are keyed by their numeric position */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Rule} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {approvalRulesByPolicyIDSelector} from '@selectors/Rule';

const approvalRule = (scopeID: string, approver: string): Rule => ({
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID,
    triggers: {1: CONST.RULES.TRIGGERS.REPORT_SUBMIT},
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'employee@example.com'},
    actions: {1: {name: CONST.RULES.ACTIONS.FORWARD_TO, approver}},
});

const expenseRule = (scopeID: string, category: string): Rule => ({
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID,
    triggers: {1: CONST.RULES.TRIGGERS.CREATE_TRANSACTION},
    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'Starbucks'},
    actions: {1: {name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: category}},
});

const ruleKey = (ruleID: string) => `${ONYXKEYS.COLLECTION.RULE}${ruleID}`;

describe('approvalRulesByPolicyIDSelector', () => {
    it('should group the approval workflow rules by workspace and leave out the other rules', () => {
        // Given approval rules on two workspaces and an expense rule on one of them
        const rules: OnyxCollection<Rule> = {
            [ruleKey('1')]: approvalRule('policy1', 'a@example.com'),
            [ruleKey('2')]: approvalRule('policy2', 'b@example.com'),
            [ruleKey('3')]: expenseRule('policy1', 'Coffee'),
        };

        // When the rules are grouped
        const approvalRulesByPolicyID = approvalRulesByPolicyIDSelector(rules);

        // Then each workspace gets only its approval rules, because approver lookups ignore every other rule
        expect(approvalRulesByPolicyID).toEqual({
            policy1: {[ruleKey('1')]: approvalRule('policy1', 'a@example.com')},
            policy2: {[ruleKey('2')]: approvalRule('policy2', 'b@example.com')},
        });
    });

    it('should return the same object to every caller that passes the same rules', () => {
        // Given one rules collection read by several mounted hooks
        const rules: OnyxCollection<Rule> = {[ruleKey('1')]: approvalRule('policy1', 'a@example.com')};

        // When each of them runs the selector
        const first = approvalRulesByPolicyIDSelector(rules);
        const second = approvalRulesByPolicyIDSelector(rules);

        // Then they share one object, which the to-do classification needs to reuse its result across consumers
        expect(second).toBe(first);
    });

    it('should keep the previous object when a write leaves the approval rules equal', () => {
        // Given grouped approval rules
        const approvalRuleEntry = {[ruleKey('1')]: approvalRule('policy1', 'a@example.com')};
        const before = approvalRulesByPolicyIDSelector({...approvalRuleEntry, [ruleKey('2')]: expenseRule('policy1', 'Coffee')});

        // When only an expense rule changes, which gives the collection a new reference
        const after = approvalRulesByPolicyIDSelector({...approvalRuleEntry, [ruleKey('2')]: expenseRule('policy1', 'Tea')});

        // Then consumers keep the same object and don't recompute what they derive from it
        expect(after).toBe(before);
    });

    it('should return a new object when an approval rule changes', () => {
        // Given grouped approval rules
        const before = approvalRulesByPolicyIDSelector({[ruleKey('1')]: approvalRule('policy1', 'a@example.com')});

        // When an approver changes
        const after = approvalRulesByPolicyIDSelector({[ruleKey('1')]: approvalRule('policy1', 'c@example.com')});

        // Then consumers get the new rules
        expect(after).not.toBe(before);
        expect(after.policy1?.[ruleKey('1')]).toEqual(approvalRule('policy1', 'c@example.com'));
    });
});
