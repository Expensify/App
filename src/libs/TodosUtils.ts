import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, PersonalDetailsList, Policy, Report, ReportActions, ReportMetadata, ReportNameValuePairs, Rule, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {shallowEqual} from 'fast-equals';

import type {SearchKey} from './SearchKeyUtils';

import {getLoginByAccountID} from './PersonalDetailsUtils';
import {canSubmitOwnReportOnPolicy, isGroupPolicy} from './PolicyUtils';
import {isApproveAction, isExportAction, isPrimaryPayAction, isSubmitAction} from './ReportPrimaryActionUtils';
import {didCurrentUserPlaceHoldOnReportExpense, hasOnlyHeldExpenses, isArchivedReport, isOpenReport, isPayOptional} from './ReportUtils';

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

    /** Every approval workflow rule, keyed by rule Onyx key - the submit predicate uses them to resolve rule-based approvers */
    rules: OnyxCollection<Rule>;
};

let lastGroupedTransactions: OnyxCollection<Transaction>;
let lastTransactionsByReportID: Record<string, Transaction[]> = {};

/**
 * Buckets every transaction by its report ID. A report whose transactions are unchanged since the last call keeps the same array. Do not mutate the result.
 */
function buildTransactionsByReportID(allTransactions: OnyxCollection<Transaction>): Record<string, Transaction[]> {
    if (allTransactions === lastGroupedTransactions) {
        return lastTransactionsByReportID;
    }

    const transactionsByReportID: Record<string, Transaction[]> = {};
    for (const transaction of Object.values(allTransactions ?? {})) {
        if (!transaction?.reportID) {
            continue;
        }
        (transactionsByReportID[transaction.reportID] ??= []).push(transaction);
    }

    for (const reportID of Object.keys(transactionsByReportID)) {
        const reportTransactions = transactionsByReportID[reportID];
        const previousReportTransactions = lastTransactionsByReportID[reportID];
        if (previousReportTransactions?.length === reportTransactions.length && reportTransactions.every((transaction, index) => transaction === previousReportTransactions[index])) {
            transactionsByReportID[reportID] = previousReportTransactions;
        }
    }

    lastGroupedTransactions = allTransactions;
    lastTransactionsByReportID = transactionsByReportID;
    return transactionsByReportID;
}

type TodoBucketInputs = {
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

    /** The report's own actions - read by the export predicate and to find who placed a hold */
    reportActions: OnyxEntry<ReportActions>;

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

    /** Every approval workflow rule, keyed by rule Onyx key - the submit predicate uses them to resolve rule-based approvers */
    rules: OnyxCollection<Rule>;
};

type TodoBucketContext = TodoBucketInputs & {
    /** Whether every transaction on the report is on hold - precomputed once so held reports are excluded from submit/approve/pay */
    allExpensesHeld: boolean;

    /** Whether the current user placed the hold on one of the report's expenses - keeps an all-held report in their approve/pay to-do */
    currentUserPlacedHold: boolean;
};

const EMPTY_TRANSACTIONS: Transaction[] = [];

/**
 * Gathers everything the to-do predicates need to know about one expense report.
 */
