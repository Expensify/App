/**
 * Shares the result of a scan over the whole policy collection between every caller that asks the same question about
 * the same collection. Each policy_ write wakes dozens of subscribers that filter every policy the same way, which on
 * accounts with thousands of workspaces costs hundreds of milliseconds per write.
 */
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

type PolicyCollectionMemo<TResult> = (policies: OnyxCollection<Policy> | null | undefined, cacheKey: string, compute: () => TResult) => TResult;

/**
 * Onyx hands every subscriber the same frozen snapshot of a collection until it changes, so the snapshot identifies one
 * version of the data. A collection that isn't frozen may still be changed by its owner after the call, so it's never cached.
 */
function createPolicyCollectionMemo<TResult>(): PolicyCollectionMemo<TResult> {
    const resultsByCollection = new WeakMap<NonNullable<OnyxCollection<Policy>>, Map<string, TResult>>();

    return (policies, cacheKey, compute) => {
        if (!policies || !Object.isFrozen(policies)) {
            return compute();
        }

        let results = resultsByCollection.get(policies);
        if (!results) {
            results = new Map();
            resultsByCollection.set(policies, results);
        }
        const cachedResult = results.get(cacheKey);
        if (cachedResult !== undefined) {
            return cachedResult;
        }

        const result = compute();
        results.set(cacheKey, result);
        return result;
    };
}

export default createPolicyCollectionMemo;
