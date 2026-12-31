import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import type {CardList, OriginalMessageIOU, Policy, PolicyCategories, Report, ReportAction, ReportLoadingState, Transaction, TransactionViolations} from '@src/types/onyx';
import type {Errors, TranslationKeyErrors} from '@src/types/onyx/OnyxCommon';
import type {ReceiptError, ReceiptErrors} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {getStableReportSelector} from '@selectors/Report';

import {isBillReport} from './BillUtils';
import {getCategoryGLCode, hasAnyCategoryGLCode} from './CategoryUtils';
import {getLatestErrorField, getLatestErrorMessageField, isReceiptError} from './ErrorUtils';
import {hasPendingSubmitWriteForReport} from './pendingSubmitWrite';
import {isPaidGroupPolicy} from './PolicyUtils';
import {getIOUActionsByTransactionID, getOriginalMessage, isDeletedAction, isDeletedParentAction, isMoneyRequestAction, isSentMoneyReportAction} from './ReportActionsUtils';
import {
    getMoneyRequestSpendBreakdown,
    getNonHeldAndFullAmount,
    getReimbursableTotal,
    hasHeldExpenses as hasHeldExpensesReportUtils,
    hasOnlyHeldExpenses as hasOnlyHeldExpensesReportUtils,
    hasOnlyNonReimbursableTransactions,
    hasUpdatedTotal,
    isInvoiceReport,
    isIOUReport,
    isMoneyRequestReport,
    isOneTransactionReport,
    isReportTransactionThread,
} from './ReportUtils';
import {getSupersededPendingCardTransactionIDs, getVisibleTransactionViolations, isTransactionPendingDelete} from './TransactionUtils';

/**
 * The key of a reject the backend recorded against an expense it has already moved. It reports those under the
 * expense's own `reject` field rather than the generic `errors`, and it is what disables the row.
 */
function getTransactionRejectErrorKey(transaction: OnyxEntry<Transaction>): string | undefined {
    return Object.keys(getLatestErrorField(transaction, 'reject')).at(0);
}

type ReportRowErrors<TTransaction extends Transaction> = {
    /** The error shown under the row, which the user can dismiss */
    transactionErrors: Errors | TranslationKeyErrors;

    /** The transaction the row renders, whose errors keep only what the error under the row doesn't already say */
    rowTransaction: TTransaction;

    /** Whether the error under the row is only the scan warning, so dismissing it must clear just that field */
    isDismissingScanErrorOnly: boolean;
};

/** Splits a report row's errors between the dismissible error under the row and the red text inside it, so neither repeats the other */
function getReportRowErrors<TTransaction extends Transaction>(transaction: TTransaction): ReportRowErrors<TTransaction> {
    // `Transaction.errors` also carries receipt errors, which are objects rendered by their own save/delete UI, so
    // keep only the plain message errors here.
    const messageErrorEntries = Object.entries(transaction.errors ?? {}).filter((entry): entry is [string, string | null] => typeof entry[1] === 'string' || entry[1] === null);
    const messageErrors: Errors = Object.fromEntries(messageErrorEntries);

    const rejectErrorKey = getTransactionRejectErrorKey(transaction);
    const rejectError: TranslationKeyErrors = rejectErrorKey ? {[rejectErrorKey]: {translationKey: 'iou.rejectReport.couldNotRejectExpense'}} : {};

    // A reject error is terminal for this row, so it replaces any other message rather than stacking with it.
    const latestMessageErrors = rejectErrorKey ? undefined : getLatestErrorMessageField({errors: messageErrors});

    // The server reports a SmartScan it could not start against the expense it just moved. It ranks below the
    // other messages because the expense itself moved fine and only its receipt was not scanned.
    const scanErrors = rejectErrorKey ? {} : getLatestErrorField(transaction, 'scan');
    const fallbackErrors: Errors | TranslationKeyErrors = rejectErrorKey ? rejectError : scanErrors;
    const hasLatestMessageErrors = Object.keys(latestMessageErrors ?? {}).length > 0;
    const transactionErrors: Errors | TranslationKeyErrors = hasLatestMessageErrors ? (latestMessageErrors ?? {}) : fallbackErrors;

    // When the row shows only the scan warning, dismissing it must clear just that field. A failed receipt replacement
    // keeps both the warning and its own Try again / Save, and clearing every error would drop that recovery UI.
    const isDismissingScanErrorOnly = !hasLatestMessageErrors && !rejectErrorKey && Object.keys(scanErrors).length > 0;
    const coveredErrorMessages = new Set(
        [...messageErrorEntries.map((entry) => entry[1]), ...Object.values(latestMessageErrors ?? {})]
            .filter((error): error is string => typeof error === 'string')
            .map((error) => error.trim())
            .filter(Boolean),
    );

    // The error row below owns transaction.errors messages, so the row's own red line keeps only receipt errors
    // whose message isn't already represented in messageErrors.
    const receiptErrors: ReceiptErrors = Object.fromEntries(
        Object.entries(transaction.errors ?? {}).filter((entry): entry is [string, ReceiptError] => {
            const errorValue: unknown = entry[1];
            if (!isReceiptError(errorValue)) {
                return false;
            }
            const receiptMessage = errorValue.message?.trim();
            return !receiptMessage || !coveredErrorMessages.has(receiptMessage);
        }),
    );
    const hasTransactionErrors = Object.keys(transactionErrors).length > 0;
    const rowTransaction = hasTransactionErrors && !rejectErrorKey ? {...transaction, errors: receiptErrors} : transaction;

    return {transactionErrors, rowTransaction, isDismissingScanErrorOnly};
}

