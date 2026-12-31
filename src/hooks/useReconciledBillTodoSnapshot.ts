/**
 * Reconciles cached bill to-do Search snapshots against live Onyx report state so bills paid or approved offline
 * leave Ready to pay and Needs approval immediately, and bills that become payable locally appear in Ready to pay
 * while standalone received invoices from the snapshot remain visible.
 */
import type {SearchFooterTotal} from '@components/Search/types';

import {isBillInPayableApprovalState, isBillReimbursementPending, isBillReport} from '@libs/BillUtils';
import {isInvoiceReport, isProcessingReport, isSettled} from '@libs/ReportTypeAndStatus';
import type {ReportKey, SearchKey} from '@libs/SearchKeyUtils';
import {isReportEntry} from '@libs/SearchKeyUtils';
import {doesTransactionMatchFooterTotal, isTransactionEntry} from '@libs/SearchUIUtils';
import {isPayableBillTodoReport} from '@libs/TodosUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportActions, ReportMetadata, ReportNameValuePairs, SearchResults, Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxEntry, OnyxStateView} from 'react-native-onyx';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyxState from './useOnyxState';

type BillTodoReconciliation = {
    removedReportIDs: string[];
    addedBillIDs: string[];
};

type AddedBillEntry = {
    report: Report;
    policy: OnyxEntry<Policy>;
    reportNameValuePairs: OnyxEntry<ReportNameValuePairs>;
    reportActions: OnyxEntry<ReportActions>;
    reportMetadata: OnyxEntry<ReportMetadata>;
    transactions: Transaction[];
    transactionViolationsByID: Record<string, TransactionViolations>;
};

const EMPTY_RECONCILIATION: BillTodoReconciliation = {removedReportIDs: [], addedBillIDs: []};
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

function isBillPayableFromState(state: OnyxStateView, report: Report, login: string, shouldRequireDesignatedPayer = true): boolean {
    const policy = report.policyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`] : undefined;
    const billReportNameValuePairs = state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
    const linkedInvoiceID = billReportNameValuePairs?.invoiceID ? String(billReportNameValuePairs.invoiceID) : undefined;
    const linkedInvoice = linkedInvoiceID ? state[`${ONYXKEYS.COLLECTION.REPORT}${linkedInvoiceID}`] : undefined;
    const linkedInvoiceNameValuePairs = linkedInvoiceID ? state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${linkedInvoiceID}`] : undefined;
    const linkedInvoicePolicy = linkedInvoice?.policyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${linkedInvoice.policyID}`] : undefined;
    return isPayableBillTodoReport({
        report,
        policy,
        login,
        billReportNameValuePairs,
        linkedInvoice,
        linkedInvoiceNameValuePairs,
        linkedInvoicePolicy,
        shouldRequireDesignatedPayer,
    });
}

function hasReportLeftBillTodo(
    searchKey: typeof CONST.SEARCH.SEARCH_KEYS.BILLS_PAY | typeof CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE,
    state: OnyxStateView,
    liveReport: OnyxEntry<Report>,
    accountID: number,
    login: string,
): boolean {
    // Reports absent from live Onyx (such as snapshot-only standalone invoices) stay visible.
    if (!liveReport) {
        return false;
    }

    if (searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY) {
        if (isSettled(liveReport) || isBillReimbursementPending(liveReport)) {
            return true;
        }
        if (!isBillReport(liveReport)) {
            return false;
        }
        const policy = liveReport.policyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${liveReport.policyID}`] : undefined;
        if (policy && login) {
            // Search already checked the payer filter on the server, and Auth defaults policy.reimburser to the owner when no payer is set, so do not drop a snapshot bill for another policy admin.
            return !isBillPayableFromState(state, liveReport, login, false);
        }
        // When policy or login is not hydrated, still drop bills that moved out of a payable approval state (for example unapproved offline).
        return !isBillInPayableApprovalState(liveReport, policy);
    }

    return !isProcessingReport(liveReport) || (accountID !== CONST.DEFAULT_NUMBER_ID && liveReport.managerID !== accountID);
}

