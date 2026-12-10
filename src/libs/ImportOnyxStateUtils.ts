import type {OnyxCollectionKey, OnyxCollectionValuesMapping} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import type OnyxState from '@src/types/onyx/OnyxState';
import type CollectionDataSet from '@src/types/utils/CollectionDataSet';

import type {OnyxInputValue} from 'react-native-onyx';

import cloneDeep from 'lodash/cloneDeep';

import {clearOnyxStateBeforeImport, importOnyxCollectionState, importOnyxRegularState} from './actions/ImportOnyxState';
import {isRecord} from './ObjectUtils';

// List of Onyx keys from the .txt file we want to keep for the local override.
// PRESERVED_USER_SESSION/PRESERVED_ACCOUNT are local-only restoration state that the import flow
// has just populated with the real session/account. They must be dropped from the imported dump,
// otherwise a dump exported while in imported-state mode overwrites them and exiting imported state
// would restore that (masked) value as the user's SESSION, invalidating their real login.
const keysToOmit = [
    ONYXKEYS.ACTIVE_CLIENTS,
    ONYXKEYS.FREQUENTLY_USED_EMOJIS,
    ONYXKEYS.NETWORK,
    ONYXKEYS.CREDENTIALS,
    ONYXKEYS.PREFERRED_THEME,
    ONYXKEYS.PRESERVED_USER_SESSION,
    ONYXKEYS.PRESERVED_ACCOUNT,
    ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED,
    ...Object.values(ONYXKEYS.DERIVED),
];

function transformNumericKeysToArray<T>(data: T): T | Record<string, unknown> | unknown[] {
    const dataCopy = cloneDeep(data);
    if (!isRecord(dataCopy)) {
        return Array.isArray(dataCopy) ? dataCopy.map((item: unknown) => transformNumericKeysToArray(item)) : dataCopy;
    }

    const record: Record<string, unknown> = dataCopy;
    const keys = Object.keys(record);

    if (keys.length === 0) {
        return record;
    }
    const allKeysAreNumeric = keys.every((key) => !Number.isNaN(Number(key)));
    const keysAreSequential = keys.every((key, index) => parseInt(key, 10) === index);
    if (allKeysAreNumeric && keysAreSequential) {
        return keys.map((key) => transformNumericKeysToArray(record[key]));
    }

    for (const key in record) {
        if (key in record) {
            record[key] = transformNumericKeysToArray(record[key]);
        }
    }

    return record;
}

function cleanAndTransformState(state: string): OnyxState {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the file is user-provided with no runtime schema; a file holding null must still fail in Object.keys so the import shows the invalid-file message before it clears anything
    const parsedState = JSON.parse(state) as Record<string, unknown>;

    for (const key of Object.keys(parsedState)) {
        const shouldOmit = keysToOmit.some((onyxKey) => key.startsWith(onyxKey));

        if (shouldOmit) {
            delete parsedState[key];
        }
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the transform runs on the whole parsed file, so its result is only known to be an Onyx state at runtime
    const transformedState = transformNumericKeysToArray(parsedState) as OnyxState;
    return transformedState;
}

function importState(transformedState: OnyxState): Promise<void> {
    const collectionKeys = [...new Set(Object.values(ONYXKEYS.COLLECTION))];
    const collectionsMap = new Map<keyof OnyxCollectionValuesMapping, CollectionDataSet<OnyxCollectionKey>>();
    const regularState: OnyxState = {};

    for (const [key, value] of Object.entries(transformedState)) {
        const collectionKey = collectionKeys.find((cKey) => key.startsWith(cKey));
        if (collectionKey) {
            if (!collectionsMap.has(collectionKey)) {
                collectionsMap.set(collectionKey, {});
            }

            const collection = collectionsMap.get(collectionKey);
            if (!collection) {
                continue;
            }

            // Same string as key, typed as a member of the collection it starts with.
            const collectionMemberKey: `${OnyxCollectionKey}${string}` = `${collectionKey}${key.slice(collectionKey.length)}`;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the values come from a user-provided state file with no runtime schema
            collection[collectionMemberKey] = value as OnyxInputValue<OnyxCollectionValuesMapping[OnyxCollectionKey]>;
        } else {
            regularState[key] = value;
        }
    }

    return clearOnyxStateBeforeImport()
        .then(() => importOnyxCollectionState(collectionsMap))
        .then(() => importOnyxRegularState(regularState));
}

export {cleanAndTransformState, importState, transformNumericKeysToArray};
