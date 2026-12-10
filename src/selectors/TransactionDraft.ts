import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

function getDraftTransactionIDFromKey(key: string): string {
    return key.slice(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT.length);
}

/**
 * A merge into a draft key that was already removed recreates it with only the merged fields, so the value has no
 * transactionID. Such leftovers, and the bulk edit draft that shares this collection, are not expenses of the flow.
 */
function isExpenseFlowDraft(key: string, draft: OnyxEntry<Transaction>): draft is Transaction {
    return !!draft?.transactionID && draft.transactionID === getDraftTransactionIDFromKey(key) && draft.transactionID !== CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID;
}

const validTransactionDraftsSelector = (drafts: OnyxCollection<Transaction>): Record<string, Transaction> =>
    Object.entries(drafts ?? {}).reduce<Record<string, Transaction>>((acc, [key, draft]) => {
        if (draft) {
            // A draft that was only ever merged into has no transactionID, so the ID comes from its key, or starting a new flow would never clear it.
            acc[getDraftTransactionIDFromKey(key)] = draft;
        }
        return acc;
    }, {});

const validTransactionDraftIDsSelector = (drafts: OnyxCollection<Transaction>): string[] => Object.keys(validTransactionDraftsSelector(drafts));

export {validTransactionDraftsSelector, validTransactionDraftIDsSelector, isExpenseFlowDraft};
