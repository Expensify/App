import {search} from '@libs/actions/Search';
import {evictBillSearchSnapshots, getAllSnapshots, showSearchSnapshots, trackSearchSnapshotAccess} from '@libs/actions/SearchSnapshotCache';
import * as API from '@libs/API';
import SeedSearchSnapshotAccess from '@libs/migrations/SeedSearchSnapshotAccess';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';
import {buildCannedSearchQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const MAX = CONST.SEARCH.MAX_CACHED_SNAPSHOTS;
const MAX_PINNED = CONST.SEARCH.MAX_CACHED_PINNED_SNAPSHOTS;

function getSnapshotHashes(): Promise<number[]> {
    return new Promise((resolve) => {
        const connection = Onyx.connect({
            key: ONYXKEYS.COLLECTION.SNAPSHOT,
            callback: (snapshots) => {
                connection.unsubscribe();
                resolve(
                    Object.keys(snapshots ?? {})
                        .map((key) => Number(key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length)))
                        .sort((a, b) => a - b),
                );
            },
        });
    });
}

function writeSnapshot(hash: number) {
    return Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, {search: {hash}});
}

async function cacheSearches(hashes: number[], isPinned = false) {
    await Promise.all(hashes.map(writeSnapshot));
    await Promise.all(hashes.map((hash) => trackSearchSnapshotAccess([hash], isPinned)));
}

function range(start: number, count: number): number[] {
    return Array.from({length: count}, (_, index) => start + index);
}

