import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {hasApprovalWorkflowRules, hasApprovalWorkflowWithNonMemberApprover} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {hasLoadedPolicyMembersSelector} from '@selectors/Policy';
import {emailSelector} from '@selectors/Session';

import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePolicyApprovalRules from './usePolicyApprovalRules';

/**
 * Whether the current user should see a red dot for a workflow on this workspace whose approver is no longer a member.
 * The policy read goes through a selector that reduces it to the answer, so a consumer only re-renders when it changes.
 */
function useHasApprovalWorkflowWithNonMemberApprover(policyID: string | undefined): boolean {
    const {isBetaEnabled} = usePermissions();
    const isMultipleApproversBetaEnabled = isBetaEnabled(CONST.BETAS.MULTIPLE_APPROVERS);
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [hasLoadedMembers = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${getNonEmptyStringOnyxID(policyID)}`, {
        selector: hasLoadedPolicyMembersSelector,
    });

    const policyApprovalRules = usePolicyApprovalRules(policyID);
    const rules = isMultipleApproversBetaEnabled ? getApprovalWorkflowRulesForPolicy(policyApprovalRules, policyID) : undefined;
    const hasPolicyApprovalWorkflowRules = hasApprovalWorkflowRules(policyApprovalRules, policyID);

    const policySelector = (policy: OnyxEntry<Policy>) =>
        hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin, rules, hasPolicyApprovalWorkflowRules, isMultipleApproversBetaEnabled, hasLoadedMembers});
    const [hasNonMemberApprover] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: policySelector});

    return !!hasNonMemberApprover;
}

export default useHasApprovalWorkflowWithNonMemberApprover;
