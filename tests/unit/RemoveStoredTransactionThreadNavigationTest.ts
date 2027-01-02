/* eslint-disable @typescript-eslint/no-deprecated -- exercising the migration means writing the old expense navigation values */
import RemoveStoredTransactionThreadNavigation from '@libs/migrations/RemoveStoredTransactionThreadNavigation';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';
import StorageMock from 'react-native-onyx/dist/storage';

import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const LEGACY_KEYS = [
    ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS,
    ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH,
    ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS,
];

describe('RemoveStoredTransactionThreadNavigation', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it('should delete the stored expense navigation list', async () => {
        // Given a device where an older version stored the list, with a full expense in it
        const transaction = createRandomTransaction(1);
        await Onyx.multiSet({
            [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS]: [transaction.transactionID, 'sibling'],
            [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH]: 123,
            [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS]: {[transaction.transactionID]: {reportID: 'report1', transaction}},
        });
        await waitForBatchedUpdates();
        expect(await StorageMock.getAllKeys()).toEqual(expect.arrayContaining(LEGACY_KEYS));

        // When the migration runs at startup
        await RemoveStoredTransactionThreadNavigation();
        await waitForBatchedUpdates();

        // Then nothing of it is left in storage, because a later sign-out would not remove it
        const storedKeys = await StorageMock.getAllKeys();
        expect(LEGACY_KEYS.filter((key) => storedKeys.includes(key))).toEqual([]);
    });

    it('should write nothing when there is nothing to delete', async () => {
        // Given a device that never stored the list
        const multiSetSpy = jest.spyOn(Onyx, 'multiSet');

        // When the migration runs
        await RemoveStoredTransactionThreadNavigation();

        // Then it does not write, so startup does no needless storage work
        expect(multiSetSpy).not.toHaveBeenCalled();
        multiSetSpy.mockRestore();
    });
});