function selectAddedBillData(state: OnyxStateView, addedBillIDs: string[]): AddedBillEntry[] | undefined {
    if (addedBillIDs.length === 0) {
        return undefined;
    }

    const addedBillIDSet = new Set(addedBillIDs);
    const transactionsByReportID: Record<string, Transaction[]> = {};
    const allTransactions = state[ONYXKEYS.COLLECTION.TRANSACTION];
    for (const transaction of Object.values(allTransactions ?? {})) {
        if (!transaction?.reportID || !addedBillIDSet.has(transaction.reportID)) {
            continue;
        }
        const list = transactionsByReportID[transaction.reportID];
        if (list) {
            list.push(transaction);
        } else {
            transactionsByReportID[transaction.reportID] = [transaction];
        }
    }

    const entries: AddedBillEntry[] = [];
    for (const reportID of addedBillIDs) {
        const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (!report) {
            continue;
        }
        const transactions = transactionsByReportID[reportID] ?? [];
        const transactionViolationsByID: Record<string, TransactionViolations> = {};
        for (const transaction of transactions) {
            const violations = state[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
            if (violations) {
                transactionViolationsByID[transaction.transactionID] = violations;
            }
        }
        entries.push({
            report,
            policy: report.policyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`] : undefined,
            reportNameValuePairs: state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`],
            reportActions: state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`],
            reportMetadata: state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`],
            transactions,
            transactionViolationsByID,
        });
    }

    return entries;
}

function reconcileBillTodoSnapshot(
    snapshot: SearchResults,
    removedReportIDs: string[],
    addedBillEntries: AddedBillEntry[] | undefined,
    footerTotal: SearchFooterTotal | undefined,
): SearchResults {
    const removedIDSet = new Set(removedReportIDs);
    const snapshotData = snapshot.data ?? {};
    const filteredData: SearchResults['data'] = {...snapshotData};
    let removedTransactionCount = 0;
    let removedTotal = 0;
    let hasRemainingVisibleReport = false;

    for (const key of Object.keys(snapshotData)) {
        if (isReportEntry(key)) {
            const reportID = key.slice(ONYXKEYS.COLLECTION.REPORT.length);
            if (removedIDSet.has(reportID)) {
                Reflect.deleteProperty(filteredData, key);
                continue;
            }
            if (isVisibleBillSearchReport(snapshotData[key])) {
                hasRemainingVisibleReport = true;
            }
            continue;
        }

        if (isTransactionEntry(key)) {
            const transaction = snapshotData[key];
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

    let addedBillCount = 0;
    let addedTransactionCount = 0;
    let addedTotal = 0;
    let addedCurrency: string | undefined;

    for (const entry of addedBillEntries ?? []) {
        const {report, policy, reportNameValuePairs, reportActions, reportMetadata, transactions, transactionViolationsByID} = entry;
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;
        filteredData[reportKey] = report;
        addedBillCount += 1;

        if (report.policyID && policy) {
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${report.policyID}` as const;
            if (!filteredData[policyKey]) {
                filteredData[policyKey] = policy;
            }
        }
        if (reportNameValuePairs) {
            filteredData[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`] = reportNameValuePairs;
        }
        if (reportActions) {
            filteredData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`] = reportActions;
        }
        if (reportMetadata) {
            filteredData[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`] = reportMetadata;
        }

        for (const transaction of transactions) {
            filteredData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
            addedTransactionCount += 1;
            if (transaction.groupAmount && doesTransactionMatchFooterTotal(transaction, footerTotal)) {
                addedTotal -= transaction.groupAmount;
            }
            if (!addedCurrency && transaction.groupCurrency) {
                addedCurrency = transaction.groupCurrency;
            }
            const violations = transactionViolationsByID[transaction.transactionID];
            if (violations) {
                filteredData[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] = violations;
            }
        }

        if (!addedCurrency && report.currency) {
            addedCurrency = report.currency;
        }
    }

    if (!hasRemainingVisibleReport && addedBillCount === 0 && !snapshot.search.hasMoreResults) {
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
            hasResults: hasRemainingVisibleReport || addedBillCount > 0 || snapshot.search.hasMoreResults,
            ...(snapshot.search.count !== undefined && {count: Math.max(snapshot.search.count - removedTransactionCount + addedTransactionCount, 0)}),
            ...(snapshot.search.total !== undefined && {total: snapshot.search.total - removedTotal + addedTotal}),
            ...(snapshot.search.reportCount !== undefined && {reportCount: Math.max(snapshot.search.reportCount - removedIDSet.size + addedBillCount, 0)}),
            ...(!snapshot.search.currency && addedCurrency && {currency: addedCurrency}),
        },
        data: filteredData,
    };
}

