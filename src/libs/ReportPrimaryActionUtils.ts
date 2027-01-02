import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, Policy, Report, ReportAction, ReportMetadata, ReportNameValuePairs, Rule, Transaction, TransactionViolation} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST} from 'expensify-common';

import {isBillReport} from './BillUtils';
import {
    arePaymentsEnabled as arePaymentsEnabledUtils,
    canAdminPayReport,
    canSubmitOwnReportOnPolicy,
    getIntegrationAccountingMethod,
    isSubmittingToSelf,
    getValidConnectedIntegration,
    hasDynamicExternalWorkflow,
    hasIntegrationAutoSync,
    isArchivedOrPendingDeletePolicy,
    isGroupPolicy,
    isPaidGroupPolicy,
    canMemberWrite,
    isPolicyAdmin as isPolicyAdminPolicyUtils,
    isPolicyApprover,
    isPreferredExporter,
    isSubmitPolicy,
    isWorkflowApprover,
} from './PolicyUtils';
import {getAllReportActions, getOneTransactionThreadReportID, getOriginalMessage, getReportAction, hasPendingDEWSubmit, isMoneyRequestAction} from './ReportActionsUtils';
import {
    canApproveExpenseReport,
    canHoldUnholdReportAction,
    canPayBill,
    getMoneyRequestSpendBreakdown,
    getParentReport,
    hasExportError as hasExportErrorUtil,
    hasOnlyHeldExpenses,
    hasOnlyNonReimbursableTransactions,
    isCardOnlyReport,
    hasSettledZeroReimbursableSpend,
    isArchivedReport,
    isClosedReport as isClosedReportUtils,
    isCurrentUserSubmitter,
    isExpenseReport as isExpenseReportUtils,
    isExported as isExportedUtil,
    isHoldCreator,
    isInvoiceReport as isInvoiceReportUtils,
    isIOUReport as isIOUReportUtils,
    isOpenReport as isOpenReportUtils,
    isPayBlocked,
    isPayer,
    isProcessingReport as isProcessingReportUtils,
    isQueuedForExport as isQueuedForExportUtil,
    isReportApproved as isReportApprovedUtils,
    isReportManager,
    isReportWaitingOnBankAccount,
    isSettled,
    isExportInProgress,
} from './ReportUtils';
import {
    allHavePendingRTERViolation,
    getTransactionsByID,
    getTransactionViolations,
    hasPendingRTERViolation as hasPendingRTERViolationTransactionUtils,
    isDuplicate,
    isOnHold as isOnHoldTransactionUtils,
    isTransactionSubmittable,
    shouldShowBrokenConnectionViolationForMultipleTransactions,
    shouldShowBrokenConnectionViolation as shouldShowBrokenConnectionViolationTransactionUtils,
} from './TransactionUtils';

type GetReportPrimaryActionParams = {
    currentUserLogin: string;
    currentUserAccountID: number;
    report: Report | undefined;
    chatReport: OnyxEntry<Report>;
    reportTransactions: Transaction[];
    violations: OnyxCollection<TransactionViolation[]>;
    bankAccountList: OnyxEntry<BankAccountList>;
    policy?: Policy;
    reportNameValuePairs?: ReportNameValuePairs;
    reportActions?: ReportAction[];
    reportMetadata?: OnyxEntry<ReportMetadata>;
    isChatReportArchived: boolean;
    invoiceReceiverPolicy?: Policy;
    ownerLogin: string | undefined;
    rules: OnyxCollection<Rule>;
    /** TODO: Should be a required field in the future. Refactor issue: https://github.com/Expensify/App/issues/66407 */
    isOffline?: boolean;

    /**
     * Whether the report was paid and the payment waits for the payee to add a bank account. Defaults to the value in
     * `reportNameValuePairs`. Search passes its own, since its snapshot reports carry the flag on the report instead.
     */
    isWaitingOnBankAccount?: boolean;
};

type IsPrimaryPayActionParams = {
    report: Report;
    reportTransactions: Transaction[];
    currentUserAccountID: number;
    currentUserLogin: string;
    bankAccountList: OnyxEntry<BankAccountList>;
    policy?: Policy;
    reportNameValuePairs?: ReportNameValuePairs;
    isChatReportArchived?: boolean;
    invoiceReceiverPolicy?: Policy;
    reportActions?: ReportAction[];
    isSecondaryAction?: boolean;
    canNonPayerAdminPay?: boolean;

    /**
     * Whether the report was paid and the payment waits for the payee to add a bank account. Passed on its own because
     * some callers give `reportNameValuePairs` of the chat report instead of this report.
     */
    isWaitingOnBankAccount: boolean;
};

