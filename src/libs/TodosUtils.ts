import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    BankAccountList,
    PersonalDetailsList,
    Policy,
    Report,
    ReportActions,
    ReportMetadata,
    ReportNameValuePairs,
    Rule,
    ApprovalRulesByPolicyIDDerivedValue,
    Transaction,
} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type {SearchKey} from './SearchKeyUtils';

import {hasPayableLinkedInvoice, isBillReport} from './BillUtils';
import {getLoginByAccountID} from './PersonalDetailsUtils';
import {canSubmitOwnReportOnPolicy, isGroupPolicy} from './PolicyUtils';
import {isApproveAction, isExportAction, isPrimaryPayAction, isSubmitAction} from './ReportPrimaryActionUtils';
import {
    canApproveBill,
    canPayBill,
    canPayStandaloneReceivedInvoice,
    didCurrentUserPlaceHoldOnReportExpense,
    getInvoiceReceiverPolicyID,
    hasOnlyHeldExpenses,
    isApproverAllowedToApprove,
    isArchivedReport,
    isDesignatedBillPayer,
    isInvoiceReport,
    isOpenReport,
    isPayOptional,
    isReportWaitingOnBankAccount,
} from './ReportUtils';

type CreateTodosReportsAndTransactionsParams = {
    /** Every report, keyed by report Onyx key - iterated to find the expense reports that belong in a to-do bucket */
    allReports: OnyxCollection<Report>;

    /** Every transaction, keyed by transaction Onyx key - bucketed per report so each report's expenses are known */
    allTransactions: OnyxCollection<Transaction>;

    /** Every policy, keyed by policy Onyx key - a report's policy drives its submit/approve/pay/export eligibility */
    allPolicies: OnyxCollection<Policy>;

    /** Every report name-value pair, keyed by report Onyx key - looked up by `chatReportID` for the workflow checks */
    allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;

    /** Every report's actions, keyed by report Onyx key - used by the export predicate to detect exported reports */
    allReportActions: OnyxCollection<ReportActions>;

    /** Every report's metadata, keyed by report Onyx key - feeds the submit/approve predicates */
    allReportMetadata: OnyxCollection<ReportMetadata>;

    /** All personal details - used to resolve a report owner's login from their account ID for the submit predicate */
    personalDetailsList: OnyxEntry<PersonalDetailsList>;

    /** The current user's bank accounts - the pay predicate needs them to know whether the user can pay */
    bankAccountList: OnyxEntry<BankAccountList>;

    /** The current user's account ID - identifies which reports the user owns/manages */
    currentUserAccountID: number;

    /** The current user's primary login - matched against policy roles (e.g. exporter, reimburser) */
    login: string;

    /** Whether the transaction collection has hydrated - an empty `reportTransactions` doesn't mean zero expenses until this is true */
    areTransactionsLoaded: boolean;

    /** The workspace approval workflow rules grouped by policy ID - the submit predicate uses them to resolve rule-based approvers */
    approvalRulesByPolicyID: OnyxEntry<ApprovalRulesByPolicyIDDerivedValue>;
};

/**
 * Buckets every transaction by its report ID. Shared by every to-do consumer that needs per-report transactions.
 */
function buildTransactionsByReportID(allTransactions: OnyxCollection<Transaction>): Record<string, Transaction[]> {
    const transactionsByReportID: Record<string, Transaction[]> = {};
    if (!allTransactions) {
        return transactionsByReportID;
    }
    for (const transaction of Object.values(allTransactions)) {
        if (!transaction?.reportID) {
            continue;
        }
        (transactionsByReportID[transaction.reportID] ??= []).push(transaction);
    }
    return transactionsByReportID;
}