function buildTodoBucketInputs(
    report: Report,
    transactionsByReportID: Record<string, Transaction[]>,
    {
        allPolicies,
        allReportNameValuePairs,
        allReportActions,
        allReportMetadata,
        personalDetailsList,
        bankAccountList,
        currentUserAccountID,
        login,
        areTransactionsLoaded,
        rules,
    }: CreateTodosReportsAndTransactionsParams,
): TodoBucketInputs {
    return {
        policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
        reportNameValuePair: allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.chatReportID}`],
        expenseReportNameValuePair: allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`],
        reportTransactions: transactionsByReportID[report.reportID] ?? EMPTY_TRANSACTIONS,
        reportMetadata: allReportMetadata?.[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`],
        reportActions: allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`],
        ownerLogin: getLoginByAccountID(report.ownerAccountID, personalDetailsList),
        bankAccountList,
        currentUserAccountID,
        login,
        areTransactionsLoaded,
        rules,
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
        reportActions,
        allExpensesHeld,
        currentUserPlacedHold,
        ownerLogin,
        bankAccountList,
        currentUserAccountID,
        login,
        areTransactionsLoaded,
        rules,
    }: TodoBucketContext,
): boolean {
    switch (searchKey) {
        case CONST.SEARCH.SEARCH_KEYS.SUBMIT:
            if (report.ownerAccountID !== currentUserAccountID || !canSubmitOwnReportOnPolicy(policy, login)) {
                return false;
            }

            // Empty drafts can't be submitted, but they still belong in the Drafts tab and to-do so users can find and clean them up.
            // Gate on areTransactionsLoaded since unloaded transactions look identical to zero transactions.
            if (reportTransactions.length === 0) {
                return areTransactionsLoaded && isOpenReport(report) && isGroupPolicy(policy) && !isArchivedReport(reportNameValuePair);
            }

            // isSubmitAction also allows workflow approvers to submit on the owner's behalf; the to-do only nudges the owner.
            return isSubmitAction(report, reportTransactions, reportMetadata, ownerLogin, rules, policy, undefined, login, currentUserAccountID) && !allExpensesHeld;
        case CONST.SEARCH.SEARCH_KEYS.APPROVE:
            return isApproveAction(report, reportTransactions, currentUserAccountID, reportMetadata, policy) && (!allExpensesHeld || currentUserPlacedHold);
        case CONST.SEARCH.SEARCH_KEYS.PAY:
            return (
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
                }) &&
                !isPayOptional(report, reportTransactions) &&
                (!allExpensesHeld || currentUserPlacedHold)
            );
        case CONST.SEARCH.SEARCH_KEYS.EXPORT:
            return isExportAction(report, login, policy, Object.values(reportActions ?? {}), {shouldAllowAdmin: false, reportNameValuePairs: expenseReportNameValuePair, reportTransactions});
        default:
            return false;
    }
}

type TodoClassification = {
    inputs: TodoBucketInputs;
    allExpensesHeld: boolean;
    currentUserPlacedHold: boolean;

    /** Hold creators are read from expense threads outside `inputs`, so an all-held report is only reused for this exact collection */
    reportActionsCollectionForHoldCheck: OnyxCollection<ReportActions>;

    /** Bucket answers, filled the first time each bucket is asked for so a single-bucket caller runs only its own predicate */
    matches: Map<SearchKey, boolean>;
};

/** The counts hook and the approvals-only hook classify the same report from different inputs */
const MAX_CLASSIFICATIONS_PER_REPORT = 2;

/** Each expense report's latest classifications, kept with the report object they were made from and the last full pass that saw it */
const classificationsByReportID = new Map<string, {report: Report; classifications: TodoClassification[]; pass?: number}>();

let classificationPass = 0;

/**
 * Returns the report's stored classification while its inputs are unchanged, or classifies it again. Only full passes over
 * every report give `pass`, so a check over a few reports doesn't cause the others to be dropped.
 */
function getTodoClassification(report: Report, inputs: TodoBucketInputs, allReportActions: OnyxCollection<ReportActions>, pass?: number): TodoClassification {
    const entry = classificationsByReportID.get(report.reportID);
    const classifications = entry?.report === report ? entry.classifications : [];
    if (entry && pass !== undefined) {
        entry.pass = pass;
    }
    const reusable = classifications.find(
        (classification) => shallowEqual(classification.inputs, inputs) && (!classification.allExpensesHeld || classification.reportActionsCollectionForHoldCheck === allReportActions),
    );
    if (reusable) {
        return reusable;
    }

    const allExpensesHeld = hasOnlyHeldExpenses(inputs.reportTransactions);
    const classification: TodoClassification = {
        inputs,
        allExpensesHeld,
        currentUserPlacedHold: allExpensesHeld && didCurrentUserPlaceHoldOnReportExpense(inputs.reportActions, inputs.reportTransactions, inputs.currentUserAccountID),
        reportActionsCollectionForHoldCheck: allExpensesHeld ? allReportActions : undefined,
        matches: new Map(),
    };
    classificationsByReportID.set(report.reportID, {report, classifications: [...classifications, classification].slice(-MAX_CLASSIFICATIONS_PER_REPORT), pass});
    return classification;
}

function isReportInTodoBucket(searchKey: SearchKey, report: Report, {inputs, allExpensesHeld, currentUserPlacedHold, matches}: TodoClassification): boolean {
    let isInBucket = matches.get(searchKey);
    if (isInBucket === undefined) {
        isInBucket = reportMatchesTodoBucket(searchKey, report, {...inputs, allExpensesHeld, currentUserPlacedHold});
        matches.set(searchKey, isInBucket);
    }
    return isInBucket;
}

