/**
 * Wraps Onyx's useOnyxState so that on a Search screen, selectors read snapshot-compatible keys from the current Search snapshot instead of live data.
 * Collections read from one snapshot are cached so they keep the same reference.
 */
import {SearchQueryContext, SearchShouldUseLiveDataContext} from '@components/Search/SearchContext';
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import isSnapshotCompatibleKey from '@libs/SnapshotUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import type {OnyxKey, OnyxStateView, UseOnyxStateOptions, UseOnyxStateSelector} from 'react-native-onyx';

import {use} from 'react';
// eslint-disable-next-line no-restricted-imports -- this wrapper is the one place that may import the Onyx hook
import {useOnyxState as useOnyxStateWithoutSnapshots} from 'react-native-onyx';

import {getSnapshotKeyData as getKeyData} from './useOnyx';

type SnapshotKey = `${typeof ONYXKEYS.COLLECTION.SNAPSHOT}${string}`;

const collectionsBySnapshotData = new WeakMap<NonNullable<SearchResults['data']>, Map<OnyxKey, unknown>>();

function getSnapshotKeyData(snapshot: SearchResults | undefined, key: OnyxKey): unknown {
    const data = snapshot?.data;
    if (!snapshot || !data) {
        return undefined;
    }
    if (!key.endsWith('_')) {
        return getKeyData<OnyxKey, unknown>(snapshot, key);
    }

    let collections = collectionsBySnapshotData.get(data);
    if (!collections) {
        collections = new Map();
        collectionsBySnapshotData.set(data, collections);
    }
    if (!collections.has(key)) {
        collections.set(key, getKeyData<OnyxKey, unknown>(snapshot, key));
    }
    return collections.get(key);
}

function createSnapshotStateView(state: OnyxStateView, snapshotKey: SnapshotKey): OnyxStateView {
    const read = (key: string | symbol): unknown => {
        if (typeof key !== 'string') {
            return undefined;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a state view takes any string and returns undefined for a key Onyx does not hold
        const onyxKey = key as OnyxKey;
        if (!isSnapshotCompatibleKey(onyxKey, CONST.SEARCH.SNAPSHOT_ONYX_KEYS)) {
            return state[onyxKey];
        }
        return getSnapshotKeyData(state[snapshotKey], onyxKey);
    };

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the Proxy answers every key, which the type of its empty target cannot express
    return new Proxy(
        {},
        {
            get: (_target, key) => read(key),
            has: (_target, key) => read(key) !== undefined,
            set: (_target, key, value) => Reflect.set(state, key, value),
            deleteProperty: (_target, key) => Reflect.deleteProperty(state, key),
            defineProperty: (_target, key, descriptor) => Reflect.defineProperty(state, key, descriptor),
            // Onyx's view throws on enumeration because a list of keys can't be recorded as a dependency, so a
            // selector that enumerated would never update. Pass enumeration through to it so `Object.keys(state)`
            // or a spread fails the same way on Search instead of quietly returning no keys.
            ownKeys: () => Reflect.ownKeys(state),
            getOwnPropertyDescriptor: (_target, key) => Reflect.getOwnPropertyDescriptor(state, key),
        },
    ) as OnyxStateView;
}

function useSearchSnapshotKey(shouldUseLiveData = false): SnapshotKey | undefined {
    const isOnSearch = useIsOnSearch();
    if (!isOnSearch || shouldUseLiveData) {
        return undefined;
    }

    const {currentSearchHash} = use(SearchQueryContext);
    const shouldScreenUseLiveData = use(SearchShouldUseLiveDataContext);
    if (!currentSearchHash || shouldScreenUseLiveData) {
        return undefined;
    }
    return `${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchHash}`;
}

type UseOnyxStateWithSnapshotsOptions<TReturnValue> = UseOnyxStateOptions<TReturnValue> & {
    shouldUseLiveData?: boolean;
};

const useOnyxState = <TReturnValue>(selector: UseOnyxStateSelector<TReturnValue>, options?: UseOnyxStateWithSnapshotsOptions<TReturnValue>): TReturnValue => {
    const {shouldUseLiveData = false, ...onyxOptions} = options ?? {};
    const snapshotKey = useSearchSnapshotKey(shouldUseLiveData);

    const snapshotAwareSelector: UseOnyxStateSelector<TReturnValue> = snapshotKey ? (state) => selector(createSnapshotStateView(state, snapshotKey)) : selector;

    return useOnyxStateWithoutSnapshots(snapshotAwareSelector, onyxOptions);
};

export default useOnyxState;
export {useSearchSnapshotKey};
