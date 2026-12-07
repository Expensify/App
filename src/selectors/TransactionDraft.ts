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

// IDs come from the Onyx keys so that cleanup also removes leftovers that have no transactionID.
const validTransactionDraftsSelector = (drafts: OnyxCollection<Transaction>): Record<string, Transaction> =>
    Object.entries(drafts ?? {}).reduce<Record<string, Transaction>>((acc, [key, draft]) => {
        if (draft) {
            acc[getDraftTransactionIDFromKey(key)] = draft;
        }
        return acc;
    }, {});

const validTransactionDraftIDsSelector = (drafts: OnyxCollection<Transaction>): string[] =>
    Object.entries(drafts ?? {}).reduce<string[]>((acc, [key, draft]) => {
        if (draft) {
            acc.push(getDraftTransactionIDFromKey(key));
        }
        return acc;
    }, []);

export {validTransactionDraftsSelector, validTransactionDraftIDsSelector, isExpenseFlowDraft};
