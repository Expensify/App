import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    BankAccountList,
    CardList,
    PersonalDetailsList,
    Policy,
    Report,
    ReportAction,
    ReportActions,
    ReportMetadata,
    ReportNameValuePairs,
    Rule,
    Transaction,
    TransactionViolation,
} from '@src/types/onyx';
import type {OutstandingReportsByPolicyID} from '@src/types/onyx/Report';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {CanDeleteMoneyRequestReportParams} from './ReportUtils';

import {isBillReport} from './BillUtils';
import {areTransactionsEligibleForMerge} from './MergeTransactionUtils';
import {canUseSingleExpenseTableView} from './MoneyRequestReportUtils';
import {getLoginByAccountID} from './PersonalDetailsUtils';
import {
    arePaymentsEnabled as arePaymentsEnabledUtils,
    canAdminPayReport,
    canSubmitOwnReportOnPolicy,
    canMemberWrite,
    getConnectedIntegration,
    getCorrectedAutoReportingFrequency,
    getPolicyList,
    getReimbursementChoice,
    isSubmittingToSelf,
    getValidConnectedIntegration,
    hasDynamicExternalWorkflow,
    isArchivedOrPendingDeletePolicy,
    isGroupPolicy,
    isInstantSubmitEnabled,
    isPolicyAdmin,
    isPolicyApprover,
    isPolicyMember,
    isPreferredExporter,
    isSubmitAndClose,
    isSubmitPolicy,
    isSubmitterApproveBlockedOnSubmitWorkspace,
    isWorkflowApprover,
} from './PolicyUtils';
import {
    getAllReportActions,
    getIOUActionForTransactionID,
    getOneTransactionThreadReportID,
    getOriginalMessage,
    getReportAction,
    hasPendingDEWApprove,
    hasPendingDEWSubmit,
    isPayAction,
} from './ReportActionsUtils';
import {getReportPrimaryAction, isPrimaryPayAction} from './ReportPrimaryActionUtils';
import {doesReportContainRequestsFromMultipleUsers, getReportTransactions} from './ReportTransactions';
import {
    canAddTransaction,
    canDeleteMoneyRequestReport,
    canEditFieldOfMoneyRequest,
    canEditReportPolicy,
    canHoldUnholdReportAction,
    canRejectReportAction,
    canReassignAsApprover,
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    getTransactionDetails,
    hasExportError as hasExportErrorUtils,
    hasHeldExpensesFromTransactions,
    hasOnlyHeldExpenses,
    hasOnlyNonReimbursableTransactions,
    hasReportBeenReopened as hasReportBeenReopenedUtils,
    hasReportBeenRetracted as hasReportBeenRetractedUtils,
    isActionCreator,
    isAllowedToApproveExpenseReport,
    isArchivedReport,
    isAwaitingFirstLevelApproval,
    isBillPayer,
    isClosedReport as isClosedReportUtils,
    isCurrentUserSubmitter,
    isExpenseOrBillReport as isExpenseOrBillReportUtils,
    isExpenseReport as isExpenseReportUtils,
    isExportInProgress,
    isExported as isExportedUtils,
    isGroupPolicyExpenseOrBillReport,
    isHoldCreator,
    isInvoiceReport as isInvoiceReportUtils,
    isIOUReport as isIOUReportUtils,
    isMoneyRequestReportEligibleForMerge,
    isOpenExpenseReport,
    isOpenReport as isOpenReportUtils,
    isPayer as isPayerUtils,
    isProcessingReport as isProcessingReportUtils,
    isReportActionSaved,
    isReportApproved as isReportApprovedUtils,
    isReportManager as isReportManagerUtils,
    isReportManuallyReimbursed,
    isReportOwner as isReportOwnerUtils,
    isSelfDM as isSelfDMReportUtils,
    isSettled,
    isTrackExpenseReportNew,
    isWorkspaceEligibleForReportChange,
} from './ReportUtils';
import {
    allHavePendingRTERViolation,
    getOriginalTransactionWithSplitInfo,
    hasOnlyPendingCardTransactions,
    hasOnlyUnsettledExpenses,
    hasReceipt as hasReceiptTransactionUtils,
    hasSmartScanFailedWithMissingFields,
    hasSubmissionBlockingViolations,
    isDuplicate,
    isManagedCardTransaction as isManagedCardTransactionTransactionUtils,
    isOnHold as isOnHoldTransactionUtils,
    isPending,
    isPerDiemRequest as isPerDiemRequestTransactionUtils,
    isTimeRequest as isTimeRequestTransactionUtils,
    isReceiptBeingScanned,
    isScanning as isScanningTransactionUtils,
    shouldRedirectDeleteToSplitExpenseEdit,
    shouldShowBrokenConnectionViolationForMultipleTransactions,
} from './TransactionUtils';

function isAddExpenseAction(report: Report, reportTransactions: Transaction[], rules: OnyxCollection<Rule>, isReportArchived = false) {
    const isReportSubmitter = isCurrentUserSubmitter(report);

    if (!isReportSubmitter) {
        return false;
    }

    return canAddTransaction(report, rules, isReportArchived);
}

type IsSplitActionParams = {
    report: OnyxEntry<Report>;
    reportTransactions: Array<OnyxEntry<Transaction>>;
    originalTransaction: OnyxEntry<Transaction>;
    currentUserLogin: string;
    currentUserAccountID: number;
    rules: OnyxCollection<Rule>;
    reportOwnerLogin: string | undefined;
    reportManagerLogin: string | undefined;
    policy?: OnyxEntry<Policy>;
    parentReport?: OnyxEntry<Report>;
    /**
     * Actions of `report`, read to tell whether it was forwarded since its last submit. Optional while Search rows (mapTransactionItemToSelectedEntry)
     * and useFrozenSplitTransactionIDs, which check splits on several reports at once, leave it out and fall back to the module cache,
     * see https://github.com/Expensify/App/issues/66419.
     */
    reportActions?: OnyxEntry<ReportActions> | ReportAction[];
};

function isSplitAction({
    report,
    reportTransactions,
    originalTransaction,
    currentUserLogin,
    currentUserAccountID,
    rules,
    reportOwnerLogin,
    reportManagerLogin,
    policy,
    parentReport,
    reportActions,
}: IsSplitActionParams): boolean {
    if (Number(reportTransactions?.length) !== 1 || !report) {
        return false;
    }

    const reportTransaction = reportTransactions.at(0);
    const {amount} = getTransactionDetails(reportTransaction) ?? {};

    if (isPending(reportTransaction) || !!reportTransaction?.errors) {
        return false;
    }

    const isScanning = hasReceiptTransactionUtils(reportTransaction) && isReceiptBeingScanned(reportTransaction);

    if (isScanning && !amount) {
        return false;
    }

    const {isBillSplit, isExpenseSplit} = getOriginalTransactionWithSplitInfo(reportTransaction, originalTransaction);

    if (!amount && !isExpenseSplit) {
        return false;
    }

    if (isBillSplit) {
        return false;
    }

    if (isSelfDMReportUtils(report) || isSelfDMReportUtils(parentReport)) {
        return true;
    }

    if (!isExpenseReportUtils(report)) {
        return false;
    }

    if (report.statusNum && report.statusNum >= CONST.REPORT.STATUS_NUM.CLOSED) {
        return false;
    }

    // Check the workspace settings first, so the report's expenses are only read on Submit & Close workspaces with instant submit.
    // The rule looks at every expense on the report, not only the one being split.
    if (isSubmitAndClose(policy) && isInstantSubmitEnabled(policy) && hasOnlyNonReimbursableTransactions(getReportTransactions(report.reportID))) {
        return false;
    }

    const arePaymentsDisabled = getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
    if (isProcessingReportUtils(report) && isInstantSubmitEnabled(policy) && isSubmitAndClose(policy) && arePaymentsDisabled) {
        return false;
    }

    const isSubmitter = isCurrentUserSubmitter(report);
    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;
    const isManager = (report.managerID ?? CONST.DEFAULT_NUMBER_ID) === currentUserAccountID;
    const isOpenReport = isOpenReportUtils(report);
    const userIsPolicyMember = isPolicyMember(policy, currentUserLogin);

    if (!(userIsPolicyMember && isGroupPolicy(policy))) {
        return false;
    }

    if (isOpenReport) {
        return isSubmitter || isAdmin;
    }

    // Hide split option for the submitter if the report is forwarded. Admins and managers can always split, so they skip
    // isAwaitingFirstLevelApproval, which scans the approval rules and runs for each selected Search result.
    return isAdmin || isManager || (isSubmitter && isAwaitingFirstLevelApproval(report, rules, reportOwnerLogin, reportManagerLogin, reportActions));
}

