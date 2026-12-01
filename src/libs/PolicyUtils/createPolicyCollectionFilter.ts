/**
 * Filters the policy collection for one question and shares the result between every caller. Each policy_ write wakes
 * dozens of subscribers that filter every policy, which on accounts with thousands of workspaces costs hundreds of
 * milliseconds per write. Here a write rechecks only the policies it replaced.
 */
import createCollectionSelector from '@libs/createCollectionSelector';

import type {Policy} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

// Callers ask about one login, sometimes once online and once offline.
const DEFAULT_MAX_PARAM_COMBINATIONS = 2;

function collectMatches(matches: ReadonlyMap<string, Policy | undefined>): readonly Policy[] {
    const result: Policy[] = [];
    for (const policy of matches.values()) {
        if (policy) {
            result.push(policy);
        }
    }
    return result;
}

/** Returns the policies matching `isMatch`, in collection order. `isMatch` must read nothing but its arguments. */
function createPolicyCollectionFilter<TParams extends readonly unknown[]>(
    isMatch: (policy: Policy, ...params: TParams) => boolean,
    maxSize = DEFAULT_MAX_PARAM_COMBINATIONS,
): (policies: OnyxCollection<Policy> | null, ...params: TParams) => readonly Policy[] {
    const selectMember = (policy: OnyxEntry<Policy>, ...params: TParams): Policy | undefined => (policy && isMatch(policy, ...params) ? policy : undefined);
    const filter = createCollectionSelector({selectMember, combine: collectMatches, maxSize});
    return (policies, ...params) => filter(policies ?? undefined, ...params);
}

export default createPolicyCollectionFilter;
