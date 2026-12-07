import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {isExpenseFlowDraft, validTransactionDraftIDsSelector, validTransactionDraftsSelector} from '@selectors/TransactionDraft';

import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';

const draftKey = (id: string) => `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${id}`;

function createDraft(id: string): Transaction {
    return {...createRandomTransaction(1), transactionID: id};
}

describe('TransactionDraft selectors', () => {
    it('returns the ID from the Onyx key for a leftover without transactionID', () => {
        // Given a real draft and a leftover that a late merge recreated with only the merged fields
        const leftover = createMock<Transaction>({merchant: '', isMerchantSet: false});
        const drafts: OnyxCollection<Transaction> = {
            [draftKey('1')]: createDraft('1'),
            [draftKey('123')]: leftover,
        };

        // When the cleanup IDs and the drafts record are selected
        // Then the leftover is addressed by its key, so the existing cleanup removes it
        expect(validTransactionDraftIDsSelector(drafts)).toEqual(['1', '123']);
        expect(Object.keys(validTransactionDraftsSelector(drafts))).toEqual(['1', '123']);
    });

    it('skips removed drafts', () => {
        // Given a collection where one draft was already removed
        const drafts: OnyxCollection<Transaction> = {[draftKey('1')]: createDraft('1'), [draftKey('2')]: undefined};

        // When the cleanup IDs are selected
        // Then only the remaining draft is listed
        expect(validTransactionDraftIDsSelector(drafts)).toEqual(['1']);
    });

    it('treats only drafts whose transactionID matches their key as expenses of the flow', () => {
        // Given a real draft, a leftover with no transactionID, a value stored under another key and the bulk edit draft
        const bulkEditID = CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID;

        // When each one is checked
        // Then only the real draft counts, so the others never join a batch that gets submitted
        expect(isExpenseFlowDraft(draftKey('1'), createDraft('1'))).toBe(true);
        expect(isExpenseFlowDraft(draftKey('123'), createMock<Transaction>({merchant: ''}))).toBe(false);
        expect(isExpenseFlowDraft(draftKey('123'), createDraft('456'))).toBe(false);
        expect(isExpenseFlowDraft(draftKey(bulkEditID), createDraft(bulkEditID))).toBe(false);
        expect(isExpenseFlowDraft(draftKey('1'), undefined)).toBe(false);
    });
});
