import type CONST from '@src/CONST';

import type {RuleFilterNode} from './RuleFilters';

/**
 * A report lifecycle event that can fire an approval-workflow rule (`ReportSubmit` or `ReportApprove`).
 */
type ApprovalWorkflowTrigger = typeof CONST.RULES.TRIGGERS.REPORT_SUBMIT | typeof CONST.RULES.TRIGGERS.REPORT_APPROVE;

/**
 * The triggers of a rule, keyed by a string index starting at 1 (e.g. `{"1": "ReportSubmit"}`). A rule fires
 * when any of its triggers matches the report event.
 */
type ApprovalWorkflowTriggers = Record<string, ApprovalWorkflowTrigger>;

/**
 * The name of the action a rule performs when it matches (`ForwardTo` or `ApproveReport`).
 */
type ApprovalWorkflowActionName = typeof CONST.RULES.ACTIONS.FORWARD_TO | typeof CONST.RULES.ACTIONS.APPROVE_REPORT;

/**
 * A single action a rule performs when it matches.
 */
type ApprovalWorkflowAction = {
    /** What the rule does when it matches. */
    name: ApprovalWorkflowActionName;

    /** Email of the approver the report is forwarded to. Present only for `ForwardTo` actions. */
    approver?: string;
};

/**
 * The actions of a rule, keyed by a string index starting at 1 (e.g. `{"1": {"name": "ForwardTo", "approver": "..."}}`).
 */
type ApprovalWorkflowActions = Record<string, ApprovalWorkflowAction>;

/**
 * The body of a single approval-workflow rule. When the report event matches one of the `triggers` and
 * the `filters` match the report, the rule's `actions` are performed
 */
type ApprovalWorkflowRule = {
    /** Report lifecycle events that fire this rule. */
    triggers: ApprovalWorkflowTriggers;

    /** Conditions that must match the report for the rule to fire. */
    filters: RuleFilterNode;

    /** What happens when the rule matches. */
    actions: ApprovalWorkflowActions;

    /** Whether this rule belongs to the policy's default workflow. */
    isDefaultApprovalWorkflow?: boolean;

    /** The name an admin gave the workflow. Only the rule that fires on `ReportSubmit` has it, since workflows can share the other rules. */
    approvalWorkflowName?: string;
};

export type {ApprovalWorkflowAction, ApprovalWorkflowActions, ApprovalWorkflowRule, ApprovalWorkflowTriggers};
