import RekeySearchSnapshots from '@libs/migrations/RekeySearchSnapshots';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const OLD_HASH = 1;
const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;

describe('RekeySearchSnapshots', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it.each(['policyID!=1111 policyID!=2222', 'status:drafts status!=paid'])('preserves cached rows for %s without sharing the old key', async (filters) => {
        // Given an old snapshot whose recorded query now hashes differently from its first clause.
        const inputQuery = `type:expense ${filters}`;
        const query = buildSearchQueryJSON(inputQuery);
        const oldQuery = buildSearchQueryJSON(`type:expense ${filters.split(' ')[0]}`);
        if (!query || !oldQuery) {
            throw new Error('Expected valid cached queries');
        }
        expect(query.hash).not.toBe(oldQuery.hash);
        const snapshot = createMock<SearchResults>({search: {inputQuery, hash: oldQuery.hash}, data: {[TRANSACTION_KEY]: {transactionID: '1'}}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${oldQuery.hash}`, snapshot);
        await Onyx.set(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, {[oldQuery.hash]: {lastAccessed: 42, isPinned: true}});

        // When the App upgrades, then starts again with no server connection.
        await RekeySearchSnapshots();
        await RekeySearchSnapshots();
        await waitForBatchedUpdates();

        // Then the full query retains its rows and access metadata, but the shorter query cannot read them.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toEqual({...snapshot, search: {...snapshot.search, hash: query.hash}});
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${oldQuery.hash}`)).toBeUndefined();
        expect(await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual({[query.hash]: {lastAccessed: 42, isPinned: true}});
    });

    it('keeps an existing destination and leaves snapshots without a recorded query alone', async () => {
        // Given both old and new keys, plus a snapshot whose query cannot be established.
        const query = buildSearchQueryJSON('type:expense policyID!=1111 policyID!=2222');
        if (!query) {
            throw new Error('Expected a valid cached query');
        }
        const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}1` as const;
        const missingQueryKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}2` as const;
        const newKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
        const destination = createMock<SearchResults>({search: {inputQuery: query.inputQuery, hash: query.hash}, data: {}});
        await Onyx.set(oldKey, createMock<SearchResults>({search: {inputQuery: query.inputQuery, hash: 1}, data: {[TRANSACTION_KEY]: {transactionID: '1'}}}));
        await Onyx.set(newKey, destination);
        await Onyx.set(missingQueryKey, createMock<SearchResults>({search: {hash: 2, type: CONST.SEARCH.DATA_TYPES.EXPENSE}, data: {}}));
        await Onyx.set(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, {[query.hash]: {lastAccessed: 99, isPinned: false}, [OLD_HASH]: {lastAccessed: 42, isPinned: true}});

        // When migration finds newer cached results already at the destination.
        await RekeySearchSnapshots();
        await waitForBatchedUpdates();

        // Then it never replaces those results or invents a query for the unknown snapshot.
        expect(await getOnyxValue(newKey)).toEqual(destination);
        expect(await getOnyxValue(oldKey)).toBeUndefined();
        expect(await getOnyxValue(missingQueryKey)).toBeDefined();
        expect(await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual({[query.hash]: {lastAccessed: 99, isPinned: false}});
    });

    it('does not rekey unrelated snapshots and makes no writes when their query is unchanged', async () => {
        // Given an unrelated old cache entry and a single-clause query already stored under its current hash.
        const query = buildSearchQueryJSON('type:expense policyID!=1111');
        if (!query) {
            throw new Error('Expected a valid cached query');
        }
        const snapshot = createMock<SearchResults>({search: {inputQuery: query.inputQuery, hash: query.hash}, data: {}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`, snapshot);
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}123`, snapshot);
        const update = jest.spyOn(Onyx, 'update');

        // When the migration runs without any repeated workspace or status clauses.
        await RekeySearchSnapshots();

        // Then it leaves unrelated cache keys alone rather than applying a general hash migration.
        expect(update).not.toHaveBeenCalled();
        update.mockRestore();
    });

    it('does not block startup when writing the migrated cache fails', async () => {
        // Given a legacy cache entry and a storage provider that cannot save its replacement.
        const snapshot = createMock<SearchResults>({search: {inputQuery: 'type:expense policyID!=1111 policyID!=2222', hash: 1}, data: {}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}1`, snapshot);
        const update = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('Storage unavailable'));

        // When the migration encounters that storage failure.
        await expect(RekeySearchSnapshots()).resolves.toBeUndefined();
        update.mockRestore();

        // Then the old cache is still available for a retry and startup can continue.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}1`)).toEqual(snapshot);
    });
});
