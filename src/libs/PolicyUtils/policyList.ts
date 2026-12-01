/**
 * Lists the workspaces in a policy collection once per collection snapshot, so code that loops over every workspace
 * for each item in a list (for example each selected report in Search) doesn't copy the whole collection every time.
 */
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

const policyListByCollection = new WeakMap<NonNullable<OnyxCollection<Policy>>, readonly Policy[]>();

/** The workspaces in a policy collection as an array, skipping empty entries. The array is shared between callers, so it is read-only. */
function getPolicyList(policies: OnyxCollection<Policy>): readonly Policy[] {
    if (!policies) {
        return [];
    }

    const cachedPolicyList = policyListByCollection.get(policies);
    if (cachedPolicyList) {
        return cachedPolicyList;
    }

    const policyList = Object.values(policies).filter((policy): policy is Policy => !!policy);

    // Onyx freezes each collection snapshot and hands out a new object when a workspace changes, so the list of a
    // frozen collection can be reused. A collection that isn't frozen could still change, so it isn't cached.
    if (Object.isFrozen(policies)) {
        policyListByCollection.set(policies, policyList);
    }
    return policyList;
}

// eslint-disable-next-line import/prefer-default-export -- PolicyUtils/index.ts re-exports its modules with `export *`, which skips default exports.
export {getPolicyList};
