import ONYXKEYS from '@src/ONYXKEYS';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxKey} from 'react-native-onyx';

import OnyxCache from 'react-native-onyx/dist/OnyxCache';

/**
 * Onyx compares a new value with its cached one and skips the save when they are equal. Code that edits the cached
 * value in place makes them equal, so the edit is shown but never reaches the disk. This fails the test when that happens.
 */
const cachedCopies = new WeakMap<WeakKey, string>();
const skippedKeys = new Set<string>();
const set = OnyxCache.set.bind(OnyxCache);
const merge = OnyxCache.merge.bind(OnyxCache);
const hasValueChanged = OnyxCache.hasValueChanged.bind(OnyxCache);

function serialize(key: OnyxKey, value: unknown): string {
    // Session/index.ts stamps creationDate on the cached session on purpose, and it is not meant to be saved
    return JSON.stringify(value, key === ONYXKEYS.SESSION ? (name, field: unknown) => (name === 'creationDate' ? undefined : field) : undefined);
}

function rememberCachedValue(key: OnyxKey) {
    const value: unknown = OnyxCache.get(key);
    if (value && typeof value === 'object') {
        cachedCopies.set(value, serialize(key, value));
    }
}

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

OnyxCache.hasValueChanged = (key, value) => {
    const hasChanged = hasValueChanged(key, value);
    const cachedValue: unknown = OnyxCache.get(key);
    if (!hasChanged && cachedValue && typeof cachedValue === 'object') {
        const cachedCopy = cachedCopies.get(cachedValue);
        if (cachedCopy !== undefined && cachedCopy !== serialize(key, cachedValue)) {
            skippedKeys.add(key);
        }
    }
    return hasChanged;
};

afterEach(() => {
    const keys = [...skippedKeys];
    skippedKeys.clear();
    if (keys.length > 0) {
        throw new Error(`Onyx skipped saving ${keys.join(', ')} because the cached value was edited in place. Edit a copy instead.`);
    }
});
