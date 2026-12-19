import type * as IOU from '@libs/actions/IOU';

import type OnyxKeys from '@src/ONYXKEYS';

import type OnyxInstance from 'react-native-onyx';

import type WaitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/Log', () => ({__esModule: true, default: {hmmm: jest.fn()}}));
jest.mock('@libs/readOnceOnyxValue', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/SearchQueryUtils', () => ({buildCannedSearchQuery: jest.fn(), buildSearchQueryJSON: jest.fn()}));
jest.mock('@libs/PersonalDetailsStore', () => ({getAllPersonalDetails: jest.fn(), getPersonalDetail: jest.fn()}));
jest.mock('@libs/ReportActionsUtils', () => ({isMoneyRequestAction: jest.fn()}));

describe('Search snapshot cache readiness', () => {
    it('hydrates cached searches before the first lazy IOU action reads them', async () => {
        await jest.isolateModulesAsync(async () => {
            // Given startup loads the Search cache while native IOU actions remain lazy.
            const Onyx = jest.requireActual<{default: typeof OnyxInstance}>('react-native-onyx').default;
            const ONYXKEYS = jest.requireActual<{default: typeof OnyxKeys}>('@src/ONYXKEYS').default;
            const waitForBatchedUpdates = jest.requireActual<{default: typeof WaitForBatchedUpdates}>('../utils/waitForBatchedUpdates').default;
            jest.requireActual('@libs/actions/SearchSnapshotCache');
            Onyx.init({keys: ONYXKEYS});
            const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}123` as const;
            const groupKey = 'group_200';
            await Onyx.merge(key, {
                search: {hash: 123, inputQuery: 'type:expense groupBy:from'},
                data: {[groupKey]: {accountID: 200, count: 1, total: 1234, currency: 'USD'}},
            });
            await waitForBatchedUpdates();

            // When the first action loads, it must not mistake a delayed new subscription for an empty store.
            const {getAllSnapshots} = jest.requireActual<typeof IOU>('@libs/actions/IOU');

            // Then the first synchronous read already includes the persisted employee group.
            expect(getAllSnapshots()?.[key]?.data?.group_200).toEqual({accountID: 200, count: 1, total: 1234, currency: 'USD'});
            await Onyx.clear();
            await waitForBatchedUpdates();
        });
    });

    it('keeps late action readers current after updates and clearing', async () => {
        await jest.isolateModulesAsync(async () => {
            // Given the startup cache and a later action share one live snapshot source.
            const Onyx = jest.requireActual<{default: typeof OnyxInstance}>('react-native-onyx').default;
            const ONYXKEYS = jest.requireActual<{default: typeof OnyxKeys}>('@src/ONYXKEYS').default;
            const waitForBatchedUpdates = jest.requireActual<{default: typeof WaitForBatchedUpdates}>('../utils/waitForBatchedUpdates').default;
            jest.requireActual('@libs/actions/SearchSnapshotCache');
            Onyx.init({keys: ONYXKEYS});
            await waitForBatchedUpdates();
            const {getAllSnapshots} = jest.requireActual<typeof IOU>('@libs/actions/IOU');
            const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}456` as const;

            // When a cached search changes after startup, action readers must see the new result.
            await Onyx.merge(key, {search: {hash: 456, inputQuery: 'type:expense', hasResults: true}});
            await waitForBatchedUpdates();

            // Then later updates are not frozen at the initially hydrated value.
            expect(getAllSnapshots()?.[key]?.search?.hasResults).toBe(true);

            // When account data is cleared, the old account's cached searches must disappear too.
            await Onyx.clear();
            await waitForBatchedUpdates();

            // Then an action cannot reuse the previous account's snapshot.
            expect(getAllSnapshots()).toEqual({});
        });
    });
});
