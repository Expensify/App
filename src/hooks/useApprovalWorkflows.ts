/**
 * Hook that derives a workspace's approval workflows from the source of truth and reports whether the workspace
 * actually has a custom (advanced) approval workflow, so callers don't trust the stale `policy.approvalMode` flag.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isControlPolicy} from '@libs/PolicyUtils';
import {filterRulesForPolicy, getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {
    convertApprovalWorkflowRulesToWorkflows,
    convertPolicyEmployeesToApprovalWorkflows,
    getApprovalWorkflowLogins,
    getApprovalWorkflowRulesOfflineFeedback,
    getApproverPendingActionByMemberEmail,
    getEnforcedApprovalWorkflows,
    getEnforcedApprovalWorkflowsForMembers,
} from '@libs/WorkflowUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Policy} from '@src/types/onyx';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type {Member} from '@src/types/onyx/ApprovalWorkflow';
import type {ApprovalWorkflowRule} from '@src/types/onyx/ApprovalWorkflowRules';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {hasLoadedPolicyMembersSelector} from '@selectors/Policy';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import {usePersonalDetailsByLogins} from './usePersonalDetailByLogin';
import useShouldUseApprovalWorkflowRules from './useShouldUseApprovalWorkflowRules';

type ApprovalWorkflowsParams = {
    policy: OnyxEntry<Policy>;
    personalDetails: PersonalDetailsList;
    localeCompare: LocaleContextProps['localeCompare'];
    currentUserLogin: string;
    rules: Record<string, ApprovalWorkflowRule>;
    shouldUseRules: boolean;
    hasLoadedMembers: boolean;
};

function getApprovalWorkflows({policy, personalDetails, localeCompare, currentUserLogin, rules, shouldUseRules, hasLoadedMembers}: ApprovalWorkflowsParams) {
    const params = {policy, personalDetails, localeCompare, currentUserLogin, rules, hasLoadedMembers};
    return shouldUseRules ? convertApprovalWorkflowRulesToWorkflows(params) : convertPolicyEmployeesToApprovalWorkflows(params);
}

// The rules feed calls on both sides of usePersonalDetailsByLogins. React Compiler only caches such a value when a hook returns it.
function usePolicyApprovalWorkflowRules(policyID: string | undefined) {
    const [rulesCollection] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: (rules: OnyxCollection<Rule>) => filterRulesForPolicy(rules, policyID)});
    const approvalWorkflowRules = getApprovalWorkflowRulesForPolicy(rulesCollection, policyID);
    return {rulesCollection, approvalWorkflowRules};
}

type UseApprovalWorkflowsResult = {
    /** Every approval workflow the workspace's data describes, derived from the policy employees or the approval-workflow rules */
    approvalWorkflows: ApprovalWorkflow[];

    /** The subset of `approvalWorkflows` the Workflows tab displays: only the default workflow unless the workspace uses advanced approvals */
    filteredApprovalWorkflows: ApprovalWorkflow[];

    /**
     * The workflows the workspace's approval mode actually enforces, with every member on the workflow that governs
     * them. Read this wherever a member's approver is surfaced, so a workflow the workspace has stopped enforcing
     * isn't presented as if it still applied.
     */
    enforcedApprovalWorkflows: ApprovalWorkflow[];

    /** List of available members that can be selected in a workflow */
    availableMembers: Member[];

    /** Emails that are already used as approvers in the configured workflows */
    usedApproverEmails: string[];

    /** Whether the workspace has a custom (advanced) approval workflow on top of the plain default one */
    isAdvanceApproval: boolean;

    /**
     * The pending state of each member's approver while a change to it is in flight, keyed by member email. Read this
     * alongside the approver itself, since the change lands in a different place depending on whether the workspace uses
     * approval workflow rules.
     */
    approverPendingActionByMemberEmail: Record<string, PendingAction>;

    /** Whether the workspace's approval workflows are read from and saved as approval workflow rules rather than `employeeList` */
    shouldUseApprovalWorkflowRules: boolean;

    /** The workspace's approval-workflow rules, exposed so consumers don't need a second `RULE` subscription */
    rulesCollection: OnyxCollection<Rule>;
};

/**
 * Derives approval workflows from policy employees, or from approval rules when the policy uses them.
 *
 * Prefer `isAdvanceApproval` over `policy.approvalMode`: the stored value is updated optimistically and can drift from the actual workflow structure.
 */
function useApprovalWorkflows(policy: OnyxEntry<Policy>): UseApprovalWorkflowsResult {
    const policyID = policy?.id;
    const {localeCompare} = useLocalize();
    const shouldUseRules = useShouldUseApprovalWorkflowRules(policy);
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const {rulesCollection, approvalWorkflowRules} = usePolicyApprovalWorkflowRules(policyID);
    const [hasLoadedMembers = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${getNonEmptyStringOnyxID(policyID)}`, {
        selector: hasLoadedPolicyMembersSelector,
    });

    const personalDetails = usePersonalDetailsByLogins(getApprovalWorkflowLogins(policy, approvalWorkflowRules));
    const {
        approvalWorkflows: convertedApprovalWorkflows,
        availableMembers,
        usedApproverEmails,
    } = getApprovalWorkflows({
        policy,
        personalDetails,
        localeCompare,
        currentUserLogin,
        rules: approvalWorkflowRules,
        shouldUseRules,
        hasLoadedMembers,
    });

    // Rules saves mark the rules, not the employees, so the workflows show the rules' pending state and errors
    const approvalWorkflows = shouldUseRules
        ? convertedApprovalWorkflows.map((workflow) => {
              const {pendingAction, errors} = getApprovalWorkflowRulesOfflineFeedback(workflow.members, rulesCollection);
              return {...workflow, pendingAction: workflow.pendingAction ?? pendingAction, errors};
          })
        : convertedApprovalWorkflows;

    const isAdvanceApproval = (approvalWorkflows.length > 1 || (approvalWorkflows?.at(0)?.approvers ?? []).length > 1) && isControlPolicy(policy);

    const filteredApprovalWorkflows = getEnforcedApprovalWorkflows(approvalWorkflows, policy, shouldUseRules);
    const enforcedApprovalWorkflows = getEnforcedApprovalWorkflowsForMembers(approvalWorkflows, policy, shouldUseRules);

    return {
        approvalWorkflows,
        filteredApprovalWorkflows,
        enforcedApprovalWorkflows,
        availableMembers,
        usedApproverEmails,
        isAdvanceApproval,
        approverPendingActionByMemberEmail: getApproverPendingActionByMemberEmail(policy, enforcedApprovalWorkflows, shouldUseRules ? rulesCollection : undefined),
        shouldUseApprovalWorkflowRules: shouldUseRules,
        rulesCollection,
    };
}

export default useApprovalWorkflows;
