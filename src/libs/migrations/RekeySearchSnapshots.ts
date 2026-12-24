/** Keeps cached searches available when their recorded query receives a different hash after an App update. */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

export default async function RekeySearchSnapshots(): Promise<void> {
    const snapshots = await readOnceOnyxValue(ONYXKEYS.COLLECTION.SNAPSHOT);
    const access = await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS);
    const updates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>> = [];
    const movedKeys = new Set<string>();
    for (const [key, snapshot] of Object.entries(snapshots ?? {})) {
        const inputQuery = snapshot?.search?.inputQuery;
        if (!snapshot || typeof inputQuery !== 'string' || !inputQuery) {
            continue;
        }
        const query = buildSearchQueryJSON(inputQuery);
        const hasRepeatedClauses = [CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS].some(
            (filterKey) => (query?.flatFilters.filter(({key: keyInQuery}) => keyInQuery === filterKey).length ?? 0) > 1,
        );
        const newKey = query ? (`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const) : undefined;
        if (!query || !newKey || !hasRepeatedClauses || key === newKey) {
            continue;
        }

        // The old hash can also belong to a different, shorter query. Only the recorded query identifies these rows.
        const shouldCopySnapshot = !snapshots?.[newKey] && !movedKeys.has(newKey);
        if (shouldCopySnapshot) {
            updates.push({onyxMethod: Onyx.METHOD.SET, key: newKey, value: {...snapshot, search: {...snapshot.search, hash: query.hash}}});
            movedKeys.add(newKey);
        }
        const oldHash = key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length);
        updates.push({onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${oldHash}`, value: null});
        updates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS,
            value: {[oldHash]: null, ...(shouldCopySnapshot && !access?.[query.hash] && {[query.hash]: access?.[oldHash] ?? {lastAccessed: 0, isPinned: false}})},
        });
    }
    if (updates.length === 0) {
        return;
    }
    try {
        await Onyx.update(updates);
        Log.info('[Migrate Onyx] Ran RekeySearchSnapshots migration');
    } catch (error) {
        // A cache migration must not prevent the App from starting. It can retry on the next launch.
        Log.warn('[Migrate Onyx] RekeySearchSnapshots failed', {error});
    }
}
