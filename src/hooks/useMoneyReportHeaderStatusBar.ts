import {shouldShowFailedExportToRetry} from '@libs/FailedExportRetryUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import {getFilteredReportActionsForReportView, getOneTransactionThreadReportID, getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {isMarkAsResolvedAction} from '@libs/ReportPrimaryActionUtils';
import {hasOnlyHeldExpenses as hasOnlyHeldExpensesReportUtils, isSettled as isSettledReportUtils} from '@libs/ReportUtils';
import {
    allHavePendingRTERViolation,
    hasDuplicateTransactions,
    isBrokenConnectionViolation,
    hasReceipt,
    isPayAtEndExpense as isPayAtEndExpenseTransactionUtils,
    isPending,
    isScanning,
    shouldSuppressBrokenConnectionStatus,
    shouldShowBrokenConnectionViolationForMultipleTransactions,
} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import {loginSelector} from '@selectors/PersonalDetails';
import {getArchiveReason} from '@selectors/Report';
import {exportFailedTimeSelector} from '@selectors/ReportNameValuePairs';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePaginatedReportActions from './usePaginatedReportActions';
import {usePersonalDetail} from './usePersonalDetails';
import useReportIsArchived from './useReportIsArchived';
import useReportTransactionsCollection from './useReportTransactionsCollection';
import useTransactionsAndViolationsForReport from './useTransactionsAndViolationsForReport';
import useTransactionViolations from './useTransactionViolations';

type StatusBarType = ValueOf<typeof CONST.REPORT.STATUS_BAR_TYPE>;

type StatusBarResult = {
    shouldShowStatusBar: boolean;
    statusBarType: StatusBarType | undefined;
};

function useMoneyReportHeaderStatusBar(reportID: string | undefined, chatReportID: string | undefined): StatusBarResult {
    const {isOffline} = useNetwork();
    const {accountID, email} = useCurrentUserPersonalDetails();

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [ownerLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);

    const {reportActions: unfilteredReportActions} = usePaginatedReportActions(moneyRequestReport?.reportID);
    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);

    const allReportTransactions = useReportTransactionsCollection(reportID);
    const nonDeletedTransactions = getAllNonDeletedTransactions(allReportTransactions, reportActions, isOffline, true);
    const visibleTransactions = nonDeletedTransactions?.filter((t) => isOffline || t.pendingAction !== 'delete');
    const reportTransactionIDs = visibleTransactions?.map((t) => t.transactionID);
    const transactionThreadReportID = getOneTransactionThreadReportID(moneyRequestReport, chatReport, reportActions ?? [], isOffline, reportTransactionIDs);
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`);

    const requestParentReportAction = (() => {
        if (!reportActions || !transactionThreadReport?.parentReportActionID) {
            return null;
        }
        return reportActions.find((action) => action.reportActionID === transactionThreadReport.parentReportActionID);
    })();
    const iouTransactionID = isMoneyRequestAction(requestParentReportAction) ? getOriginalMessage(requestParentReportAction)?.IOUTransactionID : undefined;
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(iouTransactionID)}`);
    const transactionViolations = useTransactionViolations(iouTransactionID);

    const {transactions: reportTransactionsMap, violations} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);
    const transactions = Object.values(reportTransactionsMap);

    const isArchivedReport = useReportIsArchived(moneyRequestReport?.reportID);
    const [exportFailedTime] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(moneyRequestReport?.reportID)}`, {selector: exportFailedTimeSelector});
    const [archiveReason] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${moneyRequestReport?.reportID}`, {selector: getArchiveReason});

    const hasScanningReceipt = transactions.filter((t) => hasReceipt(t)).some(isScanning);
    const hasOnlyPendingTransactions = transactions.length > 0 && transactions.every((t) => isPending(t));
    const hasAllPendingRTERViolations = allHavePendingRTERViolation(transactions, violations, email ?? '', accountID, moneyRequestReport, ownerLogin, policy);
    const shouldShowBrokenConnectionViolation = shouldShowBrokenConnectionViolationForMultipleTransactions(
        transactions,
        moneyRequestReport,
        ownerLogin,
        policy,
        violations,
        email ?? '',
        accountID,
    );
    const hasOnlyHeldExpenses = hasOnlyHeldExpensesReportUtils(transactions);
    const isPayAtEndExpense = isPayAtEndExpenseTransactionUtils(transaction);
    const isReportSettled = isSettledReportUtils(moneyRequestReport);
    const hasDuplicates = !isReportSettled && hasDuplicateTransactions(email ?? '', accountID, moneyRequestReport, ownerLogin, policy, allTransactionViolations, transactions);
    const shouldShowMarkAsResolved = isMarkAsResolvedAction(moneyRequestReport, transactionViolations);
    const isFailedExportToRetryReport = shouldShowFailedExportToRetry(moneyRequestReport, unfilteredReportActions, exportFailedTime, policy, email ?? '');

    const shouldShowStatusBar =
        hasAllPendingRTERViolations ||
        shouldShowBrokenConnectionViolation ||
        hasOnlyHeldExpenses ||
        hasScanningReceipt ||
        isPayAtEndExpense ||
        hasOnlyPendingTransactions ||
        hasDuplicates ||
        shouldShowMarkAsResolved ||
        isFailedExportToRetryReport;

    const getStatusBarType = (): StatusBarType | undefined => {
        if (shouldShowMarkAsResolved) {
            return CONST.REPORT.STATUS_BAR_TYPE.MARK_AS_RESOLVED;
        }
        if (isPayAtEndExpense) {
            if (!isArchivedReport) {
                return CONST.REPORT.STATUS_BAR_TYPE.BOOKING_PENDING;
            }
            if (archiveReason === CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED) {
                return CONST.REPORT.STATUS_BAR_TYPE.BOOKING_ARCHIVED;
            }
        }
        if (hasOnlyHeldExpenses) {
            return CONST.REPORT.STATUS_BAR_TYPE.ON_HOLD;
        }
        if (hasDuplicates) {
            return CONST.REPORT.STATUS_BAR_TYPE.DUPLICATES;
        }
        if (shouldShowBrokenConnectionViolation) {
            const brokenConnectionViolations = transactionViolations.length
                ? transactionViolations.filter(isBrokenConnectionViolation)
                : (visibleTransactions?.flatMap((t) => violations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${t.transactionID}`] ?? []).filter(isBrokenConnectionViolation) ?? []);

            // A report must retain a status if any violation needs an actionable or retry-later message.
            if (shouldSuppressBrokenConnectionStatus(brokenConnectionViolations, cardList)) {
                return undefined;
            }
            return CONST.REPORT.STATUS_BAR_TYPE.BROKEN_CONNECTION;
        }
        if (hasAllPendingRTERViolations) {
            return CONST.REPORT.STATUS_BAR_TYPE.PENDING_RTER;
        }
        if (hasOnlyPendingTransactions) {
            return CONST.REPORT.STATUS_BAR_TYPE.PENDING_TRANSACTIONS;
        }
        if (hasScanningReceipt) {
            return CONST.REPORT.STATUS_BAR_TYPE.SCANNING_RECEIPT;
        }
        if (isFailedExportToRetryReport) {
            return CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY;
        }
        return undefined;
    };

    const statusBarType = getStatusBarType();

    return {
        shouldShowStatusBar,
        statusBarType,
    };
}

export default useMoneyReportHeaderStatusBar;