type IsExportActionOptions = {
    /** Whether an admin who is not the exporter can export. Defaults to true. */
    shouldAllowAdmin?: boolean;

    /** Needed to skip archived reports, which the backend never returns as exportable */
    reportNameValuePairs?: ReportNameValuePairs;

    /** Needed for the cash-basis carve-out on card-only reports. Search snapshot rows aren't reliably in Onyx. */
    reportTransactions?: Transaction[];

    /** Whether the report was paid and the payment waits for the payee to add a bank account, which leaves nothing to export yet. Defaults to false. */
    isWaitingOnBankAccount?: boolean;
};

function isSubmitAction(
    report: Report,
    reportTransactions: Transaction[],
    reportMetadata: OnyxEntry<ReportMetadata>,
    ownerLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    policy?: Policy,
    violations?: OnyxCollection<TransactionViolation[]>,
    currentUserEmail?: string,
    currentUserAccountID?: number,
) {
    // State transitions are blocked only on archived or pending-delete policies. Reports archived for other reasons
    // (e.g. the submitter was unshared from the policy) can still move through the workflow.
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    const isExpenseReport = isExpenseReportUtils(report);
    const isReportSubmitter = isCurrentUserSubmitter(report, currentUserAccountID);
    const isOpenReport = isOpenReportUtils(report);

    if (hasPendingDEWSubmit(reportMetadata, hasDynamicExternalWorkflow(policy))) {
        return false;
    }

    if (!isGroupPolicy(policy)) {
        return false;
    }

    const reportTransactionsList = reportTransactions ?? [];
    if (
        reportTransactionsList.length > 0 &&
        !reportTransactionsList.some((transaction) => isTransactionSubmittable(transaction, report, violations, currentUserEmail, currentUserAccountID, ownerLogin, policy))
    ) {
        return false;
    }

    if (policy?.preventSelfApproval && !isReportSubmitter && isSubmittingToSelf(policy, report, ownerLogin, rules)) {
        return false;
    }

    // A role that cannot create expenses cannot submit its own report.
    if (isReportSubmitter && !canSubmitOwnReportOnPolicy(policy, currentUserEmail)) {
        return false;
    }

    const isCurrentUserWorkflowApprover = !isReportSubmitter && isWorkflowApprover(policy, ownerLogin, rules, report.total ?? 0, currentUserEmail);
    const canBeSubmitter = isReportSubmitter || isCurrentUserWorkflowApprover;
    return isExpenseReport && canBeSubmitter && isOpenReport && reportTransactions.length !== 0;
}

function isApproveAction(report: Report, reportTransactions: Transaction[], currentUserAccountID: number, reportMetadata: OnyxEntry<ReportMetadata>, policy?: Policy) {
    return canApproveExpenseReport(report, reportTransactions, currentUserAccountID, reportMetadata, policy);
}

