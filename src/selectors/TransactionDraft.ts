import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection} from 'react-native-onyx';

const validTransactionDraftsSelector = (drafts: OnyxCollection<Transaction>): Record<string, Transaction> =>
    Object.values(drafts ?? {}).reduce<Record<string, Transaction>>((acc, draft) => {
        if (draft) {
            acc[draft.transactionID] = draft;
        }
        return acc;
    }, {});

const validTransactionDraftIDsSelector = (drafts: OnyxCollection<Transaction>): string[] =>
    Object.entries(drafts ?? {}).reduce<string[]>((acc, [key, draft]) => {
        if (draft) {
            // A draft that was only ever merged into has no transactionID, so the ID comes from its key, or starting a new flow would never clear it.
            acc.push(key.slice(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT.length));
        }
        return acc;
    }, []);

export {validTransactionDraftsSelector, validTransactionDraftIDsSelector};