function isSubmitAction({
    report,
    reportTransactions,
    policy,
    reportActions,
    reportMetadata,
    primaryAction,
    violations,
    currentUserLogin,
    currentUserAccountID,
    ownerLogin,
    rules,
}: {
    report: Report;
    reportTransactions: Transaction[];
    policy?: Policy;
    reportActions?: ReportAction[];
    reportMetadata?: OnyxEntry<ReportMetadata>;
    primaryAction?: ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | '';
    violations?: OnyxCollection<TransactionViolation[]>;
    currentUserLogin?: string;
    currentUserAccountID: number;
    ownerLogin: string | undefined;
    rules: OnyxCollection<Rule>;
}): boolean {
    // State transitions are blocked only on archived or pending-delete policies. Reports archived for other reasons
    // (e.g. the submitter was unshared from the policy) can still move through the workflow.
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    if (hasPendingDEWSubmit(reportMetadata, hasDynamicExternalWorkflow(policy))) {
        return false;
    }

    // Only an open expense report on a group workspace can be submitted. Most reports in the header are already
    // submitted, approved or paid, so return before the checks that run for each expense and the approval rules scan.
    if (!isExpenseReportUtils(report) || !isOpenReportUtils(report) || !isGroupPolicy(policy)) {
        return false;
    }

    const isAnyReceiptBeingScanned = reportTransactions?.some((transaction) => isReceiptBeingScanned(transaction));

    if (isAnyReceiptBeingScanned) {
        return false;
    }

    if (hasSmartScanFailedWithMissingFields(reportTransactions ?? [], report)) {
        return false;
    }

    if (hasOnlyPendingCardTransactions(reportTransactions ?? [])) {
        return false;
    }

    if (violations && currentUserLogin && currentUserAccountID !== undefined) {
        if (reportTransactions.some((transaction) => hasSubmissionBlockingViolations(transaction, violations, currentUserLogin, currentUserAccountID, report, ownerLogin, policy))) {
            return false;
        }
    }

    if (primaryAction === CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_RESOLVED) {
        return false;
    }

    if (report?.total === 0 && reportTransactions.length === 0) {
        return false;
    }

    const isReportSubmitter = isCurrentUserSubmitter(report);
    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;

    // Check the admin role first, so admins skip the approval rules scan in isWorkflowApprover
    const canSubmitForOwner = isAdmin || (!isReportSubmitter && isWorkflowApprover(policy, ownerLogin, rules, report.total ?? 0, currentUserLogin));

    if (!isReportSubmitter && !canSubmitForOwner) {
        return false;
    }

    // A role that cannot create expenses cannot submit its own report.
    if (isReportSubmitter && !canSubmitOwnReportOnPolicy(policy, currentUserLogin)) {
        return false;
    }

    // isSubmittingToSelf scans the approval rules, and its result only matters when the workspace prevents self-approval
    if (policy?.preventSelfApproval && isSubmittingToSelf(policy, report, ownerLogin, rules)) {
        return false;
    }

    const hasReportBeenRetracted = hasReportBeenReopenedUtils(report, reportActions) || hasReportBeenRetractedUtils(report, reportActions);
    const isPrimarySubmitAction = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;

    if (hasReportBeenRetracted && isReportSubmitter && isPrimarySubmitAction) {
        return false;
    }

    if (hasReportBeenRetracted && isReportSubmitter && !isPrimarySubmitAction) {
        return true;
    }

    if (canSubmitForOwner) {
        return true;
    }

    const autoReportingFrequency = getCorrectedAutoReportingFrequency(policy);

    const isScheduledSubmitEnabled = policy?.harvesting?.enabled && autoReportingFrequency !== CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL;

    return !!isScheduledSubmitEnabled || !isPrimarySubmitAction;
}

function isApproveAction(
    currentUserLogin: string,
    currentUserAccountID: number,
    report: Report,
    ownerLogin: string | undefined,
    reportTransactions: Transaction[],
    violations: OnyxCollection<TransactionViolation[]>,
    reportMetadata: OnyxEntry<ReportMetadata>,
    policy?: Policy,
): boolean {
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    // Bills never show Mark as cash or Review duplicates as primary actions, so Approve never moves into the More menu.
    if (isBillReport(report)) {
        return false;
    }

    // Submit policies keep Approve available for other users so approving routes through the upgrade flow.
    if (isSubmitAndClose(policy) && !isSubmitPolicy(policy)) {
        return false;
    }

    if (isSubmitterApproveBlockedOnSubmitWorkspace(policy, report.ownerAccountID, currentUserAccountID)) {
        return false;
    }

    const isAnyReceiptBeingScanned = reportTransactions?.some((transaction) => isReceiptBeingScanned(transaction));

    if (isAnyReceiptBeingScanned) {
        return false;
    }

    const isDEWPolicy = hasDynamicExternalWorkflow(policy);
    if (hasPendingDEWApprove(reportMetadata, isDEWPolicy)) {
        return false;
    }

    const managerID = report?.managerID ?? CONST.DEFAULT_NUMBER_ID;
    const isCurrentUserManager = managerID === currentUserAccountID;
    if (!isCurrentUserManager) {
        return false;
    }
    const isProcessingReport = isProcessingReportUtils(report);
    if (!isProcessingReport) {
        return false;
    }

    const isPreventSelfApprovalEnabled = policy?.preventSelfApproval;
    const isReportSubmitter = isCurrentUserSubmitter(report);

    if (isPreventSelfApprovalEnabled && isReportSubmitter) {
        return false;
    }

    if (hasOnlyUnsettledExpenses(reportTransactions, report)) {
        return false;
    }

    const isExpenseReport = isExpenseReportUtils(report);
    const reportHasDuplicatedTransactions = reportTransactions.some((transaction) =>
        isDuplicate(transaction, currentUserLogin, currentUserAccountID, report, ownerLogin, policy, violations?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS + transaction.transactionID]),
    );

    if (isExpenseReport && isProcessingReport && reportHasDuplicatedTransactions) {
        return true;
    }

    const hasAllPendingRTERViolations = allHavePendingRTERViolation(reportTransactions, violations, currentUserLogin, currentUserAccountID, report, ownerLogin, policy);

    if (hasAllPendingRTERViolations) {
        return true;
    }

    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;

    const shouldShowBrokenConnectionViolation = shouldShowBrokenConnectionViolationForMultipleTransactions(
        reportTransactions,
        report,
        ownerLogin,
        policy,
        violations,
        currentUserLogin,
        currentUserAccountID,
    );
    const isReportApprover = isPolicyApprover(policy, currentUserLogin);
    const userControlsReport = isReportApprover || isAdmin;
    return userControlsReport && shouldShowBrokenConnectionViolation;
}

