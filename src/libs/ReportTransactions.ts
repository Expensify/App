/**
 * Holds the Onyx-backed transactions of each report. This file never imports ReportUtils, so modules whose graph reaches
 * ReportUtils (like PolicyUtils/approvals) can use it without an import cycle.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

let deprecatedAllTransactions: OnyxCollection<Transaction>;
Onyx.connect({
    key: ONYXKEYS.COLLECTION.TRANSACTION,
    callback: (value) => {
        deprecatedAllTransactions = value;
    },
});

let transactionIDsByReportID: OnyxCollection<readonly string[]>;
// Actions and utilities call getReportTransactions outside React, so they need the index in a variable they can read synchronously.
Onyx.connectWithoutView({
    key: ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_REPORT_ID,
    callback: (value) => {
        transactionIDsByReportID = value;
    },
});

type ReportTransactionsCacheEntry = {
    allTransactions: OnyxCollection<Transaction>;
    reportTransactions: Transaction[];
};

/**
 * The transactions of a report, per group of the index. A group keeps its array until a transaction joins or leaves
 * the report, so the entry only has to be rebuilt when the transaction collection itself changed.
 */
const reportTransactionsByGroup = new WeakMap<readonly string[], ReportTransactionsCacheEntry>();

function getIndexedReportTransactions(reportID: string): Transaction[] {
    const transactionIDs = transactionIDsByReportID?.[`${ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_REPORT_ID}${reportID}`];
    if (!transactionIDs) {
        return [];
    }
    const cached = reportTransactionsByGroup.get(transactionIDs);
    if (cached && cached.allTransactions === deprecatedAllTransactions) {
        return cached.reportTransactions;
    }
    const reportTransactions: Transaction[] = [];
    for (const transactionID of transactionIDs) {
        const transaction = deprecatedAllTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (transaction) {
            reportTransactions.push(transaction);
        }
    }
    reportTransactionsByGroup.set(transactionIDs, {allTransactions: deprecatedAllTransactions, reportTransactions});
    return reportTransactions;
}

/**
 * @deprecated This function is being migrated and will be removed later.
 * If you need to use this function, you must explicitly pass the `allReportsTransactions` parameter
 * instead of relying on the default value. In React components, prefer using the `useReportTransactions` hook.
 */
function getReportTransactions(reportID: string | undefined, allReportsTransactions?: Record<string, Transaction[]>): Transaction[] {
    if (!reportID) {
        return [];
    }
    if (allReportsTransactions) {
        return allReportsTransactions[reportID] ?? [];
    }

    return getIndexedReportTransactions(reportID);
}

/**
 * Return the sorted list transactions of an iou report
 */
function getAllSortedTransactions(iouReportID?: string): Array<OnyxEntry<Transaction>> {
    return getReportTransactions(iouReportID).sort((transA, transB) => {
        if (transA.created < transB.created) {
            return -1;
        }

        if (transA.created > transB.created) {
            return 1;
        }

        return (transA.inserted ?? '') < (transB.inserted ?? '') ? -1 : 1;
    });
}

export {getReportTransactions, getAllSortedTransactions};