/**
 * Reconciles a cached BILLS_PAY or BILLS_APPROVE snapshot against live Onyx report state, dropping bills paid or
 * approved offline and adding bills that become payable locally on the default Ready to pay query while keeping
 * standalone received invoices from the snapshot intact.
 */
function useReconciledBillTodoSnapshot(
    searchKey: SearchKey | undefined,
    snapshotSearchResults: OnyxEntry<SearchResults>,
    footerTotal: SearchFooterTotal | undefined,
    isDefaultBillTodoQuery = false,
): SearchResults | undefined {
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const isBillTodo = isBillTodoSearchKey(searchKey);
    const snapshotReportKeys = isBillTodo ? getSnapshotBillReportKeys(snapshotSearchResults?.data) : [];
    const shouldCheckLocalPayableBills = searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY && isDefaultBillTodoQuery && !!snapshotSearchResults?.data;
    const hasMoreResults = !!snapshotSearchResults?.search?.hasMoreResults;

    const {removedReportIDs, addedBillIDs} = useOnyxState((state: OnyxStateView) => {
        if (!isBillTodo || (snapshotReportKeys.length === 0 && !shouldCheckLocalPayableBills)) {
            return EMPTY_RECONCILIATION;
        }

        const accountID =
            searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE || shouldCheckLocalPayableBills ? (state[ONYXKEYS.SESSION]?.accountID ?? CONST.DEFAULT_NUMBER_ID) : CONST.DEFAULT_NUMBER_ID;
        const login = searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY ? (currentUserLogin ?? state[ONYXKEYS.SESSION]?.email ?? '') : '';
        const removed: string[] = [];

        for (const reportKey of snapshotReportKeys) {
            if (hasReportLeftBillTodo(searchKey, state, state[reportKey], accountID, login)) {
                removed.push(reportKey.slice(ONYXKEYS.COLLECTION.REPORT.length));
            }
        }

        const added: string[] = [];
        if (shouldCheckLocalPayableBills) {
            const snapshotReportKeySet = new Set<string>(snapshotReportKeys);
            const allReports = state[ONYXKEYS.COLLECTION.REPORT];

            for (const report of Object.values(allReports ?? {})) {
                if (!report?.reportID || !isBillReport(report)) {
                    continue;
                }
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`;
                if (snapshotReportKeySet.has(reportKey)) {
                    continue;
                }
                // On paginated snapshots, only overlay bills with local pending approval or creation updates so page 2 bills are not pulled onto page 1.
                if (hasMoreResults && !report.pendingFields?.nextStep && !report.pendingFields?.createReport) {
                    continue;
                }
                if (isBillPayableFromState(state, report, login)) {
                    added.push(report.reportID);
                }
            }
        }

        if (removed.length === 0 && added.length === 0) {
            return EMPTY_RECONCILIATION;
        }
        return {removedReportIDs: removed, addedBillIDs: added};
    }, LIVE_DATA_OPTIONS);

    const addedBillEntries = useOnyxState((state: OnyxStateView) => selectAddedBillData(state, addedBillIDs), LIVE_DATA_OPTIONS);

    if (!snapshotSearchResults || (removedReportIDs.length === 0 && (!addedBillEntries || addedBillEntries.length === 0))) {
        return snapshotSearchResults ?? undefined;
    }

    return reconcileBillTodoSnapshot(snapshotSearchResults, removedReportIDs, addedBillEntries, footerTotal);
}

export default useReconciledBillTodoSnapshot;
