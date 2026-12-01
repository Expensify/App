import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

function usePolicyRules(policyID: string | undefined) {
    const [policyRules] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_RULES_BY_POLICY_ID, {selector: (rulesByPolicyID) => (policyID ? rulesByPolicyID?.[policyID] : undefined)});
    return policyRules;
}

export default usePolicyRules;
