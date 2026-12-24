import ONYXKEYS from '@src/ONYXKEYS';

import {approvalRulesByPolicyIDSelector} from '@selectors/Rule';

import useOnyx from './useOnyx';

function usePolicyApprovalRules(policyID: string | undefined) {
    const [policyApprovalRules] = useOnyx(ONYXKEYS.COLLECTION.RULE, {
        selector: (rules) => (policyID ? approvalRulesByPolicyIDSelector(rules)[policyID] : undefined),
    });
    return policyApprovalRules;
}

export default usePolicyApprovalRules;
