import {SearchQueryContext, SearchShouldUseLiveDataContext} from '@components/Search/SearchContext';
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import {isRecord} from '@libs/ObjectUtils';
import {getSnapshotPersonalDetailsList} from '@libs/PersonalDetailsCollection';
import isSnapshotCompatibleKey from '@libs/SnapshotUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import type {OnyxKey, OnyxValue, UseOnyxOptions} from 'react-native-onyx';

import {use} from 'react';
// eslint-disable-next-line no-restricted-imports
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

type UseOnyxWithoutSnapshots = typeof useOnyxWithoutSnapshots;

// Every Search row reads personal details, so rows share one copy per snapshot write instead of each building its own
const snapshotPersonalDetailsCache = new WeakMap<Record<string, unknown>, unknown>();

// Reads key data from a snapshot that Onyx hands to a selector as an untyped value
const readSnapshotKeyData = <TKey extends OnyxKey, TReturnValue>(snapshotData: unknown, key: TKey): TReturnValue => {
    const data: Record<string, unknown> = isRecord(snapshotData) && isRecord(snapshotData.data) ? snapshotData.data : {};
    // Snapshots can carry personal details as the legacy `personalDetailsList` map, so collection reads fall back to it
    const legacyPersonalDetails = key.startsWith(ONYXKEYS.COLLECTION.PERSONAL_DETAILS) ? getSnapshotPersonalDetailsList(data) : undefined;
    const isPersonalDetailsCollection = key.startsWith(ONYXKEYS.COLLECTION.PERSONAL_DETAILS) && key.endsWith('_');
    let keyData: unknown;
    if (isPersonalDetailsCollection && snapshotPersonalDetailsCache.has(data)) {
        keyData = snapshotPersonalDetailsCache.get(data);
    } else if (key.endsWith('_')) {
        // Create object to store matching entries
        const result: Record<string, unknown> = {};
        const prefix = key;

        for (const [accountID, value] of Object.entries(legacyPersonalDetails ?? {})) {
            result[`${prefix}${accountID}`] = value;
        }

        // Get all keys that start with the prefix
        for (const [dataKey, value] of Object.entries(data)) {
            if (!dataKey.startsWith(prefix)) {
                continue;
            }
            result[dataKey] = value;
        }
        keyData = Object.keys(result).length > 0 ? result : undefined;
        if (isPersonalDetailsCollection) {
            snapshotPersonalDetailsCache.set(data, keyData);
        }
    } else {
        keyData = data[key] ?? legacyPersonalDetails?.[key.slice(ONYXKEYS.COLLECTION.PERSONAL_DETAILS.length)];
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the snapshot holds server data under Onyx key strings, so nothing at runtime proves the type the caller reads
    return keyData as TReturnValue;
};

// Helper function to get key data from snapshot
const getKeyData: <TKey extends OnyxKey, TReturnValue>(snapshotData: SearchResults, key: TKey) => TReturnValue = readSnapshotKeyData;

/**
 * Custom hook for accessing and subscribing to Onyx data with search snapshot support
 */
const useOnyx: UseOnyxWithoutSnapshots = <TKey extends OnyxKey, TReturnValue = OnyxValue<TKey>>(key: TKey, options?: UseOnyxOptions<TKey, TReturnValue>) => {
    const isSnapshotCompatible = isSnapshotCompatibleKey(key, CONST.SEARCH.SNAPSHOT_ONYX_KEYS);
    const isOnSearch = useIsOnSearch();

    let currentSearchHash: number | undefined;
    let shouldUseLiveData = false;
    if (isOnSearch && isSnapshotCompatible) {
        const {currentSearchHash: searchContextCurrentSearchHash} = use(SearchQueryContext);
        currentSearchHash = searchContextCurrentSearchHash;
        shouldUseLiveData = use(SearchShouldUseLiveDataContext);
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- one hook call reads either `key` or the snapshot key, so its selector is typed for any key; outside the snapshot Onyx still passes it the value of `key`
    const useOnyxOptions = options as UseOnyxOptions<OnyxKey, TReturnValue> | undefined;
    const {selector: selectorProp, ...optionsWithoutSelector} = useOnyxOptions ?? {};

    // Determine if we should use snapshot data based on search state and key
    const shouldUseSnapshot = isOnSearch && !!currentSearchHash && isSnapshotCompatible && !shouldUseLiveData;

    // Selects the key out of the snapshot, so a write to another snapshot key does not re-render the reader.
    const selector = !shouldUseSnapshot
        ? selectorProp
        : (data: OnyxValue<OnyxKey> | undefined) => {
              // The key's value inside the snapshot; with no selector it is what the caller reads
              if (selectorProp) {
                  return selectorProp(readSnapshotKeyData<OnyxKey, OnyxValue<OnyxKey>>(data, key));
              }
              return readSnapshotKeyData<OnyxKey, TReturnValue>(data, key);
          };

    const onyxOptions: UseOnyxOptions<OnyxKey, TReturnValue> = {...optionsWithoutSelector, selector};
    const snapshotKey = shouldUseSnapshot ? (`${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchHash}` as OnyxKey) : key;

    return useOnyxWithoutSnapshots<OnyxKey, TReturnValue>(snapshotKey, onyxOptions);
};

export default useOnyx;
export {getKeyData as getSnapshotKeyData};
