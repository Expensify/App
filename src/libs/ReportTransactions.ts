/**
 * Holds the Onyx-backed transactions of each report. This file never imports ReportUtils, so modules whose graph reaches
 * ReportUtils (like PolicyUtils/approvals) can use it without an import cycle.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {isIOUReport} from './ReportTypeAndStatus';

let isTransactionCacheEmpty = false;
let deprecatedReportsTransactions: Record<string, Transaction[]> = {};
Onyx.connect({
    key: ONYXKEYS.COLLECTION.TRANSACTION,
    callback: (value) => {
        const transactions = Object.values(value ?? {});
        isTransactionCacheEmpty = transactions.length === 0;
        deprecatedReportsTransactions = transactions.reduce<Record<string, Transaction[]>>((all, transaction) => {
            const reportsMap = all;
            if (!transaction?.reportID) {
                return reportsMap;
            }

            if (!reportsMap[transaction.reportID]) {
                reportsMap[transaction.reportID] = [];
            }
            reportsMap[transaction.reportID].push(transaction);

            return all;
        }, {});
    },
});

/**
 * @deprecated This function is being migrated and will be removed later.
 * If you need to use this function, you must explicitly pass the `allReportsTransactions` parameter
 * instead of relying on the default value. In React components, prefer using the `useReportTransactions` hook.
 */
function getReportTransactions(reportID: string | undefined, allReportsTransactions: Record<string, Transaction[]> = deprecatedReportsTransactions): Transaction[] {
    if (!reportID) {
        return [];
    }

    return allReportsTransactions[reportID] ?? [];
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

function doesReportContainRequestsFromMultipleUsers(iouReport: OnyxEntry<Report>, shouldExcludeDeletedTransactions = false): boolean {
    const transactions = getReportTransactions(iouReport?.reportID).filter(
        (transaction) => !shouldExcludeDeletedTransactions || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    );

    return isIOUReport(iouReport) && transactions.some((transaction) => (Number(transaction?.modifiedAmount) || transaction?.amount) <= 0);
}

/** False until Onyx has hydrated the collection, including any expenses without a report ID. */
function hasEmptyTransactionCache(): boolean {
    return isTransactionCacheEmpty;
}

export {getReportTransactions, getAllSortedTransactions, doesReportContainRequestsFromMultipleUsers, hasEmptyTransactionCache};