describe('trackSearchSnapshotAccess', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        // Each access gets a distinct, later time so recency order is deterministic
        let now = 0;
        jest.spyOn(Date, 'now').mockImplementation(() => ++now);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('evicts the least recently used snapshots past the cap', async () => {
        // Given An empty cache
        // When More distinct searches run at once than the cap allows, each newer than the last
        await cacheSearches(range(1, MAX + 3));

        // Then Only the most recent ones stay cached, so storage stops growing with every new query
        expect(await getSnapshotHashes()).toEqual(range(4, MAX));
    });

    it('keeps the searches a submitted expense lands on, however long ago they were used', async () => {
        // Given The canned Expenses and Invoices searches used once, long before anything else
        const destinationHashes = [CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.INVOICE].map((type) => {
            const hash = buildSearchQueryJSON(buildCannedSearchQuery({type}))?.hash;
            if (hash === undefined) {
                throw new Error(`Unparseable canned ${type} query`);
            }
            return hash;
        });
        await cacheSearches(destinationHashes);

        // When More newer searches run than the cap allows
        await cacheSearches(range(1, MAX + 3));

        // Then The next submit still finds them cached, so it doesn't wait for a Search request
        const hashes = await getSnapshotHashes();
        expect(hashes).toEqual(expect.arrayContaining([...destinationHashes, ...range(4, MAX)]));
        expect(hashes).toHaveLength(MAX + destinationHashes.length);
    });

    it('keeps a revisited search over ones used after it was first opened', async () => {
        // Given A full cache whose oldest search is opened again
        await cacheSearches(range(1, MAX));
        await trackSearchSnapshotAccess([1]);

        // When A new search pushes the cache over the cap
        await cacheSearches([MAX + 1]);

        // Then The revisit refreshed its recency, so the next oldest is evicted instead
        const hashes = await getSnapshotHashes();
        expect(hashes).toContain(1);
        expect(hashes).not.toContain(2);
    });

    it('keeps saved or suggested searches outside the cap of ordinary ones', async () => {
        // Given A pinned search opened before a full cache of ordinary ones
        await cacheSearches([1000], true);

        // When Many more ordinary searches run, one of them the same query opened without its search key
        await cacheSearches([...range(1, MAX + 1), 1000]);

        // Then The pinned one survives and the cap still holds MAX ordinary searches
        const hashes = await getSnapshotHashes();
        expect(hashes).toContain(1000);
        expect(hashes).toHaveLength(MAX + 1);
    });

    it('keeps the snapshots a view shows, even after the user switches to another tab', async () => {
        // Given Spend shows a query and a dashboard shows more snapshots than the cap, both staying mounted in frozen tabs
        await Promise.all([500, ...range(2000, MAX + 5)].map(writeSnapshot));
        const hideSpend = showSearchSnapshots([500]);
        const hideDashboard = showSearchSnapshots(range(2000, MAX + 5));

        // When Many other searches run elsewhere
        await cacheSearches(range(1, MAX + 5));

        // Then Nothing either view shows is removed from under it, while everything else stays capped
        let hashes = await getSnapshotHashes();
        expect(hashes).toEqual(expect.arrayContaining([500, ...range(2000, MAX + 5)]));
        expect(hashes.filter((hash) => hash < 500)).toHaveLength(MAX);

        // When Both views move on and another search runs
        hideSpend();
        hideDashboard();
        await cacheSearches([MAX + 10]);

        // Then Their snapshots are evictable again, so the cap holds
        hashes = await getSnapshotHashes();
        expect(hashes).toContain(MAX + 10);
        expect(hashes).toHaveLength(MAX);
    });

    it('keeps a hidden snapshot over searches run while it was shown', async () => {
        // Given Spend shows a cached query while the user opens Insights dashboards, which track more snapshots than the cap
        await writeSnapshot(500);
        const hideSpend = showSearchSnapshots([500]);
        await cacheSearches(range(2000, MAX + 20));

        // When The user comes back and changes a filter, so Spend hides the query and runs a new search
        hideSpend();
        await cacheSearches([MAX + 1]);

        // Then The hidden query counts as used when it was hidden, so going back to it shows the cached results
        expect(await getSnapshotHashes()).toContain(500);
    });

    it('keeps snapshots that separate views hide at the same time', async () => {
        // Given Two views each show a cached query while more searches than the cap run elsewhere
        await Promise.all([500, 600].map(writeSnapshot));
        const hideFirst = showSearchSnapshots([500]);
        const hideSecond = showSearchSnapshots([600]);
        await cacheSearches(range(2000, MAX + 5));

        // When Both views hide their query in the same render, e.g. a page with several sections unmounts
        hideFirst();
        hideSecond();
        await cacheSearches([MAX + 1]);

        // Then The first view's update doesn't evict the second's snapshot before its recency is refreshed
        expect(await getSnapshotHashes()).toEqual(expect.arrayContaining([500, 600]));
    });

    it('keeps a hidden saved search over saved searches opened while it was shown', async () => {
        // Given A saved search is shown while as many other saved searches as their cap allows are opened
        await writeSnapshot(7000);
        const hide = showSearchSnapshots([7000], true);
        await cacheSearches(range(1000, MAX_PINNED), true);

        // When The view hides it and one more saved search is opened
        hide();
        await cacheSearches([5000], true);

        // Then It counts as used when it was hidden and stays pinned, so the oldest of the others is evicted instead
        const hashes = await getSnapshotHashes();
        expect(hashes).toContain(7000);
        expect(hashes).not.toContain(1000);
    });

    it('keeps a query shown with nothing cached out of the cache budget', async () => {
        // Given A full cache
        await cacheSearches(range(1, MAX));

        // When Views show queries that were never cached, e.g. offline, so no request writes their snapshots
        const hide = showSearchSnapshots([9001, 9002]);
        hide();
        await cacheSearches([MAX + 1]);

        // Then They take no cache slot, so only the oldest real snapshot makes room for the new one
        expect(await getSnapshotHashes()).toEqual(range(2, MAX));
    });

    it('pins a saved search that is shown before its snapshot is cached', async () => {
        // Given A saved search opened with nothing cached, so showing it has no snapshot to pin yet
        const hide = showSearchSnapshots([7000], true);

        // When Its request writes the snapshot and records the access, as search() does, and the user moves on
        await writeSnapshot(7000);
        await trackSearchSnapshotAccess([7000]);
        hide();
        await cacheSearches(range(1, MAX + 1));

        // Then It was recorded as pinned, so ordinary searches don't evict it
        expect(await getSnapshotHashes()).toContain(7000);
    });

    it('tracks a snapshot a failed request recreates after it was evicted mid-flight', async () => {
        // Given A search whose request is still pending
        const queryJSON = buildSearchQueryJSON('type:expense status:all');
        if (!queryJSON) {
            throw new Error('Invalid query');
        }
        let rejectRequest: (error: Error) => void = () => {};
        jest.spyOn(API, 'makeRequestWithSideEffects').mockImplementation(
            () =>
                new Promise((resolve, reject) => {
                    rejectRequest = reject;
                }),
        );
        search({queryJSON, searchKey: undefined, offset: 0, isLoading: false, skipWaitForWrites: true});
        await waitForBatchedUpdates();

        // When Newer searches evict its snapshot, then the request fails at the network level and writes its error state
        await cacheSearches(range(1, MAX + 1));
        rejectRequest(new Error('Network request failed'));
        await waitForBatchedUpdates();
        await trackSearchSnapshotAccess([]);

        // Then The recreated snapshot is tracked again, so a later eviction can still remove it
        const access = await new Promise<Record<string, unknown> | undefined>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS,
                callback: (value) => {
                    connection.unsubscribe();
                    resolve(value);
                },
            });
        });
        expect(await getSnapshotHashes()).toContain(queryJSON.hash);
        expect(access).toHaveProperty(String(queryJSON.hash));
    });

    it('caps pinned searches separately, so pins of deleted or edited saved searches age out', async () => {
        // Given More saved and suggested searches opened than their cap allows, e.g. because some saved searches were deleted
        await cacheSearches(range(1000, MAX_PINNED + 2), true);

        // When Many ordinary searches run as well
        await cacheSearches(range(1, MAX + 5));

        // Then The least recently used pins are evicted, and ordinary searches never push out a pinned one
        const hashes = await getSnapshotHashes();
        expect(hashes.filter((hash) => hash >= 1000)).toEqual(range(1002, MAX_PINNED));
        expect(hashes.filter((hash) => hash < 1000)).toHaveLength(MAX);
    });

    it('keeps snapshots cached before their use was tracked as the least recently used ones', async () => {
        // Given Snapshots left by an older version, with no access records
        await Promise.all(range(1, MAX + 10).map(writeSnapshot));

        // When The migration runs
        await SeedSearchSnapshotAccess();

        // Then They stay cached, so an offline launch still shows them, and each gets the oldest possible access time
        expect(await getSnapshotHashes()).toEqual(range(1, MAX + 10));
        const access = await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS);
        expect(
            Object.keys(access ?? {})
                .map(Number)
                .sort((a, b) => a - b),
        ).toEqual(range(1, MAX + 10));
        expect(Object.values(access ?? {}).every((entry) => entry.lastAccessed === 0 && !entry.isPinned)).toBe(true);

        // When A new search is cached
        await cacheSearches([MAX + 100]);

        // Then The seeded snapshots are evicted first, down to the cap
        const hashes = await getSnapshotHashes();
        expect(hashes).toHaveLength(MAX);
        expect(hashes).toContain(MAX + 100);
    });

    it('leaves the access records alone once they exist', async () => {
        // Given A tracked search and an untracked snapshot written after it
        await cacheSearches([1]);
        await writeSnapshot(2);
        const accessBefore = await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS);

        // When The migration runs again on the next launch
        await SeedSearchSnapshotAccess();

        // Then Nothing changes, since the access records already exist
        expect(await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual(accessBefore);
        expect(await getSnapshotHashes()).toEqual([1, 2]);
    });

    it('evicts only bill snapshots that are not shown and keeps shown bill and non-bill snapshots', async () => {
        // Given a shown bill snapshot, a bill snapshot that is not shown, and an expense snapshot that is not shown cached in Onyx
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}101`, {search: {hash: 101, type: CONST.SEARCH.DATA_TYPES.BILL}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}102`, {search: {hash: 102, type: CONST.SEARCH.DATA_TYPES.BILL}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}103`, {search: {hash: 103, type: CONST.SEARCH.DATA_TYPES.EXPENSE}});
        await trackSearchSnapshotAccess([101, 102, 103]);
        const hideShownBill = showSearchSnapshots([101]);

        // When bill search snapshots are evicted after a policy approval setting change
        await evictBillSearchSnapshots();
        hideShownBill();

        // Then the bill snapshot that is not shown and its access entry are removed while the shown bill and expense snapshots stay cached
        expect(await getSnapshotHashes()).toEqual([101, 103]);
        const access = await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS);
        expect(access).toHaveProperty('101');
        expect(access).not.toHaveProperty('102');
        expect(access).toHaveProperty('103');

        // Then action readers see the same eviction while keeping shown bills and expenses available.
        await waitForBatchedUpdates();
        expect(getAllSnapshots()?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}101`]).toBeDefined();
        expect(getAllSnapshots()?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}102`]).toBeUndefined();
        expect(getAllSnapshots()?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}103`]).toBeDefined();
    });
});
