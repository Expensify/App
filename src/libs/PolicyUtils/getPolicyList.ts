/** Lists the workspaces of a policy collection once per Onyx snapshot, so per-item loops don't copy the collection each time. */
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

const policyListByCollection = new WeakMap<NonNullable<OnyxCollection<Policy>>, readonly Policy[]>();

/** Every caller of the same snapshot gets the same array, so it is read-only. */
function getPolicyList(policies: OnyxCollection<Policy>): readonly Policy[] {
    if (!policies) {
        return [];
    }

    const cachedPolicyList = policyListByCollection.get(policies);
    if (cachedPolicyList) {
        return cachedPolicyList;
    }

    const policyList = Object.values(policies).filter((policy): policy is Policy => !!policy);

    // Onyx freezes each snapshot and replaces it on change, so only a frozen collection is safe to cache.
    if (Object.isFrozen(policies)) {
        policyListByCollection.set(policies, policyList);
    }
    return policyList;
}

// eslint-disable-next-line import/prefer-default-export -- PolicyUtils/index.ts re-exports its modules with `export *`, which skips default exports.
export {getPolicyList};
