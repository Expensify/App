import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

const validTransactionDraftsSelector = (drafts: OnyxCollection<Transaction>): Record<string, Transaction> =>
    Object.entries(drafts ?? {}).reduce<Record<string, Transaction>>((acc, [key, draft]) => {
        if (draft) {
            // A draft that was only ever merged into has no transactionID, so the ID comes from its key, or starting a new flow would never clear it.
            acc[key.slice(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT.length)] = draft;
        }
        return acc;
    }, {});

const validTransactionDraftIDsSelector = (drafts: OnyxCollection<Transaction>): string[] => Object.keys(validTransactionDraftsSelector(drafts));

/** Picks the receipt of one draft expense. */
const transactionDraftReceiptSelector = (draft: OnyxEntry<Transaction>) => draft?.receipt;

/** Counts the draft expenses that carry a receipt, e.g. the photos of a rapid fire session. */
const transactionDraftReceiptCountSelector = (drafts: OnyxCollection<Transaction>): number => Object.values(drafts ?? {}).filter((draft) => !!draft?.receipt?.source).length;

export {validTransactionDraftsSelector, validTransactionDraftIDsSelector, transactionDraftReceiptCountSelector, transactionDraftReceiptSelector};