function isUnapproveAction(currentUserLogin: string, currentUserAccountID: number, report: Report, policy?: Policy): boolean {
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    const isReportApprover = isPolicyApprover(policy, currentUserLogin);
    const isReportApproved = isReportApprovedUtils({report});
    const isReportSettled = isSettled(report);
    const isPaymentProcessing = report.isWaitingOnBankAccount && report.statusNum === CONST.REPORT.STATUS_NUM.APPROVED;
    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;
    const isManager = report.managerID === currentUserAccountID;

    if (isReportSettled || !isExpenseOrBillReportUtils(report) || !isReportApproved || isPaymentProcessing || report.isWaitingForCancelledReimbursement) {
        return false;
    }

    const isDEWPolicy = hasDynamicExternalWorkflow(policy);
    if (isDEWPolicy && !isAdmin) {
        return false;
    }

    if (report.statusNum === CONST.REPORT.STATUS_NUM.APPROVED) {
        return isManager || isAdmin;
    }

    return isReportApprover;
}

// Pay actions are at the report level, not per transaction.
function getReportPayActions(reportID: string): ReportAction[] {
    return Object.values(getAllReportActions(reportID)).filter((action): action is ReportAction => !!action && isPayAction(action));
}

// Whether every pay action on the report has a payment type the predicate accepts. Returns false when there are
// no pay actions, since the payment type cannot be determined.
function everyPayActionHasPaymentType(payActions: ReportAction[], matchesPaymentType: (paymentType: string | undefined) => boolean): boolean {
    return (
        payActions.length > 0 &&
        payActions.every((action) => {
            const originalMessage = getOriginalMessage(action);
            return !!originalMessage && 'paymentType' in originalMessage && matchesPaymentType(originalMessage.paymentType);
        })
    );
}

// Cancelling appends a new action instead of removing the old pay action, so a report can hold stale pay actions
// (paid elsewhere, cancelled, re-paid via bank). Use the latest pay action so a superseded one doesn't keep Cancel around.
function getLatestPayAction(payActions: ReportAction[]): ReportAction | undefined {
    return payActions.reduce<ReportAction | undefined>((latest, action) => (!latest || action.created > latest.created ? action : latest), undefined);
}

function getPayActionPaymentType(action: ReportAction | undefined): string | undefined {
    if (!action) {
        return undefined;
    }
    const originalMessage = getOriginalMessage(action);
    return originalMessage && 'paymentType' in originalMessage ? originalMessage.paymentType : undefined;
}

/**
 * Actions after which Auth no longer counts the report's earlier payments when deciding whether the submitter can undo
 * their confirmation. This matches Auth's list rather than isPaymentAttemptBoundary, so the menu agrees with what Auth accepts.
 */
const PAYMENT_CANCELLATION_ACTION_TYPES = new Set<string>([
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
    CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
    CONST.REPORT.ACTIONS.TYPE.REOPENED,
]);

/** Payment actions a Received payment confirmation also writes, which only count as another payment when someone else wrote them */
const CONFIRMATION_PAYMENT_ACTION_TYPES = new Set<string>([CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED, CONST.REPORT.ACTIONS.TYPE.MARKED_REDEEMED]);

/** Payment actions a Received payment confirmation never writes */
const OTHER_PAYMENT_ACTION_TYPES = new Set<string>([CONST.REPORT.ACTIONS.TYPE.REIMBURSED, CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION]);

function isOwnPaymentConfirmation(action: ReportAction, currentAccountID: number): boolean {
    return isPayAction(action) && action.actorAccountID === currentAccountID && !!getOriginalMessage(action)?.isSubmitterMarkedPaymentReceived;
}

function isPaymentOtherThanOwnConfirmation(action: ReportAction, currentAccountID: number): boolean {
    if (isPayAction(action)) {
        return !isOwnPaymentConfirmation(action, currentAccountID);
    }
    if (CONFIRMATION_PAYMENT_ACTION_TYPES.has(action.actionName)) {
        return action.actorAccountID !== currentAccountID;
    }
    return OTHER_PAYMENT_ACTION_TYPES.has(action.actionName);
}

/**
 * The report's actions since its latest payment cancellation, which are the ones that still count as paying it. Actions
 * that failed or are being deleted are left out because Auth never saved them, so a failed confirmation or undo can be retried.
 */
function getLivePaymentActions(reportActions: Array<OnyxEntry<ReportAction>>): ReportAction[] {
    const savedActions = reportActions.filter(isReportActionSaved);
    const lastCancellationTime = savedActions.reduce((latest, action) => (PAYMENT_CANCELLATION_ACTION_TYPES.has(action.actionName) && action.created > latest ? action.created : latest), '');
    return savedActions.filter((action) => action.created > lastCancellationTime);
}

/**
 * Whether the current user can undo their own "Received payment" confirmation on a Submit workspace report. Submit
 * workspaces have no payer, so this is the only way to cancel a payment there. Auth only allows it while every payment
 * since the latest cancellation is the submitter's own confirmation, because undoing a report someone else paid would
 * leave that payment in place.
 */
function canSubmitterUndoPaymentReceived(report: Report, policy: Policy | undefined, currentAccountID: number): boolean {
    if (!isSubmitPolicy(policy) || !isCurrentUserSubmitter(report, currentAccountID) || !isReportManuallyReimbursed(report)) {
        return false;
    }

    const liveActions = getLivePaymentActions(Object.values(getAllReportActions(report.reportID)));
    return liveActions.some((action) => isOwnPaymentConfirmation(action, currentAccountID)) && !liveActions.some((action) => isPaymentOtherThanOwnConfirmation(action, currentAccountID));
}

