import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Policy, Report, ReportActions, ReportNameValuePairs, Rule, Transaction} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {getLoginByAccountID} from './PersonalDetailsUtils';
import {canMergeReports, doReportsHaveMatchingReportFieldValues, isReportExportedOrPending} from './ReportUtils';

type SourceReportSelection = {
    sourceReport: OnyxEntry<Report>;
    destinationReport: OnyxEntry<Report>;
    selectedTransactionIDs: string[];
    selectedTransactions: Transaction[];
};

type MergeReportSelection = SourceReportSelection & {sourceReport: Report; destinationReport: Report};

type ShouldSuggestMergeReportsParams = MergeReportSelection & {
    allTransactions?: OnyxCollection<Transaction>;
    currentUserAccountID: number | undefined;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    allPolicies: OnyxCollection<Policy>;
    allReportActions: OnyxCollection<ReportActions>;
    rules: OnyxCollection<Rule>;
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
    searchData: SearchResults['data'] | undefined;
};

type CurrentMergeSelectionParams = {
    selectedTransactions: Transaction[];
    initialTransactions: OnyxCollection<Transaction>;
    currentTransactions: OnyxCollection<Transaction>;
    searchData: SearchResults['data'] | undefined;
};

function getCurrentMergeSelection({selectedTransactions, initialTransactions, currentTransactions, searchData}: CurrentMergeSelectionParams): Transaction[] {
    return selectedTransactions.flatMap((transaction) => {
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
        const currentTransaction = currentTransactions?.[transactionKey];
        // An expense missing from live Onyx may exist only in Search, unless it disappeared after the suggestion opened.
        return currentTransaction ?? (initialTransactions?.[transactionKey] ? [] : (searchData?.[transactionKey] ?? transaction));
    });
}

function getReportForMergeValidation(liveReport: Report, searchData: SearchResults['data'] | undefined): Report {
    const snapshotReport = searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${liveReport.reportID}`];
    const report = snapshotReport ? {...snapshotReport, ...liveReport} : liveReport;
    // Search displays the snapshot report state, while selection and report fields must reflect current edits.
    return {
        ...report,
        fieldList: liveReport.fieldList ?? snapshotReport?.fieldList,
        transactionCount: liveReport.transactionCount,
    };
}

function isReportExportedFromAnySource(report: Report, allReportActions: OnyxCollection<ReportActions>, searchData: SearchResults['data'] | undefined): boolean {
    const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}` as const;
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;

    return isReportExportedOrPending(allReportActions?.[actionsKey], report) || isReportExportedOrPending(searchData?.[actionsKey], searchData?.[reportKey]);
}

function canHaveFullSourceReportSelection(selection: SourceReportSelection): selection is MergeReportSelection {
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

function hasFullSourceReportSelection(selection: SourceReportSelection, allTransactions: OnyxCollection<Transaction>): boolean {
    if (!canHaveFullSourceReportSelection(selection)) {
        return false;
    }

    const {sourceReport, selectedTransactionIDs, selectedTransactions} = selection;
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
    sourceReport: currentSourceReport,
    destinationReport: currentDestinationReport,
    selectedTransactionIDs,
    selectedTransactions,
    allTransactions,
    currentUserAccountID,
    personalDetails,
    allPolicies,
    allReportActions,
    rules,
    reportNameValuePairs,
    searchData,
}: ShouldSuggestMergeReportsParams): boolean {
    const sourceReport = getReportForMergeValidation(currentSourceReport, searchData);
    const destinationReport = getReportForMergeValidation(currentDestinationReport, searchData);
    if (!hasFullSourceReportSelection({sourceReport, destinationReport, selectedTransactionIDs, selectedTransactions}, allTransactions)) {
        return false;
    }

    if (isReportExportedFromAnySource(currentSourceReport, allReportActions, searchData) || isReportExportedFromAnySource(currentDestinationReport, allReportActions, searchData)) {
        return false;
    }

    const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${sourceReport.policyID}`];
    if (!doReportsHaveMatchingReportFieldValues([sourceReport, destinationReport], policy)) {
        return false;
    }

    const reportOwnerLogin = getLoginByAccountID(sourceReport.ownerAccountID, personalDetails);
    const reportManagerLogin = getLoginByAccountID(sourceReport.managerID, personalDetails);
    return canMergeReports([sourceReport, destinationReport], currentUserAccountID, rules, reportOwnerLogin, reportManagerLogin, reportNameValuePairs, policy);
}

export default shouldSuggestMergeReports;
export {canHaveFullSourceReportSelection, getCurrentMergeSelection};
export type {SourceReportSelection};
