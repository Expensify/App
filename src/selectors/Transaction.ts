import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type TransactionType from '@src/types/onyx/Transaction';

import type {OnyxEntry, OnyxStateView} from 'react-native-onyx';

/** Resolves the original (container) transaction ID that a split child points to. */
const originalTransactionIDSelector = (transaction: OnyxEntry<TransactionType>): string | undefined => transaction?.comment?.originalTransactionID;

const isSplitContainerTransactionSelector = (transaction: OnyxEntry<TransactionType>): boolean | undefined => transaction?.reportID === CONST.REPORT.SPLIT_REPORT_ID;

/**
 * Reads a report's transactions through the reportID index, so a `useOnyxState` selector depends only on that report's
 * transactions. The index is built from live data, so this can't answer for a Search snapshot.
 */
function getIndexedReportTransactions(state: OnyxStateView, reportID: string | undefined): TransactionType[] {
    const reportTransactions: TransactionType[] = [];
    if (!reportID) {
        return reportTransactions;
    }
    for (const transactionID of state[`${ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_REPORT_ID}${reportID}`] ?? []) {
        const transaction = state[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (transaction) {
            reportTransactions.push(transaction);
        }
    }
    return reportTransactions;
}

export {originalTransactionIDSelector, isSplitContainerTransactionSelector, getIndexedReportTransactions};