function isCancelPaymentAction(
    currentAccountID: number,
    currentUserEmail: string,
    report: Report,
    reportTransactions: Transaction[],
    bankAccountList: OnyxEntry<BankAccountList>,
    policy?: Policy,
): boolean {
    const isExpenseOrBillReport = isExpenseOrBillReportUtils(report);
    const isIOUReport = isIOUReportUtils(report);

    if (!isExpenseOrBillReport && !isIOUReport) {
        return false;
    }

    if (isExpenseOrBillReport && isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    // Auth clears the optimistic Pay action when it queues a bill payment, so use its cancellation flag directly.
    if (isBillReport(report) && report.isWaitingOnBankAccount) {
        return !!report.canCancelReimbursement;
    }

    if (isExpenseReportUtils(report) && canSubmitterUndoPaymentReceived(report, policy, currentAccountID)) {
        return true;
    }

    // Bills have their own payers, who aren't always payers of the policy's expense reports.
    const isPayer = isBillReport(report) ? isBillPayer(policy, currentUserEmail) : isPayerUtils(currentAccountID, currentUserEmail, report, bankAccountList, policy, false);

    // A P2P "send money" payment made with the Expensify wallet that is waiting for the receiver to set up their
    // wallet is held until they onboard. The sender (payer) can cancel it while it is waiting, which returns the
    // held funds.
    if (isIOUReport) {
        if (!isPayer || !report.isWaitingOnBankAccount) {
            return false;
        }

        const payActions = getReportPayActions(report.reportID);
        return everyPayActionHasPaymentType(payActions, (paymentType) => paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY);
    }

    // Only pay actions after the latest payment cancellation describe the current payment. Otherwise a canceled ACH
    // payment would still hide Cancel payment after someone marks the report as paid in Classic.
    const currentPayActions = getLivePaymentActions(Object.values(getAllReportActions(report.reportID))).filter((action) => isPayAction(action));
    const latestPayAction = getLatestPayAction(currentPayActions);
    const latestPaymentType = getPayActionPaymentType(latestPayAction);

    // An undetermined payment type (no pay action) is treated as paid elsewhere below so we still surface Cancel.
    const isPaidViaBankAccount = !!latestPaymentType && latestPaymentType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE;

    // Auth computes cancellation permission per viewer. Shared bank accounts have different IDs for each user,
    // and persisted pay actions may omit bankAccountID, so local account matching cannot determine access.
    if (isPaidViaBankAccount) {
        return !!report.canCancelReimbursement;
    }

    // Mirror the pay gate for payments marked as paid elsewhere. Submit workspaces have payments turned off, so Auth only lets
    // the submitter undo their own confirmation there, which canSubmitterUndoPaymentReceived already covers. isPayer would
    // otherwise count the report's approver as a payer, because Submit isn't a paid group policy.
    // Auth also rejects canceling a bill marked as paid after its policy turns payments off, so only bills need the extra payments check.
    const canCancelPayment = !isSubmitPolicy(policy) && (isPayer || canAdminPayReport(policy, currentUserEmail)) && (!isBillReport(report) || arePaymentsEnabledUtils(policy));

    if (!canCancelPayment) {
        return false;
    }

    // For reports marked as paid elsewhere or when we can't determine payment type, show cancel button
    if (report.stateNum === CONST.REPORT.STATE_NUM.APPROVED && report.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED) {
        return true;
    }

    // Only Auth knows whether a bank reimbursement, queued or in flight, can still be cancelled (fast ACH posts the credit right away).
    return !!report.canCancelReimbursement;
}

function isReceivedPaymentAction(report: Report, currentAccountID: number, reportTransactions: Transaction[] = [], reportActions: ReportAction[] = [], policy?: Policy): boolean {
    if (!isExpenseReportUtils(report) || !isCurrentUserSubmitter(report, currentAccountID)) {
        return false;
    }

    if (report.isWaitingOnBankAccount || hasHeldExpensesFromTransactions(reportTransactions)) {
        return false;
    }

    if (policy?.preventPayoutNonReimbursableReports && hasOnlyNonReimbursableTransactions(reportTransactions)) {
        return false;
    }

    // Submit workspaces allow submitters to mark Outstanding (processing) reports as paid without requiring manager approval.
    if (isSubmitPolicy(policy) && isProcessingReportUtils(report)) {
        return true;
    }

    if (arePaymentsEnabledUtils(policy) && policy?.role === CONST.POLICY.ROLE.ADMIN) {
        return false;
    }

    const isSupportedState = isReportApprovedUtils({report}) || isClosedReportUtils(report) || isSettled(report);
    if (!isSupportedState) {
        return false;
    }

    const allReportActions = reportActions.length > 0 ? reportActions : Object.values(getAllReportActions(report.reportID));

    // A report the submitter already confirmed doesn't need confirming again. It can still be confirmed when someone else marked it paid.
    if (getLivePaymentActions(allReportActions).some((action) => isOwnPaymentConfirmation(action, currentAccountID))) {
        return false;
    }

    const hasBankPaymentAction = allReportActions.some((action) => {
        if (!isPayAction(action)) {
            return false;
        }

        return getOriginalMessage(action)?.paymentType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE;
    });

    return !hasBankPaymentAction;
}

function isExportAction(currentUserAccountID: number, currentUserLogin: string, report: Report, policy?: Policy, reportActions?: OnyxEntry<ReportActions> | ReportAction[]): boolean {
    if (!policy) {
        return false;
    }

    const connectedIntegration = getValidConnectedIntegration(policy);
    if (!connectedIntegration) {
        return false;
    }

    if (isInvoiceReportUtils(report)) {
        // Auth allows only the invoice manager and workspace admins to queue the retry.
        return (
            connectedIntegration === CONST.POLICY.CONNECTIONS.NAME.QBO &&
            (report.stateNum ?? CONST.REPORT.STATE_NUM.OPEN) >= CONST.REPORT.STATE_NUM.SUBMITTED &&
            hasExportErrorUtils(reportActions, report) &&
            (isReportManagerUtils(report, currentUserAccountID) || isPolicyAdmin(policy, currentUserLogin))
        );
    }

    if (!isExpenseOrBillReportUtils(report)) {
        return false;
    }

    // Auth rejects QueueReportExport with 406 Invalid State for expense and bill reports below APPROVED state.
    if ((report.stateNum ?? CONST.REPORT.STATE_NUM.OPEN) < CONST.REPORT.STATE_NUM.APPROVED) {
        return false;
    }

    const isReportApproved = isReportApprovedUtils({report});
    const isReportClosed = isClosedReportUtils(report);
    const isReportSettled = isSettled(report);
    const isReportReimbursed = report.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED;
    const isReportFinished = isReportApproved || isReportClosed || isReportReimbursed || isReportSettled;

    // Expense and bill reports must be finished before they can be exported.
    if (!isReportFinished) {
        return false;
    }

    const hasAccountingExportPermission = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.ACCOUNTING);

    return hasAccountingExportPermission || isPreferredExporter(policy, currentUserLogin);
}

function isMarkAsExportedAction(currentAccountID: number, currentUserLogin: string, report: Report, bankAccountList: OnyxEntry<BankAccountList>, policy?: Policy): boolean {
    if (!policy) {
        return false;
    }

    const connectedIntegration = getConnectedIntegration(policy);
    if (!connectedIntegration) {
        return false;
    }

    const isInvoiceReport = isInvoiceReportUtils(report);
    const isReportSender = isCurrentUserSubmitter(report);

    if (isInvoiceReport && isReportSender) {
        return true;
    }

    if (!isExpenseOrBillReportUtils(report)) {
        return false;
    }

    // Bills have their own payers, who are not always payers of the policy's expense reports.
    const isReportPayer = isBillReport(report) ? isBillPayer(policy, currentUserLogin) : isPayerUtils(currentAccountID, currentUserLogin, report, bankAccountList, policy, false);
    const arePaymentsEnabled = arePaymentsEnabledUtils(policy);
    const isReportApproved = isReportApprovedUtils({report});
    const isReportClosed = isClosedReportUtils(report);
    const isReportReimbursed = isSettled(report);
    const isReportFinished = isReportClosed || isReportApproved || isReportReimbursed;

    if (!isReportFinished) {
        return false;
    }

    if (isReportPayer && arePaymentsEnabled) {
        return true;
    }

    const hasAccountingExportPermission = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.ACCOUNTING);

    return hasAccountingExportPermission || isPreferredExporter(policy, currentUserLogin);
}

