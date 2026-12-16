import ONYXKEYS from '@src/ONYXKEYS';
import type Policy from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

type PolicySelector = Pick<Policy, 'id' | 'type' | 'autoReporting' | 'outputCurrency'>;

const policySelector = (policy: OnyxEntry<Policy>): PolicySelector | undefined =>
    policy
        ? {
              id: policy.id,
              type: policy.type,
              autoReporting: policy.autoReporting,
              outputCurrency: policy.outputCurrency,
          }
        : undefined;

function usePersonalPolicy() {
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const [personalPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`, {selector: policySelector});
    return personalPolicy;
}

export default usePersonalPolicy;