type TodoBucketContext = {
    /** The report's policy - drives every bucket's eligibility checks */
    policy: OnyxEntry<Policy>;

    /** The report's name-value pair (looked up by `chatReportID`) - feeds the submit/pay workflow checks */
    reportNameValuePair: OnyxEntry<ReportNameValuePairs>;

    /** The expense report's own name-value pair - the export predicate reads its archive flag, as the server does */
    expenseReportNameValuePair: OnyxEntry<ReportNameValuePairs>;

    /** The report's transactions - inspected for amount, reimbursability, and hold status */
    reportTransactions: Transaction[];

    /** The report's metadata - feeds the submit/approve predicates */
    reportMetadata: OnyxEntry<ReportMetadata>;

    /** Every report's actions - the export predicate reads the actions for this report from it */
    allReportActions: OnyxCollection<ReportActions>;

    /** Whether every transaction on the report is on hold - precomputed once so held reports are excluded from submit/approve/pay */
    allExpensesHeld: boolean;

    /** Whether the current user placed the hold on one of the report's expenses - keeps an all-held report in their approve/pay to-do */
    currentUserPlacedHold: boolean;

    /** The report owner's login, resolved from `ownerAccountID` - the submit predicate matches it against the submitter */
    ownerLogin: string | undefined;

    /** The current user's bank accounts - the pay predicate needs them to know whether the user can pay */
    bankAccountList: OnyxEntry<BankAccountList>;

    /** The current user's account ID - identifies whether the user owns/manages this report */
    currentUserAccountID: number;

    /** The current user's primary login - matched against policy roles (e.g. exporter, reimburser) */
    login: string;

    /** Whether the transaction collection has hydrated - an empty `reportTransactions` doesn't mean zero expenses until this is true */
    areTransactionsLoaded: boolean;

    /** The approval workflow rules of the report's workspace, keyed by rule Onyx key - the submit predicate uses them to resolve rule-based approvers */
    approvalRules: OnyxCollection<Rule>;

    /** The parent invoice room for invoice reports - identifies the individual or business receiver */
    chatReport: OnyxEntry<Report>;

    /** The receiver policy for business invoices - checks admin eligibility when Auth has not set isBillPayReport */
    invoiceReceiverPolicy: OnyxEntry<Policy>;

    /** The linked invoice report for a bill, used to match Auth's payable linked-invoice eligibility */
    linkedInvoice: OnyxEntry<Report>;

    /** The linked invoice report's name-value pairs, holding its reciprocal billID and archive state */
    linkedInvoiceNameValuePairs: OnyxEntry<ReportNameValuePairs>;

    /** The linked invoice report's policy, used to detect an archived invoice on an archived policy */
    linkedInvoicePolicy: OnyxEntry<Policy>;
};

type PayableBillTodoReportParams = {
    report: Report;
    policy: OnyxEntry<Policy>;
    login: string;
    billReportNameValuePairs?: OnyxEntry<ReportNameValuePairs>;
    linkedInvoice?: OnyxEntry<Report>;
    linkedInvoiceNameValuePairs?: OnyxEntry<ReportNameValuePairs>;
    linkedInvoicePolicy?: OnyxEntry<Policy>;
    shouldRequireDesignatedPayer?: boolean;
};

/** Returns whether a bill report belongs in the Ready to pay to-do bucket, matching Auth's action:pay bill eligibility. */
function isPayableBillTodoReport({
    report,
    policy,
    login,
    billReportNameValuePairs,
    linkedInvoice,
    linkedInvoiceNameValuePairs,
    linkedInvoicePolicy,
    shouldRequireDesignatedPayer = true,
}: PayableBillTodoReportParams): boolean {
    return (
        !isArchivedReport(billReportNameValuePairs) &&
        hasPayableLinkedInvoice({
            billReportID: report.reportID,
            billReportNameValuePairs,
            linkedInvoice,
            linkedInvoiceNameValuePairs,
            linkedInvoicePolicy,
        }) &&
        (!shouldRequireDesignatedPayer || isDesignatedBillPayer(policy, login)) &&
        canPayBill(report, policy, login, isReportWaitingOnBankAccount(billReportNameValuePairs))
    );
}

/**
 * Gathers everything the to-do predicates need to know about one report.
 */
