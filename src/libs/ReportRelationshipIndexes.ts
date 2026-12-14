import ONYXKEYS from '@src/ONYXKEYS';
/** Shares report and transaction groupings across selectors reading the same Onyx collection snapshot. */
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

import {buildTransactionsByReportID} from './TodosUtils';

type ReportRelationshipIndex = {
    childrenByChat: Record<string, string[]>;
    reportsByPolicy: Record<string, Report[]>;
};

const reportIndexes = new WeakMap<NonNullable<OnyxCollection<Report>>, ReportRelationshipIndex>();
const transactionIndexes = new WeakMap<NonNullable<OnyxCollection<Transaction>>, Record<string, Transaction[]>>();
const emptyReportIndex: ReportRelationshipIndex = {childrenByChat: {}, reportsByPolicy: {}};
const emptyTransactions: Record<string, Transaction[]> = {};

function selectReportRelationshipIndex(state: OnyxStateView): ReportRelationshipIndex {
    const reports = state[ONYXKEYS.COLLECTION.REPORT];
    if (!reports) {
        return emptyReportIndex;
    }

    const cachedIndex = reportIndexes.get(reports);
    if (cachedIndex) {
        return cachedIndex;
    }

    const index: ReportRelationshipIndex = {childrenByChat: {}, reportsByPolicy: {}};
    for (const report of Object.values(reports)) {
        if (!report?.reportID) {
            continue;
        }
        if (report.chatReportID && report.chatReportID !== report.reportID) {
            (index.childrenByChat[report.chatReportID] ??= []).push(report.reportID);
        }
        if (report.policyID) {
            (index.reportsByPolicy[report.policyID] ??= []).push(report);
        }
    }
    reportIndexes.set(reports, index);
    return index;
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

export {selectReportRelationshipIndex, selectTransactionsByReport};
export type {ReportRelationshipIndex};
