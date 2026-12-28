import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, Policy, Report, ReportMetadata, Rule, Transaction, TransactionViolation} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST} from 'expensify-common';

import {isBillReport} from './BillUtils';
import {
    arePaymentsEnabled,
    canAdminPayReport,
    canSubmitOwnReportOnPolicy,
    getIntegrationAccountingMethod,
    isSubmittingToSelf,
    getValidConnectedIntegration,
    hasDynamicExternalWorkflow,
    hasIntegrationAutoSync,
    isArchivedOrPendingDeletePolicy,
    isPreferredExporter,
    isSubmitterApproveBlockedOnSubmitWorkspace,
} from './PolicyUtils';
import {hasPendingDEWApprove} from './ReportActionsUtils';
import {
    getMoneyRequestSpendBreakdown,
    getParentReport,
    hasExportError as hasExportErrorUtil,
    hasOnlyNonReimbursableTransactions,
    isCardOnlyReport,
    hasSettledZeroReimbursableSpend,
    isClosedReport,
    isCurrentUserSubmitter,
    isExpenseReport,
    isInvoiceReport,
    isIOUReport,
    isOpenReport,
    isPayBlocked,
    isPayer,
    isProcessingReport,
    isReportApproved,
    isSettled,
    shouldShowAddExpenseAction,
} from './ReportUtils';
import {
    getVisibleTransactionViolations,
    hasOnlyPendingCardTransactions,
    hasSmartScanFailedWithMissingFields,
    hasSubmissionBlockingViolations,
    isScanning,
    hasOnlyUnsettledExpenses,
} from './TransactionUtils';

function canSubmit(
    report: Report,
    currentUserAccountID: number,
    currentUserEmail: string,
    ownerLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    violations?: OnyxCollection<TransactionViolation[]>,
    policy?: Policy,
    transactions?: Transaction[],
) {
    // State transitions are blocked only on archived or pending-delete policies. Reports archived for other reasons
    // (e.g. the submitter was unshared from the policy) can still move through the workflow.
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    const isExpense = isExpenseReport(report);
    const isSubmitter = isCurrentUserSubmitter(report);
    const isOpen = isOpenReport(report);

    // A role that cannot create expenses cannot submit its own report.
    if (isSubmitter && !canSubmitOwnReportOnPolicy(policy, currentUserEmail)) {
        return false;
    }

    const isAnyReceiptBeingScanned = transactions?.some((transaction) => isScanning(transaction));

    if (hasSmartScanFailedWithMissingFields(transactions ?? [], report)) {
        return false;
    }

    if (hasOnlyPendingCardTransactions(transactions ?? [])) {
        return false;
    }

    if (transactions?.some((transaction) => hasSubmissionBlockingViolations(transaction, violations, currentUserEmail, currentUserAccountID, report, ownerLogin, policy))) {
        return false;
    }

    // Mirrors the header's isSubmitAction gate: prevented self-approval hides Submit from everyone EXCEPT the submitter,
    // who still gets the action so SubmitActionButton can mount and render it disabled. Dropping the !isSubmitter
    // qualifier here would hide the preview's Submit entirely while the header shows a disabled one for the same report.
    // Only resolve approval rules when the cheap policy and submitter checks require it.
    if (policy?.preventSelfApproval && !isSubmitter && isSubmittingToSelf(policy, report, ownerLogin, rules)) {
        return false;
    }

    return isExpense && isSubmitter && isOpen && !isAnyReceiptBeingScanned && !!transactions && transactions.length > 0;
}