function buildTodoBucketContext(
    report: Report,
    transactionsByReportID: Record<string, Transaction[]>,
    {
        allReports,
        allPolicies,
        allReportNameValuePairs,
        allReportActions,
        allReportMetadata,
        personalDetailsList,
        bankAccountList,
        currentUserAccountID,
        login,
        areTransactionsLoaded,
        approvalRulesByPolicyID,
    }: CreateTodosReportsAndTransactionsParams,
): TodoBucketContext {
    const reportTransactions = transactionsByReportID[report.reportID] ?? [];
    const allExpensesHeld = hasOnlyHeldExpenses(reportTransactions);
    const expenseReportNameValuePair = allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
    const invoiceRoomID = isInvoiceReport(report) ? (report.chatReportID ?? report.parentReportID) : undefined;
    const chatReport = invoiceRoomID ? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${invoiceRoomID}`] : undefined;
    const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
    const chatReportNameValuePairID = invoiceRoomID ?? report.chatReportID;
    const linkedInvoiceID = isBillReport(report) && expenseReportNameValuePair?.invoiceID ? String(expenseReportNameValuePair.invoiceID) : undefined;
    const linkedInvoice = linkedInvoiceID ? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${linkedInvoiceID}`] : undefined;
    const linkedInvoiceNameValuePairs = linkedInvoiceID ? allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${linkedInvoiceID}`] : undefined;
    const linkedInvoicePolicy = linkedInvoice?.policyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${linkedInvoice.policyID}`] : undefined;
    return {
        policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
        reportNameValuePair: allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${chatReportNameValuePairID}`],
        expenseReportNameValuePair,
        reportTransactions,
        reportMetadata: allReportMetadata?.[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`],
        allReportActions,
        allExpensesHeld,
        currentUserPlacedHold:
            allExpensesHeld &&
            didCurrentUserPlaceHoldOnReportExpense(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`], reportTransactions, currentUserAccountID),
        ownerLogin: getLoginByAccountID(report.ownerAccountID, personalDetailsList),
        bankAccountList,
        currentUserAccountID,
        login,
        areTransactionsLoaded,
        approvalRules: report.policyID ? approvalRulesByPolicyID?.[report.policyID] : undefined,
        chatReport,
        invoiceReceiverPolicy: invoiceReceiverPolicyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`] : undefined,
        linkedInvoice,
        linkedInvoiceNameValuePairs,
        linkedInvoicePolicy,
    };
}

/**
 * Single source of truth for whether a report belongs in a given to-do bucket. Both the all-buckets path
 * (`createTodosReportsAndTransactions`) and the single-bucket path (`getTodoReportsForSearchKey`) call this so
 * the classification rules can't drift between them.
 */
