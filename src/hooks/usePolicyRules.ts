import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

/** The rules of one workspace, so callers don't scan every rule on the account. */
function usePolicyRules(policyID: string | undefined) {
    const [policyRules] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_RULES_BY_POLICY_ID, {selector: (rulesByPolicyID) => (policyID ? rulesByPolicyID?.[policyID] : undefined)});
    return policyRules;
}

export default usePolicyRules;
