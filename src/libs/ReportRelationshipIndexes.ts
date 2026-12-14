/** Reads relationship buckets individually so a selector never has to subscribe to an entire index. */
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxStateView} from 'react-native-onyx';

import {isOpenOrProcessingReport} from './ReportUtils';

type ReportIndexBucketKey = `${(typeof ONYXKEYS.COLLECTION)[
    | 'RAM_ONLY_CHILD_REPORT_IDS_BY_CHAT'
    | 'RAM_ONLY_TRANSACTION_IDS_BY_REPORT'
    | 'RAM_ONLY_REPORT_IDS_BY_POLICY_AND_OWNER']}${string}`;

function getPolicyOwnerReportIDsKey(policyID: string, ownerAccountID: number) {
    return `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_IDS_BY_POLICY_AND_OWNER}${policyID}_${ownerAccountID}` as const;
}

function isPolicyOwnerReportCandidate(report: Report): boolean {
    return isOpenOrProcessingReport(report);
}

function readReportIndexBucket(state: OnyxStateView, key: ReportIndexBucketKey, markIndexPending: () => void): string[] {
    if (!state[ONYXKEYS.RAM_ONLY_REPORT_RELATIONSHIP_INDEXES_READY]) {
        markIndexPending();
    }
    return state[key] ?? [];
}

function selectTransactionsByReport(state: OnyxStateView, reportID: string, markIndexPending: () => void): Transaction[] {
    if (!reportID) {
        return [];
    }

    const transactionIDs = readReportIndexBucket(state, `${ONYXKEYS.COLLECTION.RAM_ONLY_TRANSACTION_IDS_BY_REPORT}${reportID}`, markIndexPending);
    const transactions: Transaction[] = [];
    for (const transactionID of transactionIDs) {
        const transaction = state[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (transaction?.reportID !== reportID) {
            markIndexPending();
            continue;
        }
        transactions.push(transaction);
    }
    return transactions;
}

function getTransactionBuckets(state: OnyxStateView, markIndexPending: () => void): Record<string, Transaction[]> {
    // Existing report helpers look up transactions by report ID. Only read a bucket when they ask for it.
    const buckets = new Map<string, Transaction[]>();
    return new Proxy(
        {},
        {
            get: (_target, reportID) => {
                if (typeof reportID !== 'string') {
                    return undefined;
                }
                const cached = buckets.get(reportID);
                if (cached) {
                    return cached;
                }
                const transactions = selectTransactionsByReport(state, reportID, markIndexPending);
                buckets.set(reportID, transactions);
                return transactions;
            },
        },
    );
}

export {getPolicyOwnerReportIDsKey, getTransactionBuckets, isPolicyOwnerReportCandidate, readReportIndexBucket, selectTransactionsByReport};
export type {ReportIndexBucketKey};