function isHoldAction(
    report: Report,
    chatReport: OnyxEntry<Report>,
    reportTransactions: Transaction[],
    reportActions: ReportAction[] | undefined,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    /** TODO: Should be a required field in the future. Refactor issue: https://github.com/Expensify/App/issues/66407 */
    isOffline?: boolean,
): boolean {
    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, reportActions, isOffline);
    const isOneExpenseReport = reportTransactions.length === 1;
    const transaction = reportTransactions.at(0);

    if ((!!reportActions && !transactionThreadReportID) || !isOneExpenseReport || !transaction) {
        return false;
    }

    const action = !!reportActions && getIOUActionForTransactionID(reportActions, transaction.transactionID);
    return !!action && isHoldActionForTransaction(report, transaction, action, policy, currentUserAccountID, rules, reportOwnerLogin, reportManagerLogin, reportActions);
}

function isHoldActionForTransaction(
    report: Report,
    reportTransaction: Transaction,
    reportAction: ReportAction,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    /** Actions of `report`, so a submitter can't hold once the report was forwarded past its first approver */
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    const isExpenseReport = isExpenseReportUtils(report);
    const isIOUReport = isIOUReportUtils(report);
    const iouOrExpenseReport = isExpenseReport || isIOUReport;
    const holdReportAction = getReportAction(reportAction?.childReportID, `${reportTransaction?.comment?.hold ?? ''}`);
    const {canHoldRequest} = canHoldUnholdReportAction(
        report,
        reportAction,
        holdReportAction,
        reportTransaction,
        policy,
        currentUserAccountID,
        rules,
        reportOwnerLogin,
        reportManagerLogin,
        reportActions,
    );
    const isActionOwner = isActionCreator(reportAction);

    if (isOpenExpenseReport(report)) {
        return isActionOwner && canHoldRequest;
    }

    if (!iouOrExpenseReport || !canHoldRequest) {
        return false;
    }

    const isReportOnHold = isOnHoldTransactionUtils(reportTransaction);

    if (isReportOnHold) {
        return false;
    }

    return true;
}

function isChangeWorkspaceAction(report: Report, policies: OnyxCollection<Policy>, currentUserLogin: string, submitterLogin: string | undefined, reportActions?: ReportAction[]): boolean {
    // We can't move the iou report to the workspace if both users from the iou report create the expense
    if (isIOUReportUtils(report) && doesReportContainRequestsFromMultipleUsers(report)) {
        return false;
    }

    const isSubmitter = isCurrentUserSubmitter(report);
    const isManager = isReportManagerUtils(report);

    if (isIOUReportUtils(report) && !isSubmitter && !isManager) {
        return false;
    }

    // Only someone who can edit the report's workspace can move the report, and that check is much cheaper than walking every workspace
    const reportPolicy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
    if (!canEditReportPolicy(report, reportPolicy)) {
        return false;
    }

    const isReportSettled = isSettled(report);

    // Find available policies - stop early once we find 2 or after checking all
    let firstAvailablePolicy: Policy | undefined;
    let availablePoliciesCount = 0;
    for (const policy of getPolicyList(policies)) {
        if (!isWorkspaceEligibleForReportChange(submitterLogin, policy, report)) {
            continue;
        }

        if (isReportSettled && !isPolicyAdmin(policy, currentUserLogin)) {
            continue;
        }

        if (availablePoliciesCount === 0) {
            firstAvailablePolicy = policy;
        }
        availablePoliciesCount++;

        // Short-circuit once we find 2 - we know we can change workspace
        if (availablePoliciesCount > 1) {
            break;
        }
    }

    let hasAvailablePolicies = availablePoliciesCount > 1;
    if (!hasAvailablePolicies && availablePoliciesCount === 1) {
        hasAvailablePolicies = !report.policyID || report.policyID !== firstAvailablePolicy?.id;
    }

    return hasAvailablePolicies && !isExportedUtils(reportActions, report);
}

type IsDeleteActionParams = Omit<CanDeleteMoneyRequestReportParams, 'report' | 'reportActions'> & {
    report: Report;
    reportActions: ReportAction[] | undefined;
};

function isDeleteAction({reportActions, ...params}: IsDeleteActionParams): boolean {
    return canDeleteMoneyRequestReport({...params, reportActions: reportActions ?? []});
}

function shouldShowEditSplitInDeleteAction(
    report: Report,
    reportTransactions: Transaction[],
    reportActions: ReportAction[] | undefined,
    originalTransaction: OnyxEntry<Transaction>,
    currentUserAccountID: number,
    policy: OnyxEntry<Policy>,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    cardList: OnyxEntry<CardList>,
): boolean {
    if (reportTransactions.length !== 1) {
        return false;
    }

    const reportTransaction = reportTransactions.at(0);
    if (!reportTransaction) {
        return false;
    }

    const isSelfDMSplit = isSelfDMReportUtils(report);
    return (
        shouldRedirectDeleteToSplitExpenseEdit(reportTransaction, originalTransaction, isSelfDMSplit) &&
        isDeleteAction({report, reportTransactions, currentUserAccountID, rules, reportOwnerLogin, reportManagerLogin, policy, cardList, reportActions})
    );
}

function isRetractAction(report: Report, policy?: Policy): boolean {
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    const isExpenseReport = isExpenseReportUtils(report);

    // This should be removed after we change how instant submit works
    const isInstantSubmit = isInstantSubmitEnabled(policy);

    if (!isExpenseReport || isInstantSubmit) {
        return false;
    }

    const isReportSubmitter = isCurrentUserSubmitter(report);
    if (!isReportSubmitter) {
        return false;
    }

    const isProcessingReport = isProcessingReportUtils(report);
    if (!isProcessingReport) {
        return false;
    }

    return true;
}

function isReopenAction(report: Report, policy?: Policy): boolean {
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    const isExpenseReport = isExpenseReportUtils(report);
    if (!isExpenseReport) {
        return false;
    }

    const isClosedReport = isClosedReportUtils(report);
    if (!isClosedReport) {
        return false;
    }

    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;
    if (!isAdmin) {
        return false;
    }

    return true;
}

/**
 * Checks whether the supplied report supports merging transactions from it.
 */
function isMergeAction(
    parentReport: Report,
    reportTransactions: Transaction[],
    // Every expense on the parent report, which can differ from reportTransactions when one expense is checked from its thread
    parentReportTransactions: Transaction[],
    rules: OnyxCollection<Rule>,
    parentReportOwnerLogin: string | undefined,
    parentReportManagerLogin: string | undefined,
    policy?: Policy,
): boolean {
    // Do not show merge action if there are more than 2 transactions
    if (reportTransactions.length > 2) {
        return false;
    }

    // Merging IOUs is currently not planned
    if (isIOUReportUtils(parentReport)) {
        return false;
    }

    const isAnyReceiptBeingScanned = reportTransactions?.some((transaction) => isReceiptBeingScanned(transaction));

    if (isAnyReceiptBeingScanned) {
        return false;
    }

    if (isSelfDMReportUtils(parentReport)) {
        return true;
    }

    // Check the workspace settings first, so the loop over the report's expenses only runs on Submit & Close workspaces with instant submit
    if (isSubmitAndClose(policy) && isInstantSubmitEnabled(policy) && hasOnlyNonReimbursableTransactions(parentReportTransactions)) {
        return false;
    }

    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;

    return isMoneyRequestReportEligibleForMerge(parentReport.reportID, isAdmin, rules, parentReportOwnerLogin, parentReportManagerLogin);
}

