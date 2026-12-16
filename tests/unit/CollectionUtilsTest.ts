import {isViolationEntry} from '@libs/CollectionUtils';

import ONYXKEYS from '@src/ONYXKEYS';

describe('CollectionUtils', () => {
    describe('isViolationEntry', () => {
        it('returns true for a transaction violations collection key and false for another collection key', () => {
            // Given one key from the transaction violations collection and one key from another Onyx collection
            const violationKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}123`;
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}123`;

            // When we check whether each key is a transaction violation entry
            // Then only the key with the transaction violations prefix matches
            expect(isViolationEntry(violationKey)).toBe(true);
            expect(isViolationEntry(transactionKey)).toBe(false);
        });
    });
});
