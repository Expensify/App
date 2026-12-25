import ONYXKEYS from '@src/ONYXKEYS';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxKey} from 'react-native-onyx';

import OnyxCache from 'react-native-onyx/dist/OnyxCache';

let isInstalled = false;

/**
 * Onyx compares a new value with its cached one and skips the save when they are equal. Code that edits the cached
 * value in place makes them equal, so the edit is shown but never reaches the disk. This calls back when that happens.
 * It keeps a JSON copy of every cached value, so only use it in tests and development builds.
 */
function detectSkippedOnyxSaves(onSkippedSave: (key: OnyxKey) => void) {
    // Installing it again would wrap the cache methods twice and report every skipped save twice
    if (isInstalled) {
        return;
    }
    isInstalled = true;

    const cachedCopies = new WeakMap<WeakKey, string>();
    const set = OnyxCache.set.bind(OnyxCache);
    const merge = OnyxCache.merge.bind(OnyxCache);
    const hydrate = OnyxCache.hydrate.bind(OnyxCache);
    const hasValueChanged = OnyxCache.hasValueChanged.bind(OnyxCache);

    // Session/index.ts stamps creationDate on the cached session on purpose, and it is not meant to be saved
    const serialize = (key: OnyxKey, value: unknown): string | undefined => {
        try {
            return JSON.stringify(value, key === ONYXKEYS.SESSION ? (name, field: unknown) => (name === 'creationDate' ? undefined : field) : undefined);
        } catch {
            // This runs inside the Onyx write, so a value that can't be serialized is not tracked instead of breaking the write
            return undefined;
        }
    };

    const rememberCachedValue = (key: OnyxKey) => {
        const value: unknown = OnyxCache.get(key);
        if (!value || typeof value !== 'object') {
            return;
        }
        const copy = serialize(key, value);
        if (copy !== undefined) {
            cachedCopies.set(value, copy);
        }
    };

    OnyxCache.set = (key, value) => {
        const result = set(key, value);
        rememberCachedValue(key);
        return result;
    };

    OnyxCache.merge = (data) => {
        merge(data);
        for (const key of ObjectUtils.typedKeys(data)) {
            rememberCachedValue(key);
        }
    };

    OnyxCache.hydrate = (data) => {
        hydrate(data);
        for (const key of ObjectUtils.typedKeys(data)) {
            rememberCachedValue(key);
        }
    };

    OnyxCache.hasValueChanged = (key, value) => {
        const hasChanged = hasValueChanged(key, value);
        const cachedValue: unknown = OnyxCache.get(key);
        if (!hasChanged && cachedValue && typeof cachedValue === 'object') {
            const cachedCopy = cachedCopies.get(cachedValue);
            if (cachedCopy !== undefined && cachedCopy !== serialize(key, cachedValue)) {
                rememberCachedValue(key);
                onSkippedSave(key);
            }
        }
        return hasChanged;
    };
}

export default detectSkippedOnyxSaves;
