import CONST from '@src/CONST';
import type {Policy, Report, ReportActions, ReportNameValuePairs, Rule, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {canMergeReports, doReportsHaveMatchingReportFieldValues, isReportExportedOrPending} from './ReportUtils';

type ShouldSuggestMergeReportsParams = {
    sourceReport: OnyxEntry<Report>;
    destinationReport: OnyxEntry<Report>;
    selectedTransactionIDs: string[];
    selectedTransactions: Transaction[];
    allTransactions?: OnyxCollection<Transaction>;
    currentUserAccountID: number | undefined;
    reportOwnerLogin: string | undefined;
    reportManagerLogin: string | undefined;
    policy: OnyxEntry<Policy>;
    rules: OnyxCollection<Rule>;
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
    sourceReportExportData: ReportExportData;
    destinationReportExportData: ReportExportData;
};

type ReportExportData = {
    liveReport: OnyxEntry<Report>;
    liveReportActions: OnyxEntry<ReportActions>;
    snapshotReport: OnyxEntry<Report>;
    snapshotReportActions: OnyxEntry<ReportActions>;
};

type SourceReportSelection = Pick<ShouldSuggestMergeReportsParams, 'sourceReport' | 'destinationReport' | 'selectedTransactionIDs' | 'selectedTransactions' | 'allTransactions'>;

function isReportExportedFromAnySource({liveReport, liveReportActions, snapshotReport, snapshotReportActions}: ReportExportData): boolean {
    return isReportExportedOrPending(liveReportActions, liveReport) || isReportExportedOrPending(snapshotReportActions, snapshotReport);
}

function canHaveFullSourceReportSelection(selection: Omit<SourceReportSelection, 'allTransactions'>): selection is SourceReportSelection & {sourceReport: Report; destinationReport: Report} {
    const {sourceReport, destinationReport, selectedTransactionIDs, selectedTransactions} = selection;
    return (
        !!sourceReport?.reportID &&
        !!destinationReport?.reportID &&
        sourceReport.reportID !== destinationReport.reportID &&
        sourceReport.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        destinationReport.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        !!sourceReport.transactionCount &&
        selectedTransactionIDs.length === sourceReport.transactionCount &&
        selectedTransactions.length === sourceReport.transactionCount
    );
}

function hasFullSourceReportSelection(selection: SourceReportSelection): boolean {
    if (!canHaveFullSourceReportSelection(selection)) {
        return false;
    }

    const {sourceReport, selectedTransactionIDs, selectedTransactions, allTransactions} = selection;
    // Count equality can hide duplicate IDs or pending deletions, so both inputs must describe the same full active source set.
    const uniqueSelectedTransactionIDs = new Set(selectedTransactionIDs);
    const selectedTransactionIDSet = new Set(selectedTransactions.map((transaction) => transaction.transactionID));
    return (
        uniqueSelectedTransactionIDs.size === sourceReport.transactionCount &&
        selectedTransactionIDSet.size === sourceReport.transactionCount &&
        selectedTransactions.every(
            (transaction) =>
                transaction.reportID === sourceReport.reportID &&
                transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
                uniqueSelectedTransactionIDs.has(transaction.transactionID),
        ) &&
        // The optimistic count can lag behind a newly added expense. Search may only have some expenses in live Onyx.
        !Object.values(allTransactions ?? {}).some(
            (transaction) =>
                transaction?.reportID === sourceReport.reportID &&
                transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
                !uniqueSelectedTransactionIDs.has(transaction.transactionID),
        )
    );
}

function shouldSuggestMergeReports({
    sourceReport,
    destinationReport,
    selectedTransactionIDs,
    selectedTransactions,
    allTransactions,
    currentUserAccountID,
    reportOwnerLogin,
    reportManagerLogin,
    policy,
    rules,
    reportNameValuePairs,
    sourceReportExportData,
    destinationReportExportData,
}: ShouldSuggestMergeReportsParams): boolean {
    if (!hasFullSourceReportSelection({sourceReport, destinationReport, selectedTransactionIDs, selectedTransactions, allTransactions})) {
        return false;
    }

    if (isReportExportedFromAnySource(sourceReportExportData) || isReportExportedFromAnySource(destinationReportExportData)) {
        return false;
    }

    if (!doReportsHaveMatchingReportFieldValues([sourceReport, destinationReport], policy)) {
        return false;
    }

    return canMergeReports([sourceReport, destinationReport], currentUserAccountID, rules, reportOwnerLogin, reportManagerLogin, reportNameValuePairs, policy);
}

export default shouldSuggestMergeReports;
export {canHaveFullSourceReportSelection};
export type {ShouldSuggestMergeReportsParams};
