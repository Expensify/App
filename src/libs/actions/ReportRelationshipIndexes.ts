/** Publishes report relationship buckets for member-level Onyx reads. */
import type {ReportIndexBucketKey} from '@libs/ReportRelationshipIndexes';
import {getPolicyOwnerReportIDsKey, isPolicyOwnerReportCandidate} from '@libs/ReportRelationshipIndexes';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxMultiSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type Buckets = Map<ReportIndexBucketKey, string[]>;

const REPORT_RELATIONSHIP_INDEX_KEYS = [
    ONYXKEYS.RAM_ONLY_REPORT_RELATIONSHIP_INDEXES_READY,
    ONYXKEYS.COLLECTION.RAM_ONLY_CHILD_REPORT_IDS_BY_CHAT,
    ONYXKEYS.COLLECTION.RAM_ONLY_TRANSACTION_IDS_BY_REPORT,
    ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_IDS_BY_POLICY_AND_OWNER,
];

function addToBucket(buckets: Buckets, key: ReportIndexBucketKey, id: string) {
    const ids = buckets.get(key);
    if (ids) {
        ids.push(id);
    } else {
        buckets.set(key, [id]);
    }
}

function buildReportBuckets(reports: OnyxCollection<Report>): Buckets {
    const buckets: Buckets = new Map();
    for (const report of Object.values(reports ?? {})) {
        if (!report?.reportID) {
            continue;
        }
        if (report.chatReportID && report.chatReportID !== report.reportID) {
            addToBucket(buckets, `${ONYXKEYS.COLLECTION.RAM_ONLY_CHILD_REPORT_IDS_BY_CHAT}${report.chatReportID}`, report.reportID);
        }
        // The remaining eligibility checks depend on policy settings, violations and report actions.
        if (report.policyID && report.ownerAccountID !== undefined && isPolicyOwnerReportCandidate(report)) {
            addToBucket(buckets, getPolicyOwnerReportIDsKey(report.policyID, report.ownerAccountID), report.reportID);
        }
    }
    return buckets;
}

function buildTransactionBuckets(transactions: OnyxCollection<Transaction>): Buckets {
    const buckets: Buckets = new Map();
    for (const [transactionKey, transaction] of Object.entries(transactions ?? {})) {
        if (!transaction?.reportID) {
            continue;
        }
        const transactionID = transactionKey.slice(ONYXKEYS.COLLECTION.TRANSACTION.length);
        if (transactionID) {
            addToBucket(buckets, `${ONYXKEYS.COLLECTION.RAM_ONLY_TRANSACTION_IDS_BY_REPORT}${transaction.reportID}`, transactionID);
        }
    }
    return buckets;
}

function publishChangedBuckets(previous: Buckets, next: Buckets) {
    const updates: OnyxMultiSetInput = {};
    for (const [key, ids] of next) {
        const previousIDs = previous.get(key);
        if (previousIDs?.length !== ids.length || !ids.every((id, index) => previousIDs[index] === id)) {
            updates[key] = ids;
        }
    }
    for (const key of previous.keys()) {
        if (!next.has(key)) {
            updates[key] = null;
        }
    }
    if (Object.keys(updates).length > 0) {
        // Publish both sides of a move in a single batch.
        Onyx.multiSet(updates);
    }
}

/** The app owns these subscriptions even when no report screen is mounted. */
function startReportRelationshipIndexes() {
    let reportBuckets: Buckets = new Map();
    let transactionBuckets: Buckets = new Map();
    let stopped = false;

    // One app-level listener projects the source collection into buckets shared by all report selectors.
    const reportsConnection = Onyx.connectWithoutView({
        key: ONYXKEYS.COLLECTION.REPORT,
        callback: (reports) => {
            const next = buildReportBuckets(reports);
            publishChangedBuckets(reportBuckets, next);
            reportBuckets = next;
        },
    });
    // Transaction membership must stay current even when no selector has read a transaction bucket yet.
    const transactionsConnection = Onyx.connectWithoutView({
        key: ONYXKEYS.COLLECTION.TRANSACTION,
        callback: (transactions) => {
            const next = buildTransactionBuckets(transactions);
            publishChangedBuckets(transactionBuckets, next);
            transactionBuckets = next;
        },
    });

    // Onyx clears the RAM-only buckets even if a reconnect reseeds the same membership before source notifications.
    const clearConnection = Onyx.connectWithoutView({
        key: ONYXKEYS.RAM_ONLY_REPORT_RELATIONSHIP_INDEXES_READY,
        callback: (isReady) => {
            if (isReady) {
                return;
            }
            // Let the source subscribers consume the clear notifications before republishing their latest buckets.
            queueMicrotask(() => {
                if (stopped) {
                    return;
                }
                Onyx.multiSet({
                    ...Object.fromEntries(reportBuckets),
                    ...Object.fromEntries(transactionBuckets),
                    [ONYXKEYS.RAM_ONLY_REPORT_RELATIONSHIP_INDEXES_READY]: true,
                });
            });
        },
    });

    return () => {
        stopped = true;
        reportsConnection.unsubscribe();
        transactionsConnection.unsubscribe();
        clearConnection.unsubscribe();
    };
}

export default startReportRelationshipIndexes;
export {REPORT_RELATIONSHIP_INDEX_KEYS};
