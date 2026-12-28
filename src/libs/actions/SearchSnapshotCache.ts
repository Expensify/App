/** Keeps the Search snapshot cache bounded by evicting the least recently used snapshots past CONST.SEARCH.MAX_CACHED_SNAPSHOTS */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';
import {buildCannedSearchQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults, SearchSnapshotAccess} from '@src/types/onyx';

import type {OnyxCollection, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

let allSnapshots: OnyxCollection<SearchResults> = {};
// Expense actions run outside React. Register at startup so their first lazy import can read hydrated searches.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.SNAPSHOT,
    callback: (value) => {
        allSnapshots = value ?? {};
    },
});

function getAllSnapshots(): OnyxCollection<SearchResults> {
    return allSnapshots;
}

/** How many mounted views show each snapshot. A frozen tab stays mounted, so what it shows survives a switch to another tab */
const shownSnapshotCounts = new Map<string, number>();

/** Shown saved or suggested searches. One can be shown before its snapshot exists, so its pin is applied when a request records it */
const shownPinnedHashes = new Set<string>();

/** Each update reads the access record the previous one wrote, so calls fired together don't overwrite each other */
let accessQueue = Promise.resolve();

/** Built on first use, so the query parser doesn't run when this module loads at startup */
let submitDestinationHashes: Set<string> | undefined;

/**
 * The canned Expenses and Invoices searches a submitted expense lands on. Mostly reached by a submit, not by browsing,
 * so other searches push them out, and a submit without them waits for a Search request before the list shows
 */
function getSubmitDestinationHashes(): Set<string> {
    submitDestinationHashes ??= new Set(
        [CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.INVOICE]
            .map((type) => buildSearchQueryJSON(buildCannedSearchQuery({type}))?.hash)
            .filter((hash): hash is number => hash !== undefined)
            .map(String),
    );
    return submitDestinationHashes;
}

/** Snapshots past the cap of their kind, pinned and ordinary capped separately. Submit destinations are never evicted */
function getEvictedHashes(access: SearchSnapshotAccess): string[] {
    const keptHashes = getSubmitDestinationHashes();
    const newestFirst = Object.keys(access)
        .filter((hash) => !shownSnapshotCounts.has(hash) && !keptHashes.has(hash))
        .sort((a, b) => access[b].lastAccessed - access[a].lastAccessed);
    const evictedPinned = newestFirst.filter((hash) => access[hash].isPinned).slice(CONST.SEARCH.MAX_CACHED_PINNED_SNAPSHOTS);
    const evictedOrdinary = newestFirst.filter((hash) => !access[hash].isPinned).slice(CONST.SEARCH.MAX_CACHED_SNAPSHOTS);
    return [...evictedPinned, ...evictedOrdinary];
}

async function updateSnapshotAccess(hashes: number[], isPinned: boolean) {
    try {
        const access: SearchSnapshotAccess = {...(await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS))};
        const accessUpdate: Record<string, SearchSnapshotAccess[string] | null> = {};
        const onyxUpdates: Array<OnyxUpdate<typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];

        const lastAccessed = Date.now();
        for (const hash of hashes) {
            access[hash] = {lastAccessed, isPinned: isPinned || shownPinnedHashes.has(String(hash)) || !!access[hash]?.isPinned};
            accessUpdate[hash] = access[hash];
        }

        for (const hash of getEvictedHashes(access)) {
            accessUpdate[hash] = null;
            onyxUpdates.push({onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, value: null});
        }

        onyxUpdates.push({onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, value: accessUpdate});
        await Onyx.update(onyxUpdates);
    } catch (error) {
        Log.hmmm('[Search] failed to evict cached snapshots', {error: String(error)});
    }
}

/** Marks Search snapshots as just used and evicts the least recently used ones past their cap */
function trackSearchSnapshotAccess(hashes: number[], isPinned = false) {
    accessQueue = accessQueue.then(() => updateSnapshotAccess(hashes, isPinned));
    return accessQueue;
}

/** A view can show a query with nothing cached yet, e.g. offline, and an access record without a snapshot would take a cache slot from a real one */
async function updateCachedSnapshotAccess(hashes: number[], isPinned: boolean) {
    try {
        const snapshots = await Promise.all(hashes.map((hash) => readOnceOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`)));
        const cachedHashes = hashes.filter((hash, index) => !!snapshots.at(index));
        if (cachedHashes.length === 0) {
            return;
        }
        await updateSnapshotAccess(cachedHashes, isPinned);
    } catch (error) {
        Log.hmmm('[Search] failed to read shown snapshots', {error: String(error)});
    }
}

/** Marks cached snapshots as used and keeps them from eviction until the returned function hides them */
function showSearchSnapshots(hashes: number[], isPinned = false) {
    for (const hash of hashes) {
        shownSnapshotCounts.set(String(hash), (shownSnapshotCounts.get(String(hash)) ?? 0) + 1);
        if (isPinned) {
            shownPinnedHashes.add(String(hash));
        }
    }
    accessQueue = accessQueue.then(() => updateCachedSnapshotAccess(hashes, isPinned));

    return () => {
        // Hidden snapshots stay protected until their own update runs, so another view's update can't evict them first.
        // A snapshot is in use until hidden, so recency counts from then. Otherwise searches run while it was shown would outrank it
        accessQueue = accessQueue.then(() => {
            const hiddenHashes = hashes.filter((hash) => {
                const count = shownSnapshotCounts.get(String(hash)) ?? 0;
                if (count > 1) {
                    shownSnapshotCounts.set(String(hash), count - 1);
                    return false;
                }
                shownSnapshotCounts.delete(String(hash));
                shownPinnedHashes.delete(String(hash));
                return true;
            });
            return updateCachedSnapshotAccess(hiddenHashes, isPinned);
        });
    };
}

/** Drops cached bill snapshots that no mounted view displays so bill searches fetch current results after policy approval settings change. */
async function removeHiddenBillSnapshots() {
    try {
        const snapshots = await readOnceOnyxValue(ONYXKEYS.COLLECTION.SNAPSHOT);
        const accessUpdate: Record<string, null> = {};
        const onyxUpdates: Array<OnyxUpdate<typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];

        for (const [key, snapshot] of Object.entries(snapshots ?? {})) {
            if (snapshot?.search?.type !== CONST.SEARCH.DATA_TYPES.BILL) {
                continue;
            }
            const hash = key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length);
            if (shownSnapshotCounts.has(hash)) {
                continue;
            }
            accessUpdate[hash] = null;
            onyxUpdates.push({onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, value: null});
        }

        if (onyxUpdates.length === 0) {
            return;
        }

        onyxUpdates.push({onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, value: accessUpdate});
        await Onyx.update(onyxUpdates);
    } catch (error) {
        Log.hmmm('[Search] failed to evict bill snapshots', {error: String(error)});
    }
}

/** Evicts cached bill snapshots that are not currently displayed so Spend fetches them again on the next visit. */
function evictBillSearchSnapshots() {
    accessQueue = accessQueue.then(removeHiddenBillSnapshots);
    return accessQueue;
}

export {evictBillSearchSnapshots, getAllSnapshots, trackSearchSnapshotAccess, showSearchSnapshots};