function isMergeActionForSelectedTransactions(
    transactions: Transaction[],
    reports: Report[],
    policies: Policy[],
    rules: OnyxCollection<Rule>,
    // The full list is needed because the loop below resolves a different report owner on each pass.
    personalDetails: OnyxEntry<PersonalDetailsList>,
    // Every transaction of each report, because a report can hold expenses that are not selected.
    transactionsByReportID: Map<string, Transaction[]>,
    currentUserAccountID?: number,
) {
    if ([transactions, reports, policies].some((collection) => collection?.length > 2)) {
        return false;
    }

    // Prevent Merge from showing for admins/managers when selecting transactions
    // belonging to different users
    if (transactions.length === 2) {
        const transactionReportData = transactions.map((transaction) => ({
            transaction,
            report: reports.find((r) => r.reportID === transaction.reportID),
            isUnreported: transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID,
        }));

        const [first, second] = transactionReportData;

        // Check if both transactions are unreported (in this case they must belong to current user)
        const areBothUnreported = first.isUnreported && second.isUnreported;

        // Check if both reports have the same owner accountID (when both are reported)
        const haveSameOwner = !first.isUnreported && !second.isUnreported && first.report?.ownerAccountID === second.report?.ownerAccountID;

        // Check if it's a mix of reported/unreported and the reported transaction belongs to current user
        const isMixedAndValid =
            (first.isUnreported && !second.isUnreported && second.report?.ownerAccountID === currentUserAccountID) ||
            (!first.isUnreported && second.isUnreported && first.report?.ownerAccountID === currentUserAccountID);

        if (!areBothUnreported && !haveSameOwner && !isMixedAndValid) {
            return false;
        }
    }

    // All reports must be in an editable state by the current user to allow merging
    const policyMap = new Map(policies.map((p) => [p?.id, p]));
    const allReportsEligible = reports.every((report) => {
        if (!report) {
            return true;
        }
        if (!report?.policyID) {
            return true;
        }

        const policy = policyMap.get(report.policyID);
        // Check the workspace settings first, so the loop over the report's expenses only runs on Submit & Close workspaces with instant submit
        if (isSubmitAndClose(policy) && isInstantSubmitEnabled(policy) && hasOnlyNonReimbursableTransactions(transactionsByReportID.get(report.reportID) ?? [])) {
            return false;
        }
        return isMoneyRequestReportEligibleForMerge(
            report,
            policy?.role === CONST.POLICY.ROLE.ADMIN,
            rules,
            getLoginByAccountID(report.ownerAccountID, personalDetails),
            getLoginByAccountID(report.managerID, personalDetails),
        );
    });

    return allReportsEligible && (transactions.length === 1 || areTransactionsEligibleForMerge(transactions.at(0), transactions.at(1)));
}

function isRemoveHoldAction(
    report: Report,
    chatReport: OnyxEntry<Report>,
    reportTransactions: Transaction[],
    reportActions?: ReportAction[],
    policy?: Policy,
    primaryAction?: ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | '',
    /** TODO: Should be a required field in the future. Refactor issue: https://github.com/Expensify/App/issues/66407 */
    isOffline?: boolean,
): boolean {
    const isClosedReport = isClosedReportUtils(report);
    if (isClosedReport) {
        return false;
    }

    const isReportOnHold = reportTransactions.some(isOnHoldTransactionUtils);

    if (!isReportOnHold) {
        return false;
    }

    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, reportActions, isOffline);

    if (!transactionThreadReportID) {
        return false;
    }

    const isHolder = reportTransactions.some((transaction) => isHoldCreator(transaction, transactionThreadReportID));
    const isPrimaryActionRemoveHold = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD;

    if (isHolder) {
        return !isPrimaryActionRemoveHold;
    }

    return policy?.role === CONST.POLICY.ROLE.ADMIN;
}

function isRemoveHoldActionForTransaction(report: Report, reportTransaction: Transaction, policy?: Policy): boolean {
    return isOnHoldTransactionUtils(reportTransaction) && policy?.role === CONST.POLICY.ROLE.ADMIN && !isHoldCreator(reportTransaction, report.reportID);
}

function isDuplicateReportAction(report: Report): boolean {
    if (!isCurrentUserSubmitter(report)) {
        return false;
    }

    if (!isExpenseReportUtils(report)) {
        return false;
    }

    return true;
}

function isDuplicateAction(report: Report, reportTransactions: Transaction[]): boolean {
    // Only single transactions are supported for now
    if (reportTransactions.length !== 1) {
        return false;
    }

    // Copying an expense from a bill would turn the vendor's expense into the owner's own expense.
    if (isBillReport(report)) {
        return false;
    }

    const reportTransaction = reportTransactions.at(0);

    // We can't duplicate per diem expenses that don't have start & end dates.
    const dates = reportTransaction?.comment?.customUnit?.attributes?.dates;
    if (isPerDiemRequestTransactionUtils(reportTransaction) && (!dates?.start || !dates?.end)) {
        return false;
    }

    if (isScanningTransactionUtils(reportTransaction)) {
        return false;
    }

    if (!isCurrentUserSubmitter(report)) {
        return false;
    }

    if (isManagedCardTransactionTransactionUtils(reportTransaction)) {
        return false;
    }

    return true;
}

function isDownloadPDFAction(report: Report, currentUserAccountID: number): boolean {
    // An open report has no finalized report on the backend, and `ExportReportToPDF` re-runs its access check against the
    // report's current owner/manager. After a rejection the report goes back to open and is owned by the submitter again,
    // so anyone else (e.g. the approver who rejected it, or their vacation delegate) gets a 404 instead of a PDF.
    // The owner can still export their own draft, so only hide the action for everyone else.
    if (isOpenReportUtils(report) && !isReportOwnerUtils(report, currentUserAccountID)) {
        return false;
    }

    return true;
}