/**
 * Whether a transaction's only error is a receipt scan that never started. The expense itself moved, so this message is
 * informational: it must not dim the row or be tracked as an expense-creation failure the way a real error is.
 */
function isTransactionShowingScanErrorOnly(transaction: OnyxEntry<Transaction>): boolean {
    if (isEmptyObject(transaction?.errorFields?.scan ?? {})) {
        return false;
    }
    return (
        isEmptyObject(transaction?.errors ?? {}) &&
        isEmptyObject(transaction?.errorFields?.route ?? {}) &&
        isEmptyObject(transaction?.errorFields?.waypoints ?? {}) &&
        isEmptyObject(transaction?.errorFields?.reject ?? {})
    );
}

/** Whether a row can be selected. A click, Select All and a shift+click range all use this, so they agree on which rows are selectable. */
function isSelectableReportTransaction(transaction: OnyxEntry<Transaction>): boolean {
    return !isTransactionPendingDelete(transaction) && !getTransactionRejectErrorKey(transaction);
}

/**
 * Whether every selectable transaction on the report is selected, which is when the report-level actions (Submit, Approve,
 * Pay) are offered. Only selectable rows count: an expense the backend refused to reject stays on the report until its error
 * is dismissed, and its checkbox is disabled, so counting it would hide those actions for good.
 */
function isEveryReportTransactionSelected(transactions: Transaction[], selectedTransactionIDs: string[]): boolean {
    if (selectedTransactionIDs.length === 0) {
        return false;
    }
    const selectedTransactionIDSet = new Set(selectedTransactionIDs);
    let hasSelectableTransaction = false;
    for (const transaction of transactions) {
        if (!isSelectableReportTransaction(transaction)) {
            continue;
        }
        if (!selectedTransactionIDSet.has(transaction.transactionID)) {
            return false;
        }
        hasSelectableTransaction = true;
    }
    return hasSelectableTransaction;
}

/** On a Submit workspace, Submit is blocked once this many of the report's expenses are selected */
const SUBMIT_POLICY_BLOCKING_SELECTION_COUNT = 2;

/**
 * Counts the selected expenses that are on this report, so an expense the report doesn't hold can't block Submit. It stops
 * at `limit`, since callers only need to know whether the count reaches it.
 */
function getSelectedReportTransactionCountUpTo(transactions: Transaction[], selectedTransactionIDs: string[], limit: number): number {
    if (selectedTransactionIDs.length === 0) {
        return 0;
    }
    const selectedTransactionIDSet = new Set(selectedTransactionIDs);
    let count = 0;
    for (const transaction of transactions) {
        if (count >= limit) {
            break;
        }
        if (selectedTransactionIDSet.has(transaction.transactionID)) {
            count++;
        }
    }
    return count;
}

