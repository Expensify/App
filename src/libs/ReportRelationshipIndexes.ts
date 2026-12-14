/** Shares transaction groupings across selectors reading the same Onyx collection snapshot. */
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

import {buildTransactionsByReportID} from './TodosUtils';

type GetTransactionIndex = () => Record<string, Transaction[]>;

const transactionIndexes = new WeakMap<NonNullable<OnyxCollection<Transaction>>, Record<string, Transaction[]>>();
const emptyTransactions: Record<string, Transaction[]> = {};

function getTransactionBuckets(getIndex: GetTransactionIndex): Record<string, Transaction[]> {
    // Existing report helpers look up transactions by report ID. Don't read the index unless a helper needs a bucket.
    return new Proxy({}, {get: (_target, key) => (typeof key === 'string' ? getIndex()[key] : undefined)});
}

function selectTransactionsByReport(state: OnyxStateView): Record<string, Transaction[]> {
    const transactions = state[ONYXKEYS.COLLECTION.TRANSACTION];
    if (!transactions) {
        return emptyTransactions;
    }

    const cachedIndex = transactionIndexes.get(transactions);
    if (cachedIndex) {
        return cachedIndex;
    }

    const index = buildTransactionsByReportID(transactions);
    transactionIndexes.set(transactions, index);
    return index;
}

export {getTransactionBuckets, selectTransactionsByReport};
export type {GetTransactionIndex};
