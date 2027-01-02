import RekeySearchSnapshots from '@libs/migrations/RekeySearchSnapshots';
import {buildSpecificGroupQuery} from '@libs/SearchGroupQueryUtils';
import {buildSearchQueryJSON, getQueryHashes} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const OLD_HASH = 1;
const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;
const REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}1` as const;

function createLegacySnapshot(inputQuery: string) {
    const query = buildSearchQueryJSON(inputQuery);
    if (!query) {
        throw new Error('Expected a valid legacy query');
    }
    const seen = new Set<string>();
    const flatFilters = query.flatFilters.filter(({key}) => {
        if (key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID && key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS) {
            return true;
        }
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
    const hash = getQueryHashes({...query, flatFilters}).primaryHash;
    // Pre-update caches contain attempted inputQuery and lifecycle fields, but no resultsInputQuery.
    const snapshot = createMock<SearchResults>({
        search: {
            inputQuery,
            hash,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
            isLoading: false,
            offset: 0,
            hasMoreResults: false,
            count: 1,
            total: 1234,
        },
        data: {
            [TRANSACTION_KEY]: {transactionID: '1', reportID: '1', amount: -1234, currency: 'USD'},
            [REPORT_KEY]: {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: '3333', stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
        },
    });
    return {query, hash, snapshot};
}

describe('RekeySearchSnapshots', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it.each(['complete', 'partial', 'wrong count', 'excluded workspace', 'pending', 'pending group', 'different currency', 'invalid amount', 'missing child'])(
        'recovers From totals only from a complete matching legacy child: %s',
        async (reason) => {
            // Given broader group totals cannot prove which expenses match the repeated workspace clauses.
            const {query, hash, snapshot} = createLegacySnapshot('type:expense groupBy:from from:200 policyID!=1111 policyID!=2222');
            const childQuery = buildSpecificGroupQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, 200);
            if (!childQuery) {
                throw new Error('Expected a valid child query');
            }
            const child = createLegacySnapshot(childQuery.inputQuery);
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}200` as const;
            snapshot.data = {[groupKey]: {accountID: 200, count: 10, total: 90000, currency: 'USD'}};
            child.snapshot.data[REPORT_KEY].ownerAccountID = 200;
            if (reason === 'partial') {
                child.snapshot.search.hasMoreResults = true;
            }
            if (reason === 'wrong count') {
                child.snapshot.search.count = 10;
            }
            if (reason === 'excluded workspace') {
                child.snapshot.data[REPORT_KEY].policyID = '2222';
            }
            if (reason === 'pending') {
                child.snapshot.data[TRANSACTION_KEY].pendingFields = {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
            }
            if (reason === 'pending group') {
                snapshot.data.group_200.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            }
            if (reason === 'different currency') {
                child.snapshot.data[TRANSACTION_KEY].currency = 'EUR';
            }
            if (reason === 'invalid amount') {
                child.snapshot.data[TRANSACTION_KEY].amount = NaN;
            }
            const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
            await Onyx.set(oldKey, snapshot);
            if (reason !== 'missing child') {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${child.hash}`, child.snapshot);
            }

            // When startup recovers the group without an online response, including a repeated launch.
            await RekeySearchSnapshots();
            await RekeySearchSnapshots();

            // Then only proven child rows supply totals; broader aggregates and ambiguous groups stay untouched.
            const recovered = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`);
            if (reason === 'complete') {
                expect(recovered?.data.group_200).toEqual({accountID: 200, count: 1, total: 1234, currency: 'USD'});
                expect(recovered?.search.count).toBeUndefined();
                expect(recovered?.search.resultsInputQuery).toBeUndefined();
            } else {
                expect(recovered).toBeUndefined();
            }
            expect(await getOnyxValue(oldKey)).toEqual(snapshot);
        },
    );

    it.each(['type:expense policyID!=1111 policyID!=2222', 'type:expense status:drafts status!=paid', 'type:expense policyID:3333,4444 policyID!=2222 status:drafts status!=paid'])(
        'recovers validated pre-update rows for %s without certifying or deleting the old cache',
        async (inputQuery) => {
            // Given a persisted pre-update snapshot, without the producing-query field added by this patch.
            const {query, hash, snapshot} = createLegacySnapshot(inputQuery);
            const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
            const newKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
            expect(snapshot.search).not.toHaveProperty('resultsInputQuery');
            expect(hash).not.toBe(query.hash);
            await Onyx.set(oldKey, snapshot);
            await Onyx.set(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, {[hash]: {lastAccessed: 42, isPinned: true}});

            // When startup validates those rows, including after a second launch.
            await RekeySearchSnapshots();
            await RekeySearchSnapshots();
            await waitForBatchedUpdates();

            // Then usable rows are available offline, without claiming a complete server result or destroying the original.
            const recovered = await getOnyxValue(newKey);
            expect(recovered?.data).toEqual(snapshot.data);
            expect(recovered?.search).toMatchObject({hash: query.hash, inputQuery, hasMoreResults: true, offset: 0});
            expect(recovered?.search.count).toBeUndefined();
            expect(recovered?.search.resultsInputQuery).toBeUndefined();
            expect(recovered?.search.total).toBeUndefined();
            expect(recovered?.search.reportCount).toBeUndefined();
            expect(await getOnyxValue(oldKey)).toEqual(snapshot);
            expect(await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual({[hash]: {lastAccessed: 42, isPinned: true}, [query.hash]: {lastAccessed: 42, isPinned: false}});
        },
    );

    it('does not certify a partial recovery as the server result count', async () => {
        // Given 20 cached rows from a legacy search whose server total was 100.
        const {query, hash, snapshot} = createLegacySnapshot('type:expense policyID!=1111 policyID!=2222');
        snapshot.search.count = 100;
        snapshot.search.hasMoreResults = true;
        for (let index = 2; index <= 20; index++) {
            snapshot.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${index}`] = {...snapshot.data[TRANSACTION_KEY], transactionID: String(index)};
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, snapshot);

        // When the cached rows are recovered without contacting the server.
        await RekeySearchSnapshots();

        // Then Select all must still fetch the total rather than treating the recovered page as complete.
        const recovered = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`);
        expect(recovered?.search.count).toBeUndefined();
        expect(recovered?.search.hasMoreResults).toBe(true);
        expect(Object.keys(recovered?.data ?? {}).filter((key) => key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION))).toHaveLength(20);
    });

    it.each(['valid', 'excluded workspace', 'excluded status', 'pending report', 'pending expense', 'wrong report ID', 'missing status', 'chat only', 'mixed report types', 'empty'])(
        'validates report rows before recovering a legacy Reports cache: %s',
        async (reason) => {
            // Given a genuine old hash with Reports rows, not transaction rows used as a proxy for report membership.
            const {query, hash, snapshot} = createLegacySnapshot('type:expense-report policyID!=1111 policyID!=2222 status:drafts status!=paid');
            snapshot.search.type = CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
            delete snapshot.data[TRANSACTION_KEY];
            if (reason === 'excluded workspace') {
                snapshot.data[REPORT_KEY].policyID = '2222';
            }
            if (reason === 'excluded status') {
                snapshot.data[REPORT_KEY].stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
            }
            if (reason === 'pending report') {
                snapshot.data[REPORT_KEY].pendingFields = {policyID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
            }
            if (reason === 'pending expense') {
                snapshot.data[TRANSACTION_KEY] = {
                    transactionID: '1',
                    reportID: '1',
                    amount: -1234,
                    currency: 'USD',
                    created: '2026-12-17',
                    merchant: 'Pending expense',
                    pendingFields: {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                };
            }
            if (reason === 'wrong report ID') {
                snapshot.data[REPORT_KEY].reportID = 'different';
            }
            if (reason === 'missing status') {
                delete snapshot.data[REPORT_KEY].stateNum;
            }
            if (reason === 'chat only') {
                snapshot.data[REPORT_KEY].type = CONST.REPORT.TYPE.CHAT;
            }
            if (reason === 'mixed report types') {
                snapshot.data[`${ONYXKEYS.COLLECTION.REPORT}2`] = {...snapshot.data[REPORT_KEY], reportID: '2', type: CONST.REPORT.TYPE.INVOICE, policyID: '2222'};
            }
            if (reason === 'empty') {
                snapshot.data = {};
            }
            const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
            await Onyx.set(oldKey, snapshot);

            // When startup validates the rows without a network refresh.
            await RekeySearchSnapshots();
            await RekeySearchSnapshots();

            // Then only settled matching reports become available, without inventing counts or changing the source.
            const recovered = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`);
            if (reason === 'valid') {
                expect(recovered?.data).toEqual(snapshot.data);
                expect(recovered?.search).toMatchObject({hash: query.hash, hasMoreResults: true});
                expect(recovered?.search.count).toBeUndefined();
                expect(recovered?.search.reportCount).toBeUndefined();
                expect(recovered?.search.resultsInputQuery).toBeUndefined();
            } else {
                expect(recovered).toBeUndefined();
            }
            expect(await getOnyxValue(oldKey)).toEqual(snapshot);
        },
    );

    it.each([
        'failed',
        'loading',
        'loading flag',
        'response error',
        'excluded workspace',
        'excluded status',
        'missing report',
        'missing status',
        'pending expense',
        'grouped',
        'empty',
        'wrong key',
        'wrong stored hash',
        'wrong type',
        'wrong transaction ID',
        'wrong report ID',
        'known different query',
    ])('leaves an ambiguous %s pre-update cache for online refresh', async (reason) => {
        // Given a legacy cache that cannot establish row membership in the attempted query.
        const inputQuery = `${reason === 'grouped' ? 'type:expense group-by:from' : 'type:expense'} policyID!=1111 policyID!=2222 status:drafts status!=paid`;
        const {query, hash, snapshot} = createLegacySnapshot(inputQuery);
        const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${reason === 'wrong key' ? hash + 1 : hash}` as const;
        if (reason === 'failed') {
            const errorKey = '1';
            snapshot.errors = {[errorKey]: 'Search failed'};
        }
        if (reason === 'loading') {
            snapshot.search.state = CONST.SEARCH.SNAPSHOT_STATE.LOADING;
        }
        if (reason === 'loading flag') {
            snapshot.search.isLoading = true;
        }
        if (reason === 'response error') {
            snapshot.search.responseJsonCode = CONST.JSON_CODE.EXP_ERROR;
        }
        if (reason === 'excluded workspace') {
            snapshot.data[REPORT_KEY].policyID = '2222';
        }
        if (reason === 'excluded status') {
            snapshot.data[REPORT_KEY].stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
        }
        if (reason === 'missing report') {
            delete snapshot.data[REPORT_KEY];
        }
        if (reason === 'missing status') {
            delete snapshot.data[REPORT_KEY].stateNum;
        }
        if (reason === 'pending expense') {
            snapshot.data[TRANSACTION_KEY].pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
        }
        if (reason === 'empty') {
            snapshot.data = {};
        }
        if (reason === 'wrong stored hash') {
            snapshot.search.hash += 1;
        }
        if (reason === 'wrong type') {
            snapshot.search.type = CONST.SEARCH.DATA_TYPES.INVOICE;
        }
        if (reason === 'wrong transaction ID') {
            snapshot.data[TRANSACTION_KEY].transactionID = 'different';
        }
        if (reason === 'wrong report ID') {
            snapshot.data[REPORT_KEY].reportID = 'different';
        }
        if (reason === 'known different query') {
            snapshot.search.resultsInputQuery = 'type:expense';
        }
        await Onyx.set(oldKey, snapshot);
        const update = jest.spyOn(Onyx, 'update');

        // When startup inspects it without a network response to disambiguate the data.
        await RekeySearchSnapshots();
        await waitForBatchedUpdates();

        // Then it creates no new result, does not alter the source and makes no speculative write.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toBeUndefined();
        expect(await getOnyxValue(oldKey)).toEqual(snapshot);
        expect(update).not.toHaveBeenCalled();
        update.mockRestore();
    });

    it.each(['success', 'failure'])('waits for a queued field edit to settle before recovery after %s', async (outcome) => {
        // Given a persisted bulk edit whose terminal writes still target the pre-update snapshot key.
        const {query, hash, snapshot} = createLegacySnapshot('type:expense policyID!=1111 policyID!=2222');
        const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
        const newKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
        const transaction = {
            ...snapshot.data[TRANSACTION_KEY],
            modifiedAmount: -2345,
            pendingFields: {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        snapshot.data[TRANSACTION_KEY] = transaction;
        await Onyx.set(oldKey, snapshot);
        await Onyx.set(TRANSACTION_KEY, transaction);
        const access = {[hash]: {lastAccessed: 42, isPinned: true}};
        await Onyx.set(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, access);

        // When startup runs before the queued request reaches its original success or rollback writes.
        await RekeySearchSnapshots();

        // Then recovery cannot fork optimistic data away from the key those writes will update.
        expect(await getOnyxValue(newKey)).toBeUndefined();
        expect(await getOnyxValue(oldKey)).toEqual(snapshot);
        expect(await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual(access);

        // When the queued request settles and a later startup retries recovery.
        const settledFields = {
            modifiedAmount: outcome === 'failure' ? null : transaction.modifiedAmount,
            pendingFields: {amount: null},
        };
        await Onyx.merge(TRANSACTION_KEY, settledFields);
        await Onyx.merge(oldKey, {data: {[TRANSACTION_KEY]: settledFields}});
        await RekeySearchSnapshots();
        await RekeySearchSnapshots();

        // Then the recovered row agrees with the settled source and live transaction, without stale pending state.
        const source = await getOnyxValue(oldKey);
        const recovered = await getOnyxValue(newKey);
        expect(recovered?.data[TRANSACTION_KEY]).toEqual(source?.data[TRANSACTION_KEY]);
        expect(recovered?.data[TRANSACTION_KEY]).toEqual(await getOnyxValue(TRANSACTION_KEY));
        expect(recovered?.data[TRANSACTION_KEY].modifiedAmount).toBe(outcome === 'failure' ? undefined : transaction.modifiedAmount);
        expect(Object.values(recovered?.data[TRANSACTION_KEY].pendingFields ?? {}).some(Boolean)).toBe(false);
    });

    it.each(['stateNum', 'policyID', 'pendingAction'] as const)('leaves a report with pending %s for refresh', async (field) => {
        // Given report metadata that a queued request can still roll back at the original key.
        const {query, hash, snapshot} = createLegacySnapshot('type:expense policyID!=1111 policyID!=2222 status:drafts status!=paid');
        const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
        if (field === 'pendingAction') {
            snapshot.data[REPORT_KEY].pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
        } else {
            snapshot.data[REPORT_KEY].pendingFields = {
                [field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            };
        }
        await Onyx.set(oldKey, snapshot);

        // When recovery considers the report's current workspace and status as proof of membership.
        await RekeySearchSnapshots();

        // Then temporary report metadata cannot establish a new offline result.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toBeUndefined();
        expect(await getOnyxValue(oldKey)).toEqual(snapshot);
    });

    it.each([undefined, {}, {amount: null}])('recovers settled rows with cleared pending fields %p', async (pendingFields) => {
        // Given settled data whose pending maps are absent, empty or retain cleared entries.
        const {query, hash, snapshot} = createLegacySnapshot('type:expense policyID!=1111 policyID!=2222');
        snapshot.data[TRANSACTION_KEY] = {
            ...snapshot.data[TRANSACTION_KEY],
            pendingAction: null,
            pendingFields,
        };
        snapshot.data[REPORT_KEY] = {
            ...snapshot.data[REPORT_KEY],
            pendingAction: null,
            pendingFields: {policyID: null, stateNum: null},
        };
        const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
        await Onyx.set(oldKey, snapshot);

        // When recovery checks active values instead of merely checking the presence of a pending map.
        await RekeySearchSnapshots();

        // Then settled offline data remains available and its source is preserved.
        const source = await getOnyxValue(oldKey);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toMatchObject({data: source?.data});
    });

    it('leaves the entire page untouched when only a later row has a pending field edit', async () => {
        // Given a stable first row and an optimistic second row in the same legacy page.
        const {query, hash, snapshot} = createLegacySnapshot('type:expense policyID!=1111 policyID!=2222');
        const secondTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}2` as const;
        snapshot.data[secondTransactionKey] = {
            ...snapshot.data[TRANSACTION_KEY],
            transactionID: '2',
            modifiedAmount: -2345,
            pendingFields: {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
        await Onyx.set(oldKey, snapshot);

        // When recovery validates all rows, not just the first matching expense.
        await RekeySearchSnapshots();

        // Then it neither copies the pending row nor changes the original page.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toBeUndefined();
        expect(await getOnyxValue(oldKey)).toEqual(snapshot);
    });

    it('keeps newer destination rows and access metadata while retaining a valid legacy source', async () => {
        // Given a valid legacy cache and a newer response already stored at the new key.
        const {query, hash, snapshot} = createLegacySnapshot('type:expense policyID!=1111 policyID!=2222');
        const oldKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const;
        const newKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
        const destination = {...snapshot, search: {...snapshot.search, hash: query.hash, total: 9999}};
        const access = {[hash]: {lastAccessed: 42, isPinned: true}, [query.hash]: {lastAccessed: 99, isPinned: true}};
        await Onyx.set(oldKey, snapshot);
        await Onyx.set(newKey, destination);
        await Onyx.set(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, access);

        // When startup considers recovering the older rows.
        await RekeySearchSnapshots();

        // Then it neither overwrites the response nor deletes the source or either access record.
        expect(await getOnyxValue(newKey)).toEqual(destination);
        expect(await getOnyxValue(oldKey)).toEqual(snapshot);
        expect(await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual(access);
    });

    it('preserves an existing access record when recovering into a missing destination', async () => {
        // Given an evicted destination whose newer access metadata still exists.
        const {query, hash, snapshot} = createLegacySnapshot('type:expense policyID!=1111 policyID!=2222');
        const access = {[hash]: {lastAccessed: 42, isPinned: true}, [query.hash]: {lastAccessed: 99, isPinned: true}};
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, snapshot);
        await Onyx.set(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, access);

        // When the valid legacy rows can populate that destination.
        await RekeySearchSnapshots();

        // Then recovery keeps both access records exactly as recorded.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toBeDefined();
        expect(await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual(access);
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
        const snapshot = createMock<SearchResults>({search: {inputQuery, resultsInputQuery: inputQuery, hash: oldQuery.hash}, data: {[TRANSACTION_KEY]: {transactionID: '1'}}});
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
        await Onyx.set(
            oldKey,
            createMock<SearchResults>({search: {inputQuery: query.inputQuery, resultsInputQuery: query.inputQuery, hash: 1}, data: {[TRANSACTION_KEY]: {transactionID: '1'}}}),
        );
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
        const snapshot = createMock<SearchResults>({
            search: {inputQuery: 'type:expense policyID!=1111 policyID!=2222', resultsInputQuery: 'type:expense policyID!=1111 policyID!=2222', hash: 1},
            data: {},
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}1`, snapshot);
        const update = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('Storage unavailable'));

        // When the migration encounters that storage failure.
        await expect(RekeySearchSnapshots()).resolves.toBeUndefined();
        update.mockRestore();

        // Then the old cache is still available for a retry and startup can continue.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}1`)).toEqual(snapshot);
    });
    it.each([undefined, 'type:expense policyID!=1111'])('preserves the broader cache when results provenance is %s', async (resultsInputQuery) => {
        // Given a failed stricter request changed metadata without replacing the broader rows.
        const errorKey = '1';
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1` as const;
        const query = buildSearchQueryJSON('type:expense policyID!=1111 policyID!=2222');
        const broader = buildSearchQueryJSON('type:expense policyID!=1111');
        if (!query || !broader) {
            throw new Error('Expected valid queries');
        }
        const snapshot = createMock<SearchResults>({
            search: {
                inputQuery: query.inputQuery,
                resultsInputQuery,
                hash: broader.hash,
                state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
            },
            data: {[TRANSACTION_KEY]: {transactionID: '1', reportID: '1'}, [reportKey]: {reportID: '1', policyID: '2222'}},
            errors: {[errorKey]: 'Search failed'},
        });
        const access = {[broader.hash]: {lastAccessed: 42, isPinned: true}};
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${broader.hash}`, snapshot);
        await Onyx.set(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS, access);

        // When startup considers the ambiguous legacy key, including after another restart.
        await RekeySearchSnapshots();
        await RekeySearchSnapshots();
        await waitForBatchedUpdates();

        // Then it neither publishes the broader rows as stricter results nor destroys their offline cache.
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${broader.hash}`)).toEqual(snapshot);
        expect(await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS)).toEqual(access);
    });
});