function isBillableEnabledOnPolicy(policy: Policy | OnyxEntry<Policy> | undefined): boolean {
    return !!policy && isPaidGroupPolicy(policy) && policy.disabledFields?.defaultBillable !== true;
}

/**
 * In MoneyRequestReport we filter out some IOU action types, because expense/transaction data is displayed in a separate list
 * at the top
 */
const IOU_ACTIONS_TO_FILTER_OUT = new Set<OriginalMessageIOU['type']>([CONST.IOU.REPORT_ACTION_TYPE.CREATE, CONST.IOU.REPORT_ACTION_TYPE.TRACK]);

/**
 * Returns whether a specific action should be displayed in the feed/message list on MoneyRequestReportView.
 *
 * In MoneyRequestReport we filter out some action types, because expense/transaction data is displayed in a separate list
 * at the top the report, instead of in-between the rest of messages like in normal chat.
 * Because of that several action types are not relevant to this ReportView and should not be shown.
 */
function isActionVisibleOnMoneyRequestReport(action: ReportAction, shouldShowCreatedActions = false) {
    if (isMoneyRequestAction(action)) {
        const originalMessage = getOriginalMessage(action);
        return originalMessage ? !IOU_ACTIONS_TO_FILTER_OUT.has(originalMessage.type) : false;
    }
    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        return shouldShowCreatedActions;
    }

    return true;
}

/**
 * Returns a correct reportID for a given TransactionListItemType for navigation/displaying purposes.
 */
function getReportIDForTransaction(transactionItem: TransactionListItemType, IOUTransactionID?: string) {
    const isFromSelfDM = transactionItem.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const isFromOneTransactionReport = isOneTransactionReport(transactionItem.report);

    return (!isFromOneTransactionReport || isFromSelfDM) && IOUTransactionID ? IOUTransactionID : transactionItem.reportID;
}

/**
 * Filters all available transactions and returns the ones that belong to not removed action and not removed parent action.
 */
function getAllNonDeletedTransactions(transactions: OnyxCollection<Transaction>, reportActions: ReportAction[], isOffline = false, includeOrphanedTransactions = false) {
    const iouActionByTransactionID = getIOUActionsByTransactionID(reportActions);

    const nonDeletedTransactions = Object.values(transactions ?? {}).filter((transaction): transaction is Transaction => {
        if (!transaction) {
            return false;
        }

        if (transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            return true;
        }

        // A reject the server refused leaves the expense on the report with an error the user has to dismiss.
        if (!isEmptyObject(transaction.errorFields?.reject ?? {})) {
            return true;
        }

        const action = iouActionByTransactionID.get(transaction.transactionID);
        if (!action && includeOrphanedTransactions) {
            return true;
        }
        if (action?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && isOffline) {
            return true;
        }
        return !isDeletedParentAction(action) && (reportActions.length === 0 || !isDeletedAction(action));
    });

    // Hide a pending Expensify Card auth once its posted counterpart from the same auth chain is present, so a stale
    // pending row left in local Onyx after settlement does not render as a duplicate alongside the posted row.
    const supersededPendingCardTransactionIDs = getSupersededPendingCardTransactionIDs(nonDeletedTransactions);
    if (supersededPendingCardTransactionIDs.size === 0) {
        return nonDeletedTransactions;
    }
    return nonDeletedTransactions.filter((transaction) => !supersededPendingCardTransactionIDs.has(transaction.transactionID));
}

/**
 * Given a list of transaction, this function checks if a given report has exactly one transaction
 *
 * Note: this function may seem a bit trivial, but it's used as a guarantee that the same logic of checking for report
 * is used in context of Search and Inbox
 */
function isSingleTransactionReport(report: OnyxEntry<Report>, transactions: Transaction[]) {
    if (transactions.length !== 1) {
        return false;
    }

    return transactions.at(0)?.reportID === report?.reportID;
}

/**
 * Returns whether a "table" ReportView/MoneyRequestReportView should be used for the report.
 *
 * If report is a special "transaction thread" we want to use other Report views.
 * A single expense stays inline unless its report is eligible for the beta-gated table preference.
 */