function isClassifiableExpenseReport(report: OnyxEntry<Report>): report is Report {
    return !!report?.reportID && report.type === CONST.REPORT.TYPE.EXPENSE;
}

/**
 * Classifies every expense report in `allReports`, reusing each report's earlier classification while its inputs are the
 * same objects, then drops the classifications of reports that are gone or no longer expense reports.
 */
function forEachClassifiedExpenseReport(
    params: CreateTodosReportsAndTransactionsParams,
    onReport: (report: Report, classification: TodoClassification) => void,
): Record<string, Transaction[]> {
    const transactionsByReportID = buildTransactionsByReportID(params.allTransactions);
    const pass = ++classificationPass;

    for (const report of Object.values(params.allReports ?? {})) {
        if (!isClassifiableExpenseReport(report)) {
            continue;
        }
        onReport(report, getTodoClassification(report, buildTodoBucketInputs(report, transactionsByReportID, params), params.allReportActions, pass));
    }

    for (const [reportID, entry] of classificationsByReportID) {
        if (entry.pass !== pass) {
            classificationsByReportID.delete(reportID);
        }
    }

    return transactionsByReportID;
}

/**
 * Classifies every expense report into the four to-do buckets (submit/approve/pay/export) and indexes
 * transactions by report ID. Used by the on-demand to-do count hook.
 */
function createTodosReportsAndTransactions(params: CreateTodosReportsAndTransactionsParams) {
    const reportsToSubmit: Report[] = [];
    const reportsToApprove: Report[] = [];
    const reportsToPay: Report[] = [];
    const reportsToExport: Report[] = [];

    const transactionsByReportID = forEachClassifiedExpenseReport(params, (report, classification) => {
        if (isReportInTodoBucket(CONST.SEARCH.SEARCH_KEYS.SUBMIT, report, classification)) {
            reportsToSubmit.push(report);
        }
        if (isReportInTodoBucket(CONST.SEARCH.SEARCH_KEYS.APPROVE, report, classification)) {
            reportsToApprove.push(report);
        }
        if (isReportInTodoBucket(CONST.SEARCH.SEARCH_KEYS.PAY, report, classification)) {
            reportsToPay.push(report);
        }
        if (isReportInTodoBucket(CONST.SEARCH.SEARCH_KEYS.EXPORT, report, classification)) {
            reportsToExport.push(report);
        }
    });

    return {reportsToSubmit, reportsToApprove, reportsToPay, reportsToExport, transactionsByReportID};
}

type TodosReportsAndTransactions = ReturnType<typeof createTodosReportsAndTransactions>;

let lastTodosParams: CreateTodosReportsAndTransactionsParams | undefined;
let lastTodos: TodosReportsAndTransactions | undefined;

/**
 * Returns the last result of `getTodosReportsAndTransactions` if every param is the same reference, without computing anything.
 */
function peekTodosReportsAndTransactions(params: CreateTodosReportsAndTransactionsParams): TodosReportsAndTransactions | undefined {
    const previousParams: Record<string, unknown> | undefined = lastTodosParams;
    const paramEntries = Object.entries(params);
    if (lastTodos && previousParams && paramEntries.length === Object.keys(previousParams).length && paramEntries.every(([key, value]) => previousParams[key] === value)) {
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
    const transactionsByReportID = forEachClassifiedExpenseReport(params, (report, classification) => {
        if (!isReportInTodoBucket(searchKey, report, classification)) {
            return;
        }
        reports.push(report);
    });

    return {reports, transactionsByReportID};
}

/**
 * Keeps the reports from `reportIDs` that still belong in the `searchKey` to-do bucket, in the same order. Lets a
 * Home to-do review skip reports that left the row after it started, such as one another approver already approved.
 */
function filterReportIDsNeedingTodoAction(searchKey: SearchKey, reportIDs: string[], params: CreateTodosReportsAndTransactionsParams): string[] {
    const transactionsByReportID = buildTransactionsByReportID(params.allTransactions);
    return reportIDs.filter((reportID) => {
        const report = params.allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (!isClassifiableExpenseReport(report)) {
            return false;
        }
        const classification = getTodoClassification(report, buildTodoBucketInputs(report, transactionsByReportID, params), params.allReportActions);
        return isReportInTodoBucket(searchKey, report, classification);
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
    peekTodosReportsAndTransactions,
    sortTodoReportsBySearchOrder,
};
export type {CreateTodosReportsAndTransactionsParams};