function getSecondaryReportActions({
    currentUserLogin,
    currentUserAccountID,
    submitterLogin,
    managerLogin,
    report,
    chatReport,
    reportTransactions,
    originalTransaction,
    violations,
    bankAccountList,
    policy,
    moveExpenseReportNameValuePairs,
    reportActions,
    reportMetadata,
    policies,
    outstandingReportsByPolicyID,
    isChatReportArchived = false,
    parentReport,
    isOffline,
    rules,
    policyApprovalRules,
    cardList,
    areStrictPolicyRulesEnabled = true,
    isSingleExpenseTableViewEnabled = false,
}: {
    currentUserLogin: string;
    currentUserAccountID: number;
    submitterLogin: string | undefined;
    managerLogin: string | undefined;
    report: Report;
    chatReport: OnyxEntry<Report>;
    reportTransactions: Transaction[];
    originalTransaction: OnyxEntry<Transaction>;
    violations: OnyxCollection<TransactionViolation[]>;
    bankAccountList: OnyxEntry<BankAccountList>;
    policy?: Policy;
    moveExpenseReportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;
    reportActions?: ReportAction[];
    reportMetadata?: OnyxEntry<ReportMetadata>;
    policies?: OnyxCollection<Policy>;
    outstandingReportsByPolicyID?: OutstandingReportsByPolicyID;
    canUseNewDotSplits?: boolean;
    isChatReportArchived?: boolean;
    parentReport?: OnyxEntry<Report>;
    /** TODO: Should be a required field in the future. Refactor issue: https://github.com/Expensify/App/issues/66407 */
    isOffline?: boolean;
    rules: OnyxCollection<Rule>;
    policyApprovalRules: OnyxCollection<Rule>;
    cardList: OnyxEntry<CardList>;
    areStrictPolicyRulesEnabled?: boolean;
    isSingleExpenseTableViewEnabled?: boolean;
}): Array<ValueOf<typeof CONST.REPORT.SECONDARY_ACTIONS>> {
    const options: Array<ValueOf<typeof CONST.REPORT.SECONDARY_ACTIONS>> = [];
    const reportNameValuePairs = moveExpenseReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];

    const isExported = isExportedUtils(reportActions, report);
    const hasExportError = hasExportErrorUtils(reportActions, report);
    const didExportFail = !isExported && hasExportError;

    // Bills are paid from BillPaymentButton or the selection Pay menu via useBillPaymentOptions, so Pay stays the primary action on a bill.
    // Pay is only a secondary action when every expense is held or the export failed, so check those before the full pay check.
    if (
        !isBillReport(report) &&
        (didExportFail || hasOnlyHeldExpenses(reportTransactions)) &&
        isPrimaryPayAction({
            report,
            reportTransactions,
            currentUserAccountID,
            currentUserLogin,
            bankAccountList,
            policy,
            reportNameValuePairs,
            isChatReportArchived,
            reportActions,
            isSecondaryAction: true,
            canNonPayerAdminPay: true,
        })
    ) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.PAY);
    }

    if (isAddExpenseAction(report, reportTransactions, policyApprovalRules, isChatReportArchived || isArchivedReport(reportNameValuePairs))) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.ADD_EXPENSE);
    }

    const primaryAction = getReportPrimaryAction({
        currentUserLogin,
        currentUserAccountID,
        report,
        chatReport,
        reportTransactions,
        violations,
        bankAccountList,
        policy,
        reportNameValuePairs,
        reportActions,
        reportMetadata,
        isChatReportArchived,
        ownerLogin: submitterLogin,
        rules: policyApprovalRules,
        isOffline,
    });

    if (
        isSubmitAction({
            report,
            reportTransactions,
            policy,
            reportActions,
            reportMetadata,
            primaryAction,
            violations,
            currentUserLogin,
            currentUserAccountID,
            ownerLogin: submitterLogin,
            rules: policyApprovalRules,
        })
    ) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT);
    }

    if (isApproveAction(currentUserLogin, currentUserAccountID, report, submitterLogin, reportTransactions, violations, reportMetadata, policy)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.APPROVE);
    }

    if (isReceivedPaymentAction(report, currentUserAccountID, reportTransactions, reportActions, policy)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT);
    }

    if (isUnapproveAction(currentUserLogin, currentUserAccountID, report, policy)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE);
    }

    if (isCancelPaymentAction(currentUserAccountID, currentUserLogin, report, reportTransactions, bankAccountList, policy)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
    }

    if (isRetractAction(report, policy)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.RETRACT);
    }

    if (isReopenAction(report, policy)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.REOPEN);
    }

    if (isHoldAction(report, chatReport, reportTransactions, reportActions, policy, currentUserAccountID, policyApprovalRules, submitterLogin, managerLogin, isOffline)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.HOLD);
    }

    if (isRemoveHoldAction(report, chatReport, reportTransactions, reportActions, policy, primaryAction, isOffline)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD);
    }

    if (canRejectReportAction(report, currentUserAccountID, policy, true)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.REJECT);
    }

    if (
        isSplitAction({
            report,
            reportTransactions,
            originalTransaction,
            currentUserLogin,
            currentUserAccountID,
            rules: policyApprovalRules,
            reportOwnerLogin: submitterLogin,
            reportManagerLogin: managerLogin,
            policy,
            parentReport,
            reportActions,
        }) &&
        !shouldShowEditSplitInDeleteAction(
            report,
            reportTransactions,
            reportActions,
            originalTransaction,
            currentUserAccountID,
            policy,
            policyApprovalRules,
            submitterLogin,
            managerLogin,
            cardList,
        )
    ) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.SPLIT);
    }

    if (reportTransactions?.length === 1 && isMergeAction(report, reportTransactions, reportTransactions, policyApprovalRules, submitterLogin, managerLogin, policy)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.MERGE);
    }

    if (isDuplicateAction(report, reportTransactions)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE);
    }

    if (isDuplicateReportAction(report)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT);
    }

    options.push(CONST.REPORT.SECONDARY_ACTIONS.EXPORT);

    if (isDownloadPDFAction(report, currentUserAccountID)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_PDF);
    }

    if (reportTransactions.some(hasReceiptTransactionUtils)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_RECEIPTS);
    }

    options.push(CONST.REPORT.SECONDARY_ACTIONS.SHARE);

    if (!isOpenReportUtils(report)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.PRINT);
    }

    if (isChangeWorkspaceAction(report, policies, currentUserLogin, submitterLogin, reportActions)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE);
    }

    if (reportTransactions.length === 1 && reportActions) {
        const transaction = reportTransactions.at(0);
        if (transaction?.transactionID) {
            const iouReportAction = getIOUActionForTransactionID(reportActions, transaction.transactionID);
            const canMoveExpense = canEditFieldOfMoneyRequest({
                reportAction: iouReportAction,
                fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT,
                isChatReportArchived,
                outstandingReportsByPolicyID,
                reportNameValuePairs: moveExpenseReportNameValuePairs,
                transaction,
                reportActions,
                rules,
            });
            const canUserPerformWriteAction = canUserPerformWriteActionReportUtils(report, isChatReportArchived);

            if (canMoveExpense && canUserPerformWriteAction) {
                options.push(CONST.REPORT.SECONDARY_ACTIONS.MOVE_EXPENSE);
            }
        }
    }

    const isApprovalEnabled = policy?.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    const canReassignReportAsApprover = canReassignAsApprover({
        report,
        currentUserAccountID,
        areStrictPolicyRulesEnabled,
    });
    // A dynamic external workflow picks the next approver, so members, whose only change is a reassignment, cannot change it,
    // and admins can only bypass the approvers, which needs permission to approve the report.
    const isDEWPolicy = hasDynamicExternalWorkflow(policy);
    const canMemberChangeApprover = canReassignReportAsApprover && !isDEWPolicy;
    const canAdminChangeApprover = isPolicyAdmin(policy) && (!isDEWPolicy || isAllowedToApproveExpenseReport(report, currentUserAccountID, policy));
    if (isExpenseReportUtils(report) && isProcessingReportUtils(report) && (canAdminChangeApprover || canMemberChangeApprover) && isApprovalEnabled) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_APPROVER);
    }

    if (isSingleExpenseTableViewEnabled && canUseSingleExpenseTableView(report, reportTransactions, reportActions ?? [])) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.TOGGLE_SINGLE_EXPENSE_VIEW);
    }

    // Same reports whose Next steps status bar opens the report history
    if (isGroupPolicyExpenseOrBillReport(report, policy?.type)) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.REPORT_HISTORY);
    }

    options.push(CONST.REPORT.SECONDARY_ACTIONS.VIEW_DETAILS);

    if (
        isDeleteAction({
            report,
            reportTransactions,
            currentUserAccountID,
            rules: policyApprovalRules,
            reportOwnerLogin: submitterLogin,
            reportManagerLogin: managerLogin,
            policy,
            cardList,
            reportActions: reportActions ?? [],
            isReportLevelDelete: true,
            isReportArchived: isArchivedReport(reportNameValuePairs),
        })
    ) {
        options.push(CONST.REPORT.SECONDARY_ACTIONS.DELETE);
    }

    return options;
}

/**
 * Returns the accounting export actions (export to integration / mark as exported) the user is allowed to perform on the report.
 * The export template options are collated separately via getExportTemplates, which returns them pre-grouped and sorted.
 */