function shouldDisplayReportTableView(report: OnyxEntry<Report>, transactions: Transaction[], shouldUseSingleExpenseTableView = false, reportActions: ReportAction[] = []) {
    return (
        !isReportTransactionThread(report) &&
        (!isSingleTransactionReport(report, transactions) || (shouldUseSingleExpenseTableView && canUseSingleExpenseTableView(report, transactions, reportActions)))
    );
}

/**
 * Invoices and sent-money reports keep their existing single-expense presentation. Moving a sent-money report to a
 * workspace turns it into an expense report but keeps its pay action, so only an IOU report counts as one.
 */
function canUseSingleExpenseTableView(report: OnyxEntry<Report>, transactions: Transaction[], reportActions: ReportAction[]) {
    return (
        isMoneyRequestReport(report) &&
        !isInvoiceReport(report) &&
        !isReportTransactionThread(report) &&
        isSingleTransactionReport(report, transactions) &&
        !(isIOUReport(report) && reportActions.some(isSentMoneyReportAction))
    );
}

/** Whether the server hasn't created the report yet or refused to create it, so no actions or transactions will load for it. */
function isLocalOnlyReport(report: OnyxEntry<Report>): boolean {
    return report?.pendingFields?.createReport === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD || !!report?.errorFields?.createReport;
}

function shouldWaitForTransactions(
    report: OnyxEntry<Report>,
    transactions: Transaction[] | undefined,
    reportLoadingState: OnyxEntry<ReportLoadingState>,
    isReportLoadPending: boolean,
    isOffline = false,
) {
    if (isOffline) {
        return false;
    }

    const isTransactionDataReady = transactions !== undefined;
    const isTransactionThreadView = isReportTransactionThread(report);
    // Scope the pending-submit-write check to *this* report so an unrelated submit flow that's
    // mid-submit doesn't make every empty money-request/invoice report look like it's loading.
    const hasPendingSubmitWrite = hasPendingSubmitWriteForReport(report?.reportID);
    const isStillLoadingData = transactions?.length === 0 && ((isReportLoadPending && !reportLoadingState?.hasOnceLoadedReportActions) || report?.total !== 0 || hasPendingSubmitWrite);
    return (isMoneyRequestReport(report) || isInvoiceReport(report)) && (!isTransactionDataReady || isStillLoadingData) && !isTransactionThreadView && !isLocalOnlyReport(report);
}

/**
 * Determines the total amount to be displayed based on the selected button type in the IOU Report Preview.
 *
 * @param report - Onyx report object
 * @param policy - Onyx policy object
 * @param reportPreviewAction - The action that will take place when button is clicked which determines how amounts are calculated and displayed.
 * @param transactions
 * @returns - The total amount to be formatted as a string. Returns an empty string if no amount is applicable.
 */
const getTotalAmountForIOUReportPreviewButton = (
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    reportPreviewAction: ValueOf<typeof CONST.REPORT.REPORT_PREVIEW_ACTIONS>,
    transactions: Transaction[],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
) => {
    // Bills are paid in full including held expenses, so use the bill's reimbursable total directly.
    if (reportPreviewAction === CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY && isBillReport(report)) {
        return convertToDisplayString(Math.abs(getReimbursableTotal(report)), report?.currency);
    }

    // Determine whether the non-held amount is appropriate to display for the PAY button.
    const {nonHeldAmount, hasValidNonHeldAmount} = getNonHeldAndFullAmount(report, reportPreviewAction === CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY, transactions, convertToDisplayString);
    const hasOnlyHeldExpenses = hasOnlyHeldExpensesReportUtils(transactions);
    const canAllowSettlement = hasUpdatedTotal(report, policy);

    // Split the total spend into different categories as needed.
    const {totalDisplaySpend, reimbursableSpend} = getMoneyRequestSpendBreakdown(report);

    if (reportPreviewAction === CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY) {
        // Return empty string if there are only held expenses which cannot be paid.
        if (hasOnlyHeldExpenses) {
            return '';
        }

        // For reports with only non-reimbursable expenses, show total display spend for Mark as paid.
        if (hasOnlyNonReimbursableTransactions(report?.reportID, transactions)) {
            return convertToDisplayString(totalDisplaySpend, report?.currency);
        }

        // We shouldn't display the nonHeldAmount as the default option if it's not valid since we cannot pay partially in this case
        if (hasHeldExpensesReportUtils(transactions) && canAllowSettlement && hasValidNonHeldAmount && !hasOnlyHeldExpenses) {
            return nonHeldAmount;
        }

        // Default to reimbursable spend for PAY button if above conditions are not met.
        return convertToDisplayString(reimbursableSpend, report?.currency);
    }

    // For all other cases, return the total display spend.
    return convertToDisplayString(totalDisplaySpend, report?.currency);
};