function reportMatchesTodoBucket(
    searchKey: SearchKey,
    report: Report,
    {
        policy,
        reportNameValuePair,
        expenseReportNameValuePair,
        reportTransactions,
        reportMetadata,
        allReportActions,
        allExpensesHeld,
        currentUserPlacedHold,
        ownerLogin,
        bankAccountList,
        currentUserAccountID,
        login,
        areTransactionsLoaded,
        approvalRules,
        chatReport,
        invoiceReceiverPolicy,
        linkedInvoice,
        linkedInvoiceNameValuePairs,
        linkedInvoicePolicy,
    }: TodoBucketContext,
): boolean {
    // The submit, approve, and pay buckets check the held expenses before their action check, because the context already holds those values, while the action checks loop over the expenses
    switch (searchKey) {
        case CONST.SEARCH.SEARCH_KEYS.SUBMIT:
            if (report.ownerAccountID !== currentUserAccountID || !canSubmitOwnReportOnPolicy(policy, login)) {
                return false;
            }

            // Empty drafts still belong in the Drafts tab so users can find and clean them up. Home excludes them from submission to-dos.
            // Gate on areTransactionsLoaded since unloaded transactions look identical to zero transactions.
            if (reportTransactions.length === 0) {
                return areTransactionsLoaded && isOpenReport(report) && isGroupPolicy(policy) && !isArchivedReport(reportNameValuePair);
            }

            // isSubmitAction also allows workflow approvers to submit on the owner's behalf; the to-do only nudges the owner.
            return !allExpensesHeld && isSubmitAction(report, reportTransactions, reportMetadata, ownerLogin, approvalRules, policy, undefined, login, currentUserAccountID);
        case CONST.SEARCH.SEARCH_KEYS.APPROVE:
            return (!allExpensesHeld || currentUserPlacedHold) && isApproveAction(report, reportTransactions, currentUserAccountID, reportMetadata, policy);
        case CONST.SEARCH.SEARCH_KEYS.PAY:
            return (
                (!allExpensesHeld || currentUserPlacedHold) &&
                isPrimaryPayAction({
                    report,
                    reportTransactions,
                    currentUserAccountID,
                    currentUserLogin: login,
                    bankAccountList,
                    policy,
                    reportNameValuePairs: reportNameValuePair,
                    // A failed export only demotes Pay to a secondary action on the report page. The report is still
                    // payable, so keep it in the pay to-do to match the server's action:pay results.
                    isSecondaryAction: true,
                    isWaitingOnBankAccount: isReportWaitingOnBankAccount(expenseReportNameValuePair),
                }) &&
                !isPayOptional(report, reportTransactions)
            );
        case CONST.SEARCH.SEARCH_KEYS.EXPORT: {
            const reportActions = Object.values(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`] ?? []);
            return isExportAction(report, login, policy, reportActions, {
                shouldAllowAdmin: false,
                reportNameValuePairs: expenseReportNameValuePair,
                reportTransactions,
                isWaitingOnBankAccount: isReportWaitingOnBankAccount(expenseReportNameValuePair),
            });
        }
        case CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE:
            return (
                isBillReport(report) &&
                !isArchivedReport(expenseReportNameValuePair) &&
                isApproverAllowedToApprove(policy, report.ownerAccountID === currentUserAccountID) &&
                canApproveBill(report, policy, reportMetadata, currentUserAccountID, reportTransactions)
            );
        case CONST.SEARCH.SEARCH_KEYS.BILLS_PAY:
            if (isInvoiceReport(report)) {
                return canPayStandaloneReceivedInvoice({
                    report,
                    currentUserAccountID,
                    chatReport,
                    invoiceReceiverPolicy,
                    chatReportNameValuePairs: reportNameValuePair,
                    invoiceReportNameValuePairs: expenseReportNameValuePair,
                });
            }
            return isPayableBillTodoReport({
                report,
                policy,
                login,
                billReportNameValuePairs: expenseReportNameValuePair,
                linkedInvoice,
                linkedInvoiceNameValuePairs,
                linkedInvoicePolicy,
            });
        default:
            return false;
    }
}

function isEligibleReportForTodoSearchKey(searchKey: SearchKey, report: Report): boolean {
    if (searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE) {
        return isBillReport(report);
    }
    if (searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY) {
        return isBillReport(report) || isInvoiceReport(report);
    }
    return report.type === CONST.REPORT.TYPE.EXPENSE;
}

/**
 * Classifies expense reports, bill reports, and standalone received invoices into the to-do buckets
 * (submit/approve/pay/export and billsApprove/billsPay) and indexes transactions by report ID.
 * Used by the on-demand to-do count hooks.
 */
function createTodosReportsAndTransactions(params: CreateTodosReportsAndTransactionsParams) {
    const {allReports, allTransactions} = params;
    const reportsToSubmit: Report[] = [];
    const reportsToApprove: Report[] = [];
    const reportsToPay: Report[] = [];
    const reportsToExport: Report[] = [];
    const billsToApprove: Report[] = [];
    const billsToPay: Report[] = [];
    const transactionsByReportID: Record<string, Transaction[]> = {};

    const reports = Object.values(allReports ?? {});
    if (reports.length === 0) {
        return {reportsToSubmit, reportsToApprove, reportsToPay, reportsToExport, billsToApprove, billsToPay, transactionsByReportID};
    }

    Object.assign(transactionsByReportID, buildTransactionsByReportID(allTransactions));

    for (const report of reports) {
        if (!report?.reportID) {
            continue;
        }
        if (isBillReport(report)) {
            const context = buildTodoBucketContext(report, transactionsByReportID, params);
            if (reportMatchesTodoBucket(CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, report, context)) {
                billsToApprove.push(report);
            }
            if (reportMatchesTodoBucket(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, report, context)) {
                billsToPay.push(report);
            }
            continue;
        }
        if (isInvoiceReport(report)) {
            const context = buildTodoBucketContext(report, transactionsByReportID, params);
            if (reportMatchesTodoBucket(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, report, context)) {
                billsToPay.push(report);
            }
            continue;
        }
        if (report.type !== CONST.REPORT.TYPE.EXPENSE) {
            continue;
        }
        const context = buildTodoBucketContext(report, transactionsByReportID, params);
        if (reportMatchesTodoBucket(CONST.SEARCH.SEARCH_KEYS.SUBMIT, report, context)) {
            reportsToSubmit.push(report);
        }
        if (reportMatchesTodoBucket(CONST.SEARCH.SEARCH_KEYS.APPROVE, report, context)) {
            reportsToApprove.push(report);
        }
        if (reportMatchesTodoBucket(CONST.SEARCH.SEARCH_KEYS.PAY, report, context)) {
            reportsToPay.push(report);
        }
        if (reportMatchesTodoBucket(CONST.SEARCH.SEARCH_KEYS.EXPORT, report, context)) {
            reportsToExport.push(report);
        }
    }

    return {reportsToSubmit, reportsToApprove, reportsToPay, reportsToExport, billsToApprove, billsToPay, transactionsByReportID};
}

type TodosReportsAndTransactions = ReturnType<typeof createTodosReportsAndTransactions>;

let lastTodosParams: CreateTodosReportsAndTransactionsParams | undefined;
let lastTodos: TodosReportsAndTransactions | undefined;

/** Whether every param is the same reference, which is what makes a classification result reusable. */
function areTodosParamsEqual(params: CreateTodosReportsAndTransactionsParams, otherParams: CreateTodosReportsAndTransactionsParams): boolean {
    const otherValues: Record<string, unknown> = otherParams;
    const paramEntries = Object.entries(params);
    return paramEntries.length === Object.keys(otherValues).length && paramEntries.every(([key, value]) => otherValues[key] === value);
}

/**
 * Returns the last result of `getTodosReportsAndTransactions` if every param is the same reference, without computing anything.
 */
function peekTodosReportsAndTransactions(params: CreateTodosReportsAndTransactionsParams): TodosReportsAndTransactions | undefined {
    if (lastTodos && lastTodosParams && areTodosParamsEqual(params, lastTodosParams)) {
        return lastTodos;
    }
    return undefined;
}

/**
 * Same as `createTodosReportsAndTransactions`, but returns the previous result while every param is the same reference,
 * so the to-do counts and the live to-do search share one classification pass per Onyx update.
 */
function getTodosReportsAndTransactions(params: CreateTodosReportsAndTransactionsParams): TodosReportsAndTransactions {
    const cachedTodos = peekTodosReportsAndTransactions(params);
    if (cachedTodos) {
        return cachedTodos;
    }
    lastTodos = createTodosReportsAndTransactions(params);
    lastTodosParams = params;
    return lastTodos;
}

/**
 * Classifies expense reports for a single to-do bucket only, running just that bucket's predicate.
 * Used where only one bucket is needed, so the other buckets aren't computed.
 */
function getTodoReportsForSearchKey(searchKey: SearchKey, params: CreateTodosReportsAndTransactionsParams) {
    const reports: Report[] = [];
    const transactionsByReportID = buildTransactionsByReportID(params.allTransactions);

    for (const report of Object.values(params.allReports ?? {})) {
        if (!report?.reportID || !isEligibleReportForTodoSearchKey(searchKey, report)) {
            continue;
        }
        const context = buildTodoBucketContext(report, transactionsByReportID, params);

        if (reportMatchesTodoBucket(searchKey, report, context)) {
            reports.push(report);
        }
    }

    return {reports, transactionsByReportID};
}

/** Home submission tasks require expenses, even though Spend keeps empty drafts discoverable. */
function isEmptySubmitReport(searchKey: SearchKey, reportID: string, transactionsByReportID: Record<string, Transaction[]>): boolean {
    return searchKey === CONST.SEARCH.SEARCH_KEYS.SUBMIT && (transactionsByReportID[reportID]?.length ?? 0) === 0;
}

/**
 * Keeps the reports from `reportIDs` that still belong in the `searchKey` to-do bucket, in the same order. Lets a
 * Home to-do review skip reports that left the row after it started, such as one another approver already approved.
 */
function filterReportIDsNeedingTodoAction(searchKey: SearchKey, reportIDs: string[], params: CreateTodosReportsAndTransactionsParams): string[] {
    const transactionsByReportID = buildTransactionsByReportID(params.allTransactions);
    return reportIDs.filter((reportID) => {
        const report = params.allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (!report?.reportID || !isEligibleReportForTodoSearchKey(searchKey, report)) {
            return false;
        }
        if (isEmptySubmitReport(searchKey, reportID, transactionsByReportID)) {
            return false;
        }
        return reportMatchesTodoBucket(searchKey, report, buildTodoBucketContext(report, transactionsByReportID, params));
    });
}

/**
 * Orders to-do reports the way their Spend search lists them by default: newest report first. Reports without a
 * creation date keep their place, as they do on Spend.
 */
function sortTodoReportsBySearchOrder(reports: Report[]): Report[] {
    return [...reports].sort((a, b) => {
        if (!a.created || !b.created || a.created === b.created) {
            return 0;
        }
        return a.created < b.created ? 1 : -1;
    });
}

export default createTodosReportsAndTransactions;
export {
    buildTransactionsByReportID,
    filterReportIDsNeedingTodoAction,
    getTodoReportsForSearchKey,
    getTodosReportsAndTransactions,
    isEmptySubmitReport,
    isPayableBillTodoReport,
    peekTodosReportsAndTransactions,
    areTodosParamsEqual,
    sortTodoReportsBySearchOrder,
};
export type {CreateTodosReportsAndTransactionsParams};
