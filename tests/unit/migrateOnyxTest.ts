import migrateOnyx from '@libs/migrateOnyx';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('migrateOnyx', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));
    afterEach(() => jest.restoreAllMocks());

    it('preserves the feed name on cached transactions during startup', async () => {
        // Given a cached transaction with a feed name returned by SearchForTodos
        const transaction = {
            transactionID: '1',
            reportID: '100',
            amount: -1000,
            currency: CONST.CURRENCY.USD,
            merchant: 'Merchant',
            created: '2026-01-01',
            feedName: 'Corporate card',
        };
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
        await Onyx.set(transactionKey, transaction);
        const mergeCollectionSpy = jest.spyOn(Onyx, 'mergeCollection');

        // When startup migrations run before the app renders
        await migrateOnyx();
        await waitForBatchedUpdates();

        // Then the feed name is retained without a transaction cleanup write that the next response would undo
        expect(await getOnyxValue(transactionKey)).toEqual(transaction);
        expect(mergeCollectionSpy).not.toHaveBeenCalledWith(ONYXKEYS.COLLECTION.TRANSACTION, expect.anything());
    });
});
