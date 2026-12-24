/**
 * Whether approval workflow rules route a workspace's reports. The selector reduces the rules to that answer, so a
 * consumer only re-renders when it changes.
 */
import {hasApprovalWorkflowRules} from '@libs/WorkflowUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import {approvalRulesByPolicyIDSelector} from '@selectors/Rule';

import useOnyx from './useOnyx';

function useHasApprovalWorkflowRules(policyID: string | undefined): boolean {
    const [hasRules] = useOnyx(ONYXKEYS.COLLECTION.RULE, {
        selector: (rules) => hasApprovalWorkflowRules(policyID ? approvalRulesByPolicyIDSelector(rules)[policyID] : undefined, policyID),
    });
    return !!hasRules;
}

export default useHasApprovalWorkflowRules;
