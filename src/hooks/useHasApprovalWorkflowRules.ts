/**
 * Whether approval workflow rules route a workspace's reports. The selector reduces the rules to that answer, so a
 * consumer only re-renders when it changes.
 */
import {hasApprovalWorkflowRules} from '@libs/WorkflowUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

function useHasApprovalWorkflowRules(policyID: string | undefined): boolean {
    const [hasRules] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID, {
        selector: (approvalRulesByPolicyID) => hasApprovalWorkflowRules(policyID ? approvalRulesByPolicyID?.[policyID] : undefined, policyID),
    });
    return !!hasRules;
}

export default useHasApprovalWorkflowRules;
