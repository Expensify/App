import type {OnyxCollectionKey, OnyxCollectionValuesMapping} from '@src/ONYXKEYS';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

/**
 * Adapts existing helpers that use collection-shaped arguments. A keyed lookup subscribes to
 * the member, and only enumeration subscribes to the collection. Use within a selector call.
 */
function selectOnyxCollection<TKey extends OnyxCollectionKey>(state: OnyxStateView, prefix: TKey): NonNullable<OnyxCollection<OnyxCollectionValuesMapping[TKey]>> {
    function isMember(key: string | symbol): key is `${TKey}${string}` {
        return typeof key === 'string' && key !== prefix && key.startsWith(prefix);
    }

    return new Proxy(
        {},
        {
            get: (_target, key) => (isMember(key) ? state[key] : undefined),
            has: (_target, key) => isMember(key) && state[key] !== undefined,
            ownKeys: () => Object.keys(state[prefix] ?? {}),
            getOwnPropertyDescriptor: (_target, key) => {
                const descriptor = isMember(key) ? Object.getOwnPropertyDescriptor(state[prefix] ?? {}, key) : undefined;
                return descriptor && {...descriptor, configurable: true};
            },
        },
    );
}

export default selectOnyxCollection;