function isPrimaryPayAction({
    report,
    reportTransactions,
    currentUserAccountID,
    currentUserLogin,
    bankAccountList,
    policy,
    reportNameValuePairs,
    isChatReportArchived,
    invoiceReceiverPolicy,
    reportActions,
    isSecondaryAction,
    canNonPayerAdminPay,
    isWaitingOnBankAccount,
}: IsPrimaryPayActionParams) {
    if (isBillReport(report)) {
        return canPayBill(report, policy, currentUserLogin, isWaitingOnBankAccount);
    }

    const isExpenseReport = isExpenseReportUtils(report);

    if (isPayBlocked(report, policy, isArchivedReport(reportNameValuePairs) || !!isChatReportArchived)) {
        return false;
    }
    if (isExpenseReport && !isPaidGroupPolicy(policy)) {
        return false;
    }
    const isReportPayer = isPayer(currentUserAccountID, currentUserLogin, report, bankAccountList, policy, false);
    const canPayReport = isReportPayer || (!!canNonPayerAdminPay && canAdminPayReport(policy, currentUserLogin));
    const arePaymentsEnabled = arePaymentsEnabledUtils(policy);
    const isReportApproved = isReportApprovedUtils({report});
    const isReportClosed = isClosedReportUtils(report);
    const isProcessingReport = isProcessingReportUtils(report);
    const isExported = isExportedUtil(reportActions, report);
    const hasExportError = hasExportErrorUtil(reportActions, report);
    const didExportFail = !isExported && hasExportError;

    const isApprovalEnabled = policy ? policy.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL : false;
    const isSubmittedWithoutApprovalsEnabled = !isApprovalEnabled && isProcessingReport;

    const isReportFinished = (isReportApproved && !isWaitingOnBankAccount) || isSubmittedWithoutApprovalsEnabled || isReportClosed;
    const spendBreakdown = getMoneyRequestSpendBreakdown(report);
    const {reimbursableSpend, nonReimbursableSpend} = spendBreakdown;

    if (
        canPayReport &&
        isExpenseReport &&
        arePaymentsEnabled &&
        isReportFinished &&
        (reimbursableSpend !== 0 ||
            ((nonReimbursableSpend !== 0 || hasSettledZeroReimbursableSpend(spendBreakdown, report, reportTransactions)) &&
                !(policy?.preventPayoutNonReimbursableReports && hasOnlyNonReimbursableTransactions(report?.reportID, reportTransactions))))
    ) {
        return isSecondaryAction ?? !didExportFail;
    }

    if (!isProcessingReport) {
        return false;
    }

    const isIOUReport = isIOUReportUtils(report);

    if (isIOUReport && canPayReport && reimbursableSpend > 0) {
        return true;
    }

    const isInvoiceReport = isInvoiceReportUtils(report);

    if (!isInvoiceReport) {
        return false;
    }

    const parentReport = getParentReport(report);
    if (parentReport?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL && reimbursableSpend > 0) {
        return parentReport?.invoiceReceiver?.accountID === currentUserAccountID;
    }

    return invoiceReceiverPolicy?.role === CONST.POLICY.ROLE.ADMIN && reimbursableSpend > 0;
}

function isExportAction(report: Report, currentUserLogin: string, policy?: Policy, reportActions?: ReportAction[], options?: IsExportActionOptions) {
    if (!policy) {
        return false;
    }

    // Auth rejects QueueReportExport with 406 Invalid State when a bill report is below APPROVED state, such as after canceling a payment with optional approval.
    if (isBillReport(report) && (report.stateNum ?? CONST.REPORT.STATE_NUM.OPEN) < CONST.REPORT.STATE_NUM.APPROVED) {
        return false;
    }

    if (isExportInProgress(reportActions)) {
        return false;
    }

    const connectedIntegration = getValidConnectedIntegration(policy);
    const isInvoiceReport = isInvoiceReportUtils(report);

    if (!connectedIntegration || isInvoiceReport) {
        return false;
    }

    const canWriteAccounting = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.ACCOUNTING);

    const isReportExporter = isPreferredExporter(policy, currentUserLogin);

    // The to-dos pass shouldAllowAdmin false because the backend's export to-do is for the exporter alone, while the
    // report page offers the action to any accounting admin.
    const shouldAllowAdmin = options?.shouldAllowAdmin ?? true;
    if (!isReportExporter && !(shouldAllowAdmin && canWriteAccounting)) {
        return false;
    }

    const syncEnabled = hasIntegrationAutoSync(policy, connectedIntegration);
    const isExported = isExportedUtil(reportActions, report);
    if (isExported) {
        return false;
    }

    const hasExportError = hasExportErrorUtil(reportActions, report);
    if (syncEnabled && !hasExportError) {
        return false;
    }

    // An export already in flight needs no second one, unless the last one failed
    if (isQueuedForExportUtil(reportActions) && !hasExportError) {
        return false;
    }

    if (options?.isWaitingOnBankAccount || isArchivedReport(options?.reportNameValuePairs)) {
        return false;
    }

    const isReportReimbursed = isSettled(report);
    const isReportApproved = isReportApprovedUtils({report});
    const isReportClosed = isClosedReportUtils(report);

    // Cash basis holds back only reimbursable spend, so a card-only approved or closed report can still export
    if (getIntegrationAccountingMethod(policy, connectedIntegration) === COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH) {
        return isReportReimbursed || ((isReportApproved || isReportClosed) && isCardOnlyReport(report, options?.reportTransactions));
    }

    if (isReportApproved || isReportReimbursed || isReportClosed) {
        return true;
    }

    return false;
}