function getReportAccountingExportActions(
    currentUserAccountID: number,
    currentUserLogin: string,
    report: Report,
    bankAccountList: OnyxEntry<BankAccountList>,
    policy?: Policy,
    reportActions?: OnyxEntry<ReportActions> | ReportAction[],
): Array<ValueOf<typeof CONST.REPORT.EXPORT_OPTIONS>> {
    const options: Array<ValueOf<typeof CONST.REPORT.EXPORT_OPTIONS>> = [];
    if (isExportAction(currentUserAccountID, currentUserLogin, report, policy, reportActions) && !isExportInProgress(reportActions)) {
        options.push(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION);
    }

    if (isMarkAsExportedAction(currentUserAccountID, currentUserLogin, report, bankAccountList, policy)) {
        options.push(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED);
    }

    return options;
}

function getSecondaryTransactionThreadActions({
    currentUserLogin,
    currentUserAccountID,
    parentReport,
    parentReportOwnerLogin,
    parentReportManagerLogin,
    parentReportActions,
    parentReportTransactions,
    reportTransaction,
    reportAction,
    originalTransaction,
    policy,
    transactionThreadReport,
    outstandingReportsByPolicyID,
    reportNameValuePairs,
    isChatReportArchived,
    grandParentReport,
    hasWorkspaceToSubmitTo = false,
    isRestrictedToPreferredPolicy = false,
    rules,
    cardList,
}: {
    currentUserLogin: string;
    currentUserAccountID: number;
    parentReport: Report;
    /** Login of the parent report's owner, used to check whether the report is still awaiting first level approval */
    parentReportOwnerLogin: string | undefined;
    /** Login of the parent report's manager, used to check whether the report is still awaiting first level approval */
    parentReportManagerLogin: string | undefined;
    /** Actions of the parent report, so the delete check can see whether it was forwarded since its last submit */
    parentReportActions: OnyxEntry<ReportActions>;
    /** Every expense on the parent report, for the Merge check that looks at the whole report */
    parentReportTransactions: Transaction[];
    reportTransaction: Transaction;
    reportAction: ReportAction | undefined;
    originalTransaction: OnyxEntry<Transaction>;
    policy: OnyxEntry<Policy>;
    transactionThreadReport?: OnyxEntry<Report>;
    outstandingReportsByPolicyID?: OutstandingReportsByPolicyID;
    reportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;
    isChatReportArchived: boolean;
    grandParentReport?: OnyxEntry<Report>;
    /** Whether the user belongs to a workspace they can submit an expense to (self-DM split expenses can only be submitted to a workspace). */
    hasWorkspaceToSubmitTo?: boolean;

    /** Whether the user's domain restricts them to one workspace, which removes every P2P money option. */
    isRestrictedToPreferredPolicy?: boolean;
    rules: OnyxCollection<Rule>;
    cardList: OnyxEntry<CardList>;
}): Array<ValueOf<typeof CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS>> {
    const options: Array<ValueOf<typeof CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS>> = [];

    if (
        !!reportAction &&
        isHoldActionForTransaction(parentReport, reportTransaction, reportAction, policy, currentUserAccountID, rules, parentReportOwnerLogin, parentReportManagerLogin, parentReportActions)
    ) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD);
    }

    if (transactionThreadReport && isRemoveHoldActionForTransaction(transactionThreadReport, reportTransaction, policy)) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REMOVE_HOLD);
    }

    if (canRejectReportAction(parentReport, currentUserAccountID, policy)) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT);
    }

    // The split check predicts whether Delete will offer "Edit splits", so it has to read the same parent history as the Delete check below.
    // Otherwise a forward since the last submit hides Delete while the split check still expects Delete to cover editing, and the menu offers neither.
    const parentReportActionsList = Object.values(parentReportActions ?? {});

    if (
        isSplitAction({
            report: parentReport,
            reportTransactions: [reportTransaction],
            originalTransaction,
            currentUserLogin,
            currentUserAccountID,
            rules,
            reportOwnerLogin: parentReportOwnerLogin,
            reportManagerLogin: parentReportManagerLogin,
            policy,
            parentReport: grandParentReport,
            reportActions: parentReportActionsList,
        }) &&
        !shouldShowEditSplitInDeleteAction(
            parentReport,
            [reportTransaction],
            parentReportActionsList,
            originalTransaction,
            currentUserAccountID,
            policy,
            rules,
            parentReportOwnerLogin,
            parentReportManagerLogin,
            cardList,
        )
    ) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT);
    }

    if (isMergeAction(parentReport, [reportTransaction], parentReportTransactions, rules, parentReportOwnerLogin, parentReportManagerLogin, policy)) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MERGE);
    }

    if (isDuplicateAction(parentReport, [reportTransaction])) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE);
    }

    if (
        reportTransaction?.transactionID &&
        reportAction &&
        canEditFieldOfMoneyRequest({
            reportAction,
            fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT,
            isChatReportArchived,
            outstandingReportsByPolicyID,
            reportNameValuePairs,
            transaction: reportTransaction,
            rules,
        }) &&
        canUserPerformWriteActionReportUtils(parentReport, isChatReportArchived)
    ) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MOVE_EXPENSE);
    }

    // Offer the track-expense convert-from-track flow only for an unreported self-tracked expense in personal space
    // (once submitted, parentReport is no longer a self-DM so these hide), and only with write access (like
    // MOVE_EXPENSE) so the rows hide on an archived self-DM. These conditions mirror the Inbox track-expense whisper
    // in ChatActionableButtons.
    const {isExpenseSplit: isSelfDMExpenseSplit} = getOriginalTransactionWithSplitInfo(reportTransaction, originalTransaction);
    const canConvertFromTrack = isTrackExpenseReportNew(transactionThreadReport, parentReport, reportAction) && canUserPerformWriteActionReportUtils(parentReport, isChatReportArchived);
    if (canConvertFromTrack) {
        // A self-DM split has no personal destination, so it can never go to a friend (matches ChatActionableButtons,
        // which hides "Submit to a friend" for a split unconditionally). Per diem and time expenses need a workspace,
        // and a restricted user cannot submit into a DM at all.
        if (!isSelfDMExpenseSplit && !isRestrictedToPreferredPolicy && !isPerDiemRequestTransactionUtils(reportTransaction) && !isTimeRequestTransactionUtils(reportTransaction)) {
            options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE);
        }
        // A split can still go to a workspace, but only one that already exists: the create-a-workspace fallback in
        // createDraftTransactionAndNavigateToParticipantSelector is not wired for splits.
        if (!isSelfDMExpenseSplit || hasWorkspaceToSubmitTo) {
            options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER);
        }
    }

    options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.VIEW_DETAILS);

    if (
        isDeleteAction({
            report: parentReport,
            reportTransactions: [reportTransaction],
            currentUserAccountID,
            rules,
            reportOwnerLogin: parentReportOwnerLogin,
            reportManagerLogin: parentReportManagerLogin,
            policy,
            cardList,
            reportActions: parentReportActionsList,
            isReportLevelDelete: false,
            isReportArchived: isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${parentReport?.reportID}`]),
        })
    ) {
        options.push(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DELETE);
    }

    return options;
}
export {
    getSecondaryReportActions,
    getSecondaryTransactionThreadActions,
    isMergeActionForSelectedTransactions,
    getReportAccountingExportActions,
    isSplitAction,
    isChangeWorkspaceAction,
    isUnapproveAction,
};
