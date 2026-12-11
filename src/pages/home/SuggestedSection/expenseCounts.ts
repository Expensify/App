import {isDeletedTransaction, isTransactionPendingDelete} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const APP_SUGGESTION_RECEIPT_THRESHOLD = 5;

const CARD_SUGGESTION_EXPENSE_THRESHOLD = 10;

function countExpenses(snapshot: OnyxEntry<SearchResults>, predicate: (transaction: Transaction) => boolean = () => true): number {
    return Object.entries(snapshot?.data ?? {}).filter(([key, value]) => {
        if (!key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION)) {
            return false;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const transaction = value as Transaction;
        return !isDeletedTransaction(transaction) && !isTransactionPendingDelete(transaction) && predicate(transaction);
    }).length;
}

export {APP_SUGGESTION_RECEIPT_THRESHOLD, CARD_SUGGESTION_EXPENSE_THRESHOLD, countExpenses};