/** TODO: isOffline should be a required field in the future. Refactor issue: https://github.com/Expensify/App/issues/66407 */
function isRemoveHoldAction(report: Report, chatReport: OnyxEntry<Report>, reportTransactions: Transaction[], isOffline?: boolean) {
    const isClosedReport = isClosedReportUtils(report);
    if (isClosedReport) {
        return false;
    }

    const isReportOnHold = reportTransactions.some(isOnHoldTransactionUtils);

    if (!isReportOnHold) {
        return false;
    }

    const reportActions = getAllReportActions(report.reportID);
    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, reportActions, isOffline);

    if (!transactionThreadReportID) {
        return false;
    }

    // Transaction is attached to expense report but hold action is attached to transaction thread report
    const isHolder = reportTransactions.some((transaction) => isHoldCreator(transaction, transactionThreadReportID));

    return isHolder;
}

function isReviewDuplicatesAction(
    report: Report,
    ownerLogin: string | undefined,
    reportTransactions: Transaction[],
    currentUserEmail: string,
    currentUserAccountID: number,
    policy: Policy | undefined,
    violations: OnyxCollection<TransactionViolation[]>,
) {
    // Resolving duplicates deletes expenses, and a bill must keep the expenses of the vendor's invoice.
    if (isBillReport(report)) {
        return false;
    }

    const hasDuplicates = reportTransactions.some((transaction) =>
        isDuplicate(transaction, currentUserEmail, currentUserAccountID, report, ownerLogin, policy, violations?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS + transaction.transactionID]),
    );

    if (!hasDuplicates) {
        return false;
    }

    const isReportApprover = isReportManager(report);
    const isReportSubmitter = isCurrentUserSubmitter(report);
    const isProcessingReport = isProcessingReportUtils(report);
    const isReportOpen = isOpenReportUtils(report);

    const isAdmin = isPolicyAdminPolicyUtils(policy);

    const canResolveDuplicates = isReportSubmitter || isReportApprover || isAdmin;
    const isReportActive = isReportOpen || isProcessingReport;

    if (canResolveDuplicates && isReportActive) {
        return true;
    }

    return false;
}

function isMarkAsCashAction(
    currentUserEmail: string,
    currentUserAccountID: number,
    report: Report,
    reportOwnerLogin: string | undefined,
    reportTransactions: Transaction[],
    violations: OnyxCollection<TransactionViolation[]>,
    policy?: Policy,
) {
    const isOneExpenseReport = isExpenseReportUtils(report) && reportTransactions.length === 1;

    if (!isOneExpenseReport) {
        return false;
    }

    const hasAllPendingRTERViolations = allHavePendingRTERViolation(reportTransactions, violations, currentUserEmail, currentUserAccountID, report, reportOwnerLogin, policy);

    if (hasAllPendingRTERViolations) {
        return true;
    }

    const isReportSubmitter = isCurrentUserSubmitter(report);
    const isReportApprover = isPolicyApprover(policy, currentUserEmail);
    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;

    const shouldShowBrokenConnectionViolation = shouldShowBrokenConnectionViolationForMultipleTransactions(
        reportTransactions,
        report,
        reportOwnerLogin,
        policy,
        violations,
        currentUserEmail,
        currentUserAccountID,
    );
    const userControlsReport = isReportSubmitter || isReportApprover || isAdmin;
    return userControlsReport && shouldShowBrokenConnectionViolation && !isReportApprovedUtils({report}) && !isSettled(report);
}

function isMarkAsResolvedAction(report?: Report, violations?: TransactionViolation[], policy?: Policy) {
    if (!report || !violations) {
        return false;
    }

    const isReportSubmitter = isCurrentUserSubmitter(report);
    const isAdmin = isPolicyAdminPolicyUtils(policy);
    if (!isReportSubmitter && !isAdmin) {
        return false;
    }

    return violations?.some((violation) => violation.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE);
}

function isPrimaryMarkAsResolvedAction(
    currentUserEmail: string,
    currentUserAccountID: number,
    report: Report,
    reportOwnerLogin: string | undefined,
    reportTransactions: Transaction[],
    violations: OnyxCollection<TransactionViolation[]>,
    policy: OnyxEntry<Policy>,
) {
    if (reportTransactions?.length !== 1) {
        return false;
    }

    const transactionViolations = getTransactionViolations(reportTransactions.at(0), violations, currentUserEmail, currentUserAccountID, report, reportOwnerLogin, policy);
    return isExpenseReportUtils(report) && isMarkAsResolvedAction(report, transactionViolations, policy);
}

