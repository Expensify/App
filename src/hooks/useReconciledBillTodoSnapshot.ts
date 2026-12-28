/**
 * Filters cached bill to-do Search snapshots against live Onyx report state so bills paid or approved offline
 * leave Ready to pay and Needs approval immediately while standalone received invoices remain visible.
 */
import type {SearchFooterTotal} from '@components/Search/types';

import {isBillReimbursementPending, isBillReport} from '@libs/BillUtils';
import {isInvoiceReport, isProcessingReport, isSettled} from '@libs/ReportTypeAndStatus';
import type {ReportKey, SearchKey} from '@libs/SearchKeyUtils';
import {isReportEntry} from '@libs/SearchKeyUtils';
import {doesTransactionMatchFooterTotal, isTransactionEntry} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, SearchResults} from '@src/types/onyx';

import type {OnyxEntry, OnyxStateView} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

const EMPTY_REMOVED_REPORT_IDS: string[] = [];
const LIVE_DATA_OPTIONS = {shouldUseLiveData: true};

function isBillTodoSearchKey(searchKey: SearchKey | undefined): searchKey is typeof CONST.SEARCH.SEARCH_KEYS.BILLS_PAY | typeof CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE {
    return searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY || searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE;
}

function isVisibleBillSearchReport(report: OnyxEntry<Report>): boolean {
    return !!report && !report.isHiddenForBillReceiver && (isBillReport(report) || isInvoiceReport(report));
}

function getSnapshotBillReportKeys(data: SearchResults['data'] | undefined): ReportKey[] {
    if (!data) {
        return [];
    }

    const reportKeys: ReportKey[] = [];
    for (const key of Object.keys(data)) {
        if (isReportEntry(key) && isVisibleBillSearchReport(data[key])) {
            reportKeys.push(key);
        }
    }
    return reportKeys;
}

function hasReportLeftBillTodo(
    searchKey: typeof CONST.SEARCH.SEARCH_KEYS.BILLS_PAY | typeof CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE,
    liveReport: OnyxEntry<Report>,
    accountID: number,
): boolean {
    // Reports absent from live Onyx (such as snapshot-only standalone invoices) stay visible.
    if (!liveReport) {
        return false;
    }

    if (searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY) {
        return isSettled(liveReport) || isBillReimbursementPending(liveReport);
    }

    return !isProcessingReport(liveReport) || (accountID !== CONST.DEFAULT_NUMBER_ID && liveReport.managerID !== accountID);
}

function filterBillTodoSnapshot(snapshot: SearchResults, removedReportIDs: string[], footerTotal: SearchFooterTotal | undefined): SearchResults {
    const removedIDSet = new Set(removedReportIDs);
    const filteredData: SearchResults['data'] = {...snapshot.data};
    let removedTransactionCount = 0;
    let removedTotal = 0;
    let hasRemainingVisibleReport = false;

    for (const key of Object.keys(snapshot.data)) {
        if (isReportEntry(key)) {
            const reportID = key.slice(ONYXKEYS.COLLECTION.REPORT.length);
            if (removedIDSet.has(reportID)) {
                Reflect.deleteProperty(filteredData, key);
                continue;
            }
            if (isVisibleBillSearchReport(snapshot.data[key])) {
                hasRemainingVisibleReport = true;
            }
            continue;
        }

        if (isTransactionEntry(key)) {
            const transaction = snapshot.data[key];
            if (transaction?.reportID && removedIDSet.has(transaction.reportID)) {
                Reflect.deleteProperty(filteredData, key);
                removedTransactionCount += 1;
                if (transaction.groupAmount && doesTransactionMatchFooterTotal(transaction, footerTotal)) {
                    removedTotal -= transaction.groupAmount;
                }
            }
            continue;
        }

        if (
            (key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS) && removedIDSet.has(key.slice(ONYXKEYS.COLLECTION.REPORT_ACTIONS.length))) ||
            (key.startsWith(ONYXKEYS.COLLECTION.REPORT_METADATA) && removedIDSet.has(key.slice(ONYXKEYS.COLLECTION.REPORT_METADATA.length))) ||
            (key.startsWith(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS) && removedIDSet.has(key.slice(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS.length)))
        ) {
            Reflect.deleteProperty(filteredData, key);
        }
    }

    if (!hasRemainingVisibleReport && !snapshot.search.hasMoreResults) {
        return {
            ...snapshot,
            search: {
                ...snapshot.search,
                hasResults: false,
                count: 0,
                total: 0,
                ...(snapshot.search.reportCount !== undefined && {reportCount: 0}),
            },
            data: {},
        };
    }

    return {
        ...snapshot,
        search: {
            ...snapshot.search,
            hasResults: hasRemainingVisibleReport || snapshot.search.hasMoreResults,
            ...(snapshot.search.count !== undefined && {count: Math.max(snapshot.search.count - removedTransactionCount, 0)}),
            ...(snapshot.search.total !== undefined && {total: snapshot.search.total - removedTotal}),
            ...(snapshot.search.reportCount !== undefined && {reportCount: Math.max(snapshot.search.reportCount - removedIDSet.size, 0)}),
        },
        data: filteredData,
    };
}

/**
 * Reconciles a cached BILLS_PAY or BILLS_APPROVE snapshot against live Onyx report keys for the reports in that
 * snapshot only, leaving non-bill searches and standalone received invoices untouched.
 */
function useReconciledBillTodoSnapshot(
    searchKey: SearchKey | undefined,
    snapshotSearchResults: OnyxEntry<SearchResults>,
    footerTotal: SearchFooterTotal | undefined,
): SearchResults | undefined {
    const isBillTodo = isBillTodoSearchKey(searchKey);
    const snapshotReportKeys = isBillTodo ? getSnapshotBillReportKeys(snapshotSearchResults?.data) : [];

    const removedReportIDs = useOnyxState((state: OnyxStateView) => {
        if (!isBillTodo || snapshotReportKeys.length === 0) {
            return EMPTY_REMOVED_REPORT_IDS;
        }

        const accountID = searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE ? (state[ONYXKEYS.SESSION]?.accountID ?? CONST.DEFAULT_NUMBER_ID) : CONST.DEFAULT_NUMBER_ID;
        const removed: string[] = [];

        for (const reportKey of snapshotReportKeys) {
            if (hasReportLeftBillTodo(searchKey, state[reportKey], accountID)) {
                removed.push(reportKey.slice(ONYXKEYS.COLLECTION.REPORT.length));
            }
        }

        return removed.length > 0 ? removed : EMPTY_REMOVED_REPORT_IDS;
    }, LIVE_DATA_OPTIONS);

    if (!snapshotSearchResults || removedReportIDs.length === 0) {
        return snapshotSearchResults ?? undefined;
    }

    return filterBillTodoSnapshot(snapshotSearchResults, removedReportIDs, footerTotal);
}

export default useReconciledBillTodoSnapshot;
