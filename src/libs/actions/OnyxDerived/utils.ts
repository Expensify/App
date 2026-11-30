import type {OnyxDerivedKey, OnyxKey} from '@src/ONYXKEYS';

import type {OnyxInput, OnyxValue} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import OnyxCache from 'react-native-onyx/dist/OnyxCache';

/**
 * Check whether a specific dependency key triggered the current OnyxDerived compute.
 *
 * This reads `triggeredKeys` (every dependency that fired) rather than `sourceValues` (only the ones
 * that produced a non-empty delta), so a dependency cleared to `undefined` — or a collection with no
 * changed members — is still correctly reported as having triggered.
 */
const hasKeyTriggeredCompute = (key: OnyxKey, triggeredKeys: Set<OnyxKey> | undefined): boolean => triggeredKeys?.has(key) ?? false;

/**
 * Set a derived value in Onyx
 * As a performance optimization, it skips the cache check
 * For derived values, we fully control their lifecycle and recompute them when any dependency changes - so we don’t need a deep comparison
 */
const setDerivedValue = (key: OnyxDerivedKey, value: OnyxInput<OnyxDerivedKey>) =>
    Onyx.set(key, value, {
        skipCacheCheck: true,
    });

/**
 * The derived value as Onyx stored it, with null and undefined properties removed. The next compute must build on this copy
 * so the entries it carries over are the objects Onyx holds and unchanged parts of the next write are skipped.
 */
const getStoredDerivedValue = <TKey extends OnyxDerivedKey>(key: TKey) =>
    // OnyxCache.get is typed for any key, but the cache only ever holds this key's value, so we narrow it back here.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    OnyxCache.get(key) as OnyxValue<TKey>;

export {getStoredDerivedValue, hasKeyTriggeredCompute, setDerivedValue};