function getAllExpensesToHoldIfApplicable(
    report: Report | undefined,
    reportActions: ReportAction[] | undefined,
    reportTransactions: Transaction[],
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
) {
    if (!report || !reportActions || !hasOnlyHeldExpenses(reportTransactions)) {
        return [];
    }

    const reportTransactionsByID = getTransactionsByID(reportTransactions);

    return reportActions?.filter((action) => {
        if (!isMoneyRequestAction(action) || action.childType !== CONST.REPORT.TYPE.CHAT) {
            return false;
        }

        const transactionID = getOriginalMessage(action)?.IOUTransactionID;
        const transaction = transactionID ? reportTransactionsByID.get(transactionID) : undefined;
        const holdReportAction = getReportAction(action?.childReportID, `${transaction?.comment?.hold ?? ''}`);
        // Only canUnholdRequest is read here, and whether an expense can be unheld never depends on the report manager's login, so none is passed.
        return canHoldUnholdReportAction(report, action, holdReportAction, transaction, policy, currentUserAccountID, rules, reportOwnerLogin, undefined, reportActions).canUnholdRequest;
    });
}

function getReportPrimaryAction(params: GetReportPrimaryActionParams): ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | '' {
    const {
        currentUserLogin,
        currentUserAccountID,
        report,
        reportTransactions,
        violations,
        bankAccountList,
        policy,
        reportNameValuePairs,
        reportActions,
        reportMetadata,
        isChatReportArchived,
        chatReport,
        invoiceReceiverPolicy,
        ownerLogin,
        rules,
        isOffline,
    } = params;
    const isWaitingOnBankAccount = params.isWaitingOnBankAccount ?? isReportWaitingOnBankAccount(reportNameValuePairs);

    // The expense report of personal policy shouldn't have any action
    if (isExpenseReportUtils(report) && !isGroupPolicy(policy)) {
        return '';
    }

    if (!report) {
        return '';
    }

    // Bills are paid from BillPaymentButton or the selection Pay menu via useBillPaymentOptions, and the More menu has no
    // Pay on bills, so Pay comes first on a bill the user can pay. Auth pays a bill in full, held expenses included, so a
    // hold does not stop the payment. Remove hold, Mark as cash, and Mark as resolved stay available on the expense itself.
    if (isBillReport(report) && canPayBill(report, policy, currentUserLogin, isWaitingOnBankAccount)) {
        return CONST.REPORT.PRIMARY_ACTIONS.PAY;
    }

    const allExpensesHeld = hasOnlyHeldExpenses(reportTransactions);
    // The two Pay checks below are split by allExpensesHeld, so checking it first evaluates isPrimaryPayAction at most once
    const isPayActionWithAllExpensesHeld =
        allExpensesHeld &&
        isPrimaryPayAction({
            report,
            reportTransactions,
            currentUserAccountID,
            currentUserLogin,
            bankAccountList,
            policy,
            reportNameValuePairs,
            isChatReportArchived,
            invoiceReceiverPolicy,
            reportActions,
            canNonPayerAdminPay: true,
            isWaitingOnBankAccount,
        });
    const expensesToHold = getAllExpensesToHoldIfApplicable(report, reportActions, reportTransactions, policy, currentUserAccountID, rules, ownerLogin);

    if (isMarkAsCashAction(currentUserLogin, currentUserAccountID, report, ownerLogin, reportTransactions, violations, policy)) {
        return CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_CASH;
    }

    if (isReviewDuplicatesAction(report, ownerLogin, reportTransactions, currentUserLogin, currentUserAccountID, policy, violations)) {
        return CONST.REPORT.PRIMARY_ACTIONS.REVIEW_DUPLICATES;
    }

    // allExpensesHeld is already known, so checking it first skips the approve and submit checks, which loop over the expenses, for reports where every expense is held
    if (!allExpensesHeld && isApproveAction(report, reportTransactions, currentUserAccountID, reportMetadata, policy)) {
        return CONST.REPORT.PRIMARY_ACTIONS.APPROVE;
    }

    if (isRemoveHoldAction(report, chatReport, reportTransactions, isOffline) || (isPayActionWithAllExpensesHeld && expensesToHold.length)) {
        return CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD;
    }

    if (isPrimaryMarkAsResolvedAction(currentUserLogin, currentUserAccountID, report, ownerLogin, reportTransactions, violations, policy)) {
        return CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_RESOLVED;
    }

    if (
        !allExpensesHeld &&
        isCurrentUserSubmitter(report, currentUserAccountID) &&
        isSubmitAction(report, reportTransactions, reportMetadata, ownerLogin, rules, policy, violations, currentUserLogin, currentUserAccountID)
    ) {
        return CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;
    }

    if (
        !allExpensesHeld &&
        isPrimaryPayAction({
            report,
            reportTransactions,
            currentUserAccountID,
            currentUserLogin,
            bankAccountList,
            policy,
            reportNameValuePairs,
            isChatReportArchived,
            invoiceReceiverPolicy,
            reportActions,
            canNonPayerAdminPay: true,
            isWaitingOnBankAccount,
        })
    ) {
        return CONST.REPORT.PRIMARY_ACTIONS.PAY;
    }

    if (isExportAction(report, currentUserLogin, policy, reportActions, {reportNameValuePairs, reportTransactions, isWaitingOnBankAccount})) {
        return CONST.REPORT.PRIMARY_ACTIONS.EXPORT_TO_ACCOUNTING;
    }

    if (expensesToHold.length) {
        return CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD;
    }

    return '';
}

