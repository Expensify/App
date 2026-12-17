import {getDefaultExpensePolicy, getSingleGroupPolicyID} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';
import usePreferredPolicy from './usePreferredPolicy';

export default function useDefaultExpensePolicy() {
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const {isRestrictedToPreferredPolicy, preferredPolicyID} = usePreferredPolicy();
    const {login = ''} = useCurrentUserPersonalDetails();
    const [preferredPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${preferredPolicyID}`);

    // Selector returns only the qualifying policy ID — stable value, prevents re-renders
    const [singleGroupPolicyID] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => getSingleGroupPolicyID(policies, login),
    });

    // Per-key lookup for the single group policy (only fires when that specific policy changes)
    const [singleGroupPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${singleGroupPolicyID}`);

    return getDefaultExpensePolicy({preferredPolicy, isRestrictedToPreferredPolicy, activePolicy, singleGroupPolicy, login});
}
