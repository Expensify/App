/**
 * Groups the transactions by reportID once per transactions collection, so the names and attention parts share one
 * grouping instead of each regrouping every transaction.
 */
import {buildTransactionsByReportID} from '@libs/TodosUtils';

import type {Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

let lastTransactions: OnyxCollection<Transaction> | undefined;
let lastTransactionsByReportID: Record<string, Transaction[]> = {};

function getTransactionsByReportID(transactions: OnyxCollection<Transaction>): Record<string, Transaction[]> {
    if (transactions !== lastTransactions) {
        lastTransactions = transactions;
        lastTransactionsByReportID = buildTransactionsByReportID(transactions);
    }
    return lastTransactionsByReportID;
}

export default getTransactionsByReportID;
