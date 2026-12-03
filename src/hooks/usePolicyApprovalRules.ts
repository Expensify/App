import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

function usePolicyApprovalRules(policyID: string | undefined) {
    const [policyApprovalRules] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID, {
        selector: (approvalRulesByPolicyID) => (policyID ? approvalRulesByPolicyID?.[policyID] : undefined),
    });
    return policyApprovalRules;
}

export default usePolicyApprovalRules;