function canApprove(report: Report, currentUserAccountID: number, reportMetadata: OnyxEntry<ReportMetadata>, policy: Policy | undefined, transactions: Transaction[]) {
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    if (isSubmitterApproveBlockedOnSubmitWorkspace(policy, report.ownerAccountID, currentUserAccountID)) {
        return false;
    }

    const isExpense = isExpenseReport(report);
    const isProcessing = isProcessingReport(report);
    const isApprovalEnabled = policy?.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    const managerID = report.managerID ?? CONST.DEFAULT_NUMBER_ID;
    const isCurrentUserManager = managerID === currentUserAccountID;
    if (!isExpense || !isProcessing || !isApprovalEnabled || !isCurrentUserManager || transactions.length === 0) {
        return false;
    }

    const isAnyReceiptBeingScanned = transactions.some((transaction) => isScanning(transaction));

    if (isAnyReceiptBeingScanned) {
        return false;
    }

    if (hasOnlyUnsettledExpenses(transactions, report)) {
        return false;
    }

    const isDEWPolicy = hasDynamicExternalWorkflow(policy);
    if (hasPendingDEWApprove(reportMetadata, isDEWPolicy)) {
        return false;
    }

    const isPreventSelfApprovalEnabled = policy?.preventSelfApproval;
    const isReportSubmitter = isCurrentUserSubmitter(report);

    if (isPreventSelfApprovalEnabled && isReportSubmitter) {
        return false;
    }

    return true;
}

function canPay(
    report: Report,
    isReportArchived: boolean,
    isPaymentWaitingOnBankAccount: boolean,
    currentUserAccountID: number,
    currentUserLogin: string,
    bankAccountList: OnyxEntry<BankAccountList>,
    transactions: Transaction[],
    policy?: Policy,
    invoiceReceiverPolicy?: Policy,
) {
    // Older bills can still have a report preview in the policy expense chat. Bills are paid from their header only.
    if (isBillReport(report)) {
        return false;
    }

    const isExpense = isExpenseReport(report);

    if (isPayBlocked(report, policy, isReportArchived)) {
        return false;
    }

    const isReportPayer = isPayer(currentUserAccountID, currentUserLogin, report, bankAccountList, policy, false);

    // The admin pay path is for workspace expense reports. Personal policies should only offer Pay to the actual payer.
    const canPayReport = isReportPayer || canAdminPayReport(policy, currentUserLogin);
    const isPaymentsEnabled = arePaymentsEnabled(policy);
    const isProcessing = isProcessingReport(report);
    const isApprovalEnabled = policy ? policy.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL : false;
    const isSubmittedWithoutApprovalsEnabled = !isApprovalEnabled && isProcessing;
    const isApproved = isReportApproved({report}) || isSubmittedWithoutApprovalsEnabled;
    const isClosed = isClosedReport(report);
    const isReportFinished = (isApproved || isClosed) && !isPaymentWaitingOnBankAccount;
    const spendBreakdown = getMoneyRequestSpendBreakdown(report);
    const {reimbursableSpend, nonReimbursableSpend} = spendBreakdown;
    const isReimbursed = isSettled(report);

    const isExported = report.isExportedToIntegration ?? false;
    const hasExportError = hasExportErrorUtil(undefined, report);
    const didExportFail = !isExported && hasExportError;

    if (
        isExpense &&
        canPayReport &&
        isPaymentsEnabled &&
        isReportFinished &&
        (reimbursableSpend !== 0 ||
            ((nonReimbursableSpend !== 0 || hasSettledZeroReimbursableSpend(spendBreakdown, report, transactions)) &&
                !(policy?.preventPayoutNonReimbursableReports && hasOnlyNonReimbursableTransactions(report?.reportID, transactions))))
    ) {
        return !didExportFail;
    }

    if (!isProcessing) {
        return false;
    }

    const isIOU = isIOUReport(report);

    if (isIOU && canPayReport && !isReimbursed && reimbursableSpend > 0) {
        return true;
    }

    const isInvoice = isInvoiceReport(report);

    if (!isInvoice) {
        return false;
    }

    const parentReport = getParentReport(report);
    if (parentReport?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL && reimbursableSpend > 0) {
        return parentReport?.invoiceReceiver?.accountID === currentUserAccountID;
    }

    return invoiceReceiverPolicy?.role === CONST.POLICY.ROLE.ADMIN && reimbursableSpend > 0;
}