/**
 * Whether the "Submit via PDF" option should be offered alongside the Submit primary action.
 *
 * Offered for any draft report the current user submits on a Submit workspace. The "Submit via PDF" flow itself
 * submits the report to the submitter (managerID = submitter), which is what makes the backend generate the PDF, so
 * this does not require the report to already be configured to submit to self. The caller is responsible for
 * additionally gating this on Submit already being the primary action.
 */
function isSubmitViaPDFAction(report: Report, currentUserAccountID: number, policy?: Policy): boolean {
    return isSubmitPolicy(policy) && isCurrentUserSubmitter(report, currentUserAccountID);
}

function isMarkAsCashActionForTransaction(currentUserLogin: string, currentUserAccountID: number, parentReport: Report, violations: TransactionViolation[], policy?: Policy): boolean {
    const hasPendingRTERViolation = hasPendingRTERViolationTransactionUtils(violations);

    if (hasPendingRTERViolation) {
        return true;
    }

    const shouldShowBrokenConnectionViolation = shouldShowBrokenConnectionViolationTransactionUtils(parentReport, policy, violations, currentUserAccountID);

    if (!shouldShowBrokenConnectionViolation) {
        return false;
    }

    if (isReportApprovedUtils({report: parentReport}) || isSettled(parentReport)) {
        return false;
    }

    const isReportSubmitter = isCurrentUserSubmitter(parentReport, currentUserAccountID);
    const isReportApprover = isPolicyApprover(policy, currentUserLogin);
    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;

    return isReportSubmitter || isReportApprover || isAdmin;
}

function getTransactionThreadPrimaryAction(
    currentUserLogin: string,
    currentUserAccountID: number,
    transactionThreadReport: Report,
    parentReport: Report,
    parentOwnerLogin: string | undefined,
    reportTransaction: Transaction,
    violations: TransactionViolation[],
    policy: OnyxEntry<Policy>,
    isFromReviewDuplicates: boolean,
): ValueOf<typeof CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS> | '' {
    if (isMarkAsResolvedAction(parentReport, violations, policy)) {
        return CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.MARK_AS_RESOLVED;
    }

    if (isHoldCreator(reportTransaction, transactionThreadReport.reportID)) {
        return CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REMOVE_HOLD;
    }

    const transactionViolations: OnyxCollection<TransactionViolation[]> = {
        [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${reportTransaction.transactionID}`]: violations,
    };

    if (isReviewDuplicatesAction(parentReport, parentOwnerLogin, [reportTransaction], currentUserLogin, currentUserAccountID, policy, transactionViolations)) {
        return isFromReviewDuplicates ? CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.KEEP_THIS_ONE : CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REVIEW_DUPLICATES;
    }

    if (isMarkAsCashActionForTransaction(currentUserLogin, currentUserAccountID, parentReport, violations, policy)) {
        return CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.MARK_AS_CASH;
    }

    return '';
}

export {
    getReportPrimaryAction,
    getTransactionThreadPrimaryAction,
    isPrimaryPayAction,
    isExportAction,
    isApproveAction,
    isSubmitAction,
    isMarkAsResolvedAction,
    isPrimaryMarkAsResolvedAction,
    getAllExpensesToHoldIfApplicable,
    isReviewDuplicatesAction,
    isMarkAsCashActionForTransaction,
    isSubmitViaPDFAction,
};