const EMPTY_VIOLATIONS: TransactionViolations = [];

/**
 * Returns the violations of a report row's transaction that the current user can see. Returns the stable
 * EMPTY_VIOLATIONS reference for the common no-violations case so the row's props stay referentially stable.
 */
function getVisibleReportRowViolations(
    transaction: Transaction,
    violations: OnyxEntry<TransactionViolations>,
    email: string,
    accountID: number,
    report: OnyxEntry<Report>,
    ownerLogin: string | undefined,
    policy: OnyxEntry<Policy>,
): TransactionViolations {
    if (!violations?.length) {
        return EMPTY_VIOLATIONS;
    }
    const visibleViolations = getVisibleTransactionViolations(transaction, violations, email, accountID, report, ownerLogin, policy);
    return visibleViolations.length === 0 ? EMPTY_VIOLATIONS : visibleViolations;
}

function getReportRowPolicy(policy: OnyxEntry<Policy>): OnyxEntry<Policy> {
    if (!policy) {
        return policy;
    }
    const {employeeList, lastModified, pendingFields, errors, errorFields, isLoading, ...rowPolicy} = policy;
    return rowPolicy;
}

function getReportRowPolicyCategories(policyCategories: OnyxEntry<PolicyCategories>, category: string | undefined): PolicyCategories | undefined {
    const rowCategory = category ? policyCategories?.[category] : undefined;
    const rowCategories = rowCategory && category ? {[category]: rowCategory} : undefined;
    if (hasAnyCategoryGLCode(rowCategories)) {
        return rowCategories;
    }

    // CategoryGLCodeCell stays editable only when the workspace has any GL code, so keep one GL-coded category even if the row's category has none.
    const glCodeCategory = Object.entries(policyCategories ?? {}).find(
        ([name, policyCategory]) =>
            !!policyCategory?.enabled && policyCategory.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !!getCategoryGLCode(policyCategories, name).trim(),
    );
    if (!glCodeCategory) {
        return rowCategories;
    }
    const [glCodeCategoryName, glCodePolicyCategory] = glCodeCategory;
    return {...rowCategories, [glCodeCategoryName]: glCodePolicyCategory};
}

function getReportRowReport(report: OnyxEntry<Report>): OnyxEntry<Report> {
    const stableReport = getStableReportSelector(report);
    if (!stableReport) {
        return stableReport;
    }
    const {unheldTotal, unheldNonReimbursableTotal, ...rowReport} = stableReport;
    return rowReport;
}

const EMPTY_CARDS: CardList = {};

function getReportRowCards(cards: OnyxEntry<CardList>, cardID: number | undefined): CardList {
    const card = cardID ? cards?.[cardID] : undefined;
    return card && cardID ? {[cardID]: card} : EMPTY_CARDS;
}

export type {ReportRowErrors};
export {
    EMPTY_VIOLATIONS,
    getReportRowCards,
    getReportRowPolicy,
    getReportRowPolicyCategories,
    getReportRowReport,
    getVisibleReportRowViolations,
    isActionVisibleOnMoneyRequestReport,
    getReportIDForTransaction,
    getTotalAmountForIOUReportPreviewButton,
    getAllNonDeletedTransactions,
    isSingleTransactionReport,
    shouldDisplayReportTableView,
    canUseSingleExpenseTableView,
    isLocalOnlyReport,
    shouldWaitForTransactions,
    isBillableEnabledOnPolicy,
    getReportRowErrors,
    isTransactionShowingScanErrorOnly,
    isSelectableReportTransaction,
    isEveryReportTransactionSelected,
    getSelectedReportTransactionCountUpTo,
    SUBMIT_POLICY_BLOCKING_SELECTION_COUNT,
};