function canExport(report: Report, currentUserLogin: string, isPaymentWaitingOnBankAccount: boolean, policy?: Policy, transactions?: Transaction[], isExportInProgress = false) {
    if (isExportInProgress) {
        return false;
    }

    const isExpense = isExpenseReport(report);
    const isExporter = policy ? isPreferredExporter(policy, currentUserLogin) : false;
    const isReimbursed = isSettled(report);
    const isClosed = isClosedReport(report);
    const isApproved = isReportApproved({report});
    const connectedIntegration = getValidConnectedIntegration(policy);
    const syncEnabled = hasIntegrationAutoSync(policy, connectedIntegration);

    if (!connectedIntegration || !isExpense || !isExporter) {
        return false;
    }

    const isExported = report.isExportedToIntegration ?? false;
    if (isExported) {
        return false;
    }

    const hasExportError = hasExportErrorUtil(undefined, report);
    if (syncEnabled && !hasExportError) {
        return false;
    }

    if (isPaymentWaitingOnBankAccount) {
        return false;
    }

    if (getIntegrationAccountingMethod(policy, connectedIntegration) === COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH) {
        return isReimbursed || ((isApproved || isClosed) && isCardOnlyReport(report, transactions));
    }

    return isApproved || isReimbursed || isClosed;
}

function getReportPreviewAction({
    isReportArchived,
    currentUserAccountID,
    currentUserLogin,
    report,
    policy,
    transactions,
    bankAccountList,
    invoiceReceiverPolicy,
    isPaidAnimationRunning,
    isApprovedAnimationRunning,
    isSubmittingAnimationRunning,
    isDEWSubmitPending,
    violationsData,
    reportMetadata,
    isWaitingOnBankAccount,
    isExportInProgress,
    ownerLogin,
    rules,
}: {
    isReportArchived: boolean;
    currentUserAccountID: number;
    currentUserLogin: string;
    report: Report | undefined;
    policy: Policy | undefined;
    transactions: Transaction[];
    bankAccountList: OnyxEntry<BankAccountList>;
    invoiceReceiverPolicy?: Policy;
    isPaidAnimationRunning?: boolean;
    isApprovedAnimationRunning?: boolean;
    isSubmittingAnimationRunning?: boolean;
    isDEWSubmitPending?: boolean;
    violationsData?: OnyxCollection<TransactionViolation[]>;
    reportMetadata: OnyxEntry<ReportMetadata>;
    isExportInProgress?: boolean;
    ownerLogin: string | undefined;
    rules: OnyxCollection<Rule>;

    /** Whether the report was paid and the payment waits for the payee to add a bank account, read from the report's name value pairs */
    isWaitingOnBankAccount: boolean;
}): ValueOf<typeof CONST.REPORT.REPORT_PREVIEW_ACTIONS> {
    if (!report) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW;
    }

    // We want to have action displayed for either paid or approved animations

    if (isPaidAnimationRunning || isApprovedAnimationRunning) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY;
    }

    if (isSubmittingAnimationRunning) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT;
    }
    if (shouldShowAddExpenseAction({report, reportTransactions: transactions ?? [], isChatReportArchived: isReportArchived, rules, policy, currentUserAccountID})) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.ADD_EXPENSE;
    }

    if (isDEWSubmitPending && isOpenReport(report)) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW;
    }

    if (canSubmit(report, currentUserAccountID, currentUserLogin, ownerLogin, rules, violationsData, policy, transactions)) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT;
    }
    if (canApprove(report, currentUserAccountID, reportMetadata, policy, transactions)) {
        const hasVisibleViolations = transactions.some(
            (transaction) =>
                getVisibleTransactionViolations(
                    transaction,
                    violationsData?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] ?? [],
                    currentUserLogin,
                    currentUserAccountID,
                    report,
                    ownerLogin,
                    policy,
                ).length > 0,
        );
        if (hasVisibleViolations) {
            return CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE_WITH_VIOLATIONS;
        }
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE;
    }
    if (canPay(report, isReportArchived, isWaitingOnBankAccount, currentUserAccountID, currentUserLogin, bankAccountList, transactions, policy, invoiceReceiverPolicy)) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY;
    }
    if (canExport(report, currentUserLogin, isWaitingOnBankAccount, policy, transactions, isExportInProgress)) {
        return CONST.REPORT.REPORT_PREVIEW_ACTIONS.EXPORT_TO_ACCOUNTING;
    }

    return CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW;
}

export default getReportPreviewAction;
