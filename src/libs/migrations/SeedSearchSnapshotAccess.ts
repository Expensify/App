import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchSnapshotAccess} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

/**
 * Snapshots cached before their use was tracked can't be evicted, so they get access records as the least recently used ones.
 * They stay readable offline until the next tracked search evicts them down to the cap.
 */
export default async function SeedSearchSnapshotAccess(): Promise<void> {
    if ((await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)) !== undefined) {
        return;
    }
    const snapshots = await readOnceOnyxValue(ONYXKEYS.COLLECTION.SNAPSHOT);
    const access: SearchSnapshotAccess = {};
    for (const key of Object.keys(snapshots ?? {})) {
        access[key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length)] = {lastAccessed: 0, isPinned: false};
    }
    await Onyx.update([{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, value: access}]);
    Log.info('[Migrate Onyx] Ran SeedSearchSnapshotAccess migration');
}
