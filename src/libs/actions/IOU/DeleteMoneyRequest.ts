import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import type {WriteReadyBarrier} from '@libs/API';
import type {DeleteMoneyRequestParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {convertToDisplayStringEnLocale} from '@libs/CurrencyUtils';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {updateIOUOwnerAndTotal} from '@libs/IOUUtils';
import getCentralPaneReportID from '@libs/Navigation/helpers/getCentralPaneReportID';
import Navigation from '@libs/Navigation/Navigation';
import {getLastVisibleAction, getLastVisibleMessage, getReportActionMessage, isDeletedAction, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    getOutstandingChildRequest,
    getPersonalDetailsForAccountID,
    getReimbursableTotal,
    getUnheldReimbursableTotal,
    hasOutstandingChildRequest,
    isExpenseReport,
    isInvoiceReport,
    isReportTotalPending,
    navigateBackOnDeleteTransaction,
    updateOptimisticParentReportAction,
} from '@libs/ReportUtils';
import type {SearchGroupKey} from '@libs/SearchUIUtils';
import {getAmount, getCurrency, hasNonReimbursableTransactions as hasNonReimbursableTransactionsTransactionUtils, isOnHold} from '@libs/TransactionUtils';
import {removeTransactionFromDuplicateTransactionViolation} from '@libs/TransactionUtils/duplicates';

import {clearByKey as clearPdfByOnyxKey} from '@userActions/CachedPDFPaths';
import {clearAllRelatedReportActionErrors} from '@userActions/ClearReportActionErrors';
import type {ReportHierarchyInfo} from '@userActions/ClearReportActionErrors';
import {optimisticReportLastData, setDeleteTransactionNavigateBackUrl} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type ReportAction from '@src/types/onyx/ReportAction';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxInputValue, OnyxUpdate} from 'react-native-onyx';

import cloneDeep from 'lodash/cloneDeep';
import Onyx from 'react-native-onyx';

import {getAllReportActionsFromIOU, getAllTransactions} from '.';
import {getReportPreviewReportAction, maybeUpdateReportNameForFormulaTitle} from './MoneyRequestBuilder';
import {IMMEDIATE} from './resolveWriteBarrier';
import {getGroupPendingDeleteOnyxUpdate} from './SearchUpdate';

type PrepareToCleanUpMoneyRequestResult = {
    shouldDeleteTransactionThread: boolean;
    shouldDeleteIOUReport: boolean;
    updatedReportAction: Record<string, NullishDeep<OnyxTypes.ReportAction>>;
    updatedIOUReport: OnyxTypes.Report | undefined;
    updatedReportPreviewAction: Partial<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
    transactionThreadID: string | undefined;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    reportPreviewAction: OnyxInputValue<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
    iouReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    isTotalIndeterminate: boolean;
};

type DeleteMoneyRequestFunctionParams = {
    transactionID: string | undefined;
    reportAction: OnyxTypes.ReportAction | undefined;
    transactions: OnyxCollection<OnyxTypes.Transaction>;
    violations: OnyxCollection<OnyxTypes.TransactionViolations>;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    chatReport: OnyxEntry<OnyxTypes.Report>;
    isChatIOUReportArchived: boolean;
    isArchivedIOUReport: boolean;
    isSingleTransactionView?: boolean;
    transactionIDsPendingDeletion?: string[];
    selectedTransactionIDs?: string[];
    /** The grouped-search snapshot hash the delete was fired from. */
    searchHash?: number;

    /** The group row this transaction belongs to when the delete wipes that group out entirely. */
    fullyDeletedGroupKey?: SearchGroupKey;
    allTransactionViolationsParam: OnyxCollection<OnyxTypes.TransactionViolations>;
    currentUserAccountID: number;
    currentUserEmail: string;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    transactionThreadReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    chatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;

    /** RNVP of `iouReport`, needed to recalculate its title when the title is a formula. Falls back to the module-level Onyx cache when omitted */
    iouReportNameValuePairs?: OnyxEntry<OnyxTypes.ReportNameValuePairs>;

    /** Delays the write and its optimistic data until it settles. READs started meanwhile wait for the write. */
    writeBarrier?: WriteReadyBarrier;
};

type PrepareToCleanUpMoneyRequestParams = {
    transactionID: string;
    reportAction: OnyxTypes.ReportAction | undefined;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    chatReport: OnyxEntry<OnyxTypes.Report>;
    isChatReportArchived: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    shouldRemoveIOUTransactionID?: boolean;
    transactionIDsPendingDeletion?: string[];
    selectedTransactionIDs?: string[];
    policy?: OnyxEntry<OnyxTypes.Policy>;
    currentUserAccountID: number;
    chatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;

    /** RNVP of `iouReport`, needed to recalculate its title when the title is a formula. Falls back to the module-level Onyx cache when omitted */
    iouReportNameValuePairs?: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

/** Builds the Onyx surface a delete needs to touch: updated report + preview action, thread/report deletion flags, sticky-total marker. */
function prepareToCleanUpMoneyRequest({
    transactionID,
    reportAction,
    transactionThreadReport,
    iouReport,
    iouReportTransactions,
    chatReport,
    isChatReportArchived,
    getCurrencyDecimals,
    shouldRemoveIOUTransactionID = true,
    transactionIDsPendingDeletion,
    selectedTransactionIDs,
    policy,
    currentUserAccountID,
    chatReportActions,
    iouReportNameValuePairs,
}: PrepareToCleanUpMoneyRequestParams): PrepareToCleanUpMoneyRequestResult {
    const allTransactions = getAllTransactions();
    const allReportActions = getAllReportActionsFromIOU();

    // STEP 1: Get all collections we're updating
    const iouReportID = iouReport?.reportID;
    const reportPreviewAction = getReportPreviewReportAction(iouReport?.chatReportID, iouReport?.reportID, chatReportActions);
    const transaction = allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
    const isTransactionOnHold = isOnHold(transaction);

    // STEP 2: Decide if we need to:
    // 1. Delete the transactionThread - delete if there are no visible comments in the thread
    // 2. Update the moneyRequestPreview to show [Deleted expense] - update if the transactionThread exists AND it isn't being deleted
    // The current state is that we want to get rid of the [Deleted expense] breadcrumb,
    // so we never want to display it if transactionThreadID is present.
    const shouldDeleteTransactionThread = !!transactionThreadReport?.reportID;

    // STEP 3: Update the IOU reportAction and decide if the iouReport should be deleted. We delete the iouReport if there are no visible comments left in the report.
    const updatedReportAction = (
        reportAction
            ? {
                  [reportAction.reportActionID]: {
                      pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                      previousMessage: reportAction.message,
                      message: [
                          {
                              type: 'COMMENT',
                              html: '',
                              text: '',
                              isEdited: true,
                              isDeletedParentAction: shouldDeleteTransactionThread,
                          },
                      ],
                      originalMessage: {
                          IOUTransactionID: shouldRemoveIOUTransactionID ? null : transactionID,
                      },
                      errors: null,
                  },
              }
            : {}
    ) as Record<string, NullishDeep<OnyxTypes.ReportAction>>;

    let canUserPerformWriteAction = true;
    if (chatReport) {
        canUserPerformWriteAction = !!canUserPerformWriteActionReportUtils(chatReport, isChatReportArchived);
    }
    // If we are deleting the last transaction on a report, then delete the report too
    // Bulk delete calls this once per transaction with a growing pending list, so look the IDs up in a Set
    const transactionIDsPendingDeletionSet = transactionIDsPendingDeletion ? new Set(transactionIDsPendingDeletion) : undefined;
    const shouldDeleteIOUReport = iouReportTransactions.filter((trans) => !transactionIDsPendingDeletionSet?.has(trans.transactionID)).length === 1;

    const iouReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`];
    if (shouldDeleteIOUReport) {
        for (const [reportActionID, reportActionData] of Object.entries(iouReportActions ?? {})) {
            if (
                reportAction?.reportActionID === reportActionID ||
                reportActionData.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ||
                reportActionData.actionName === 'CREATED' ||
                !reportActionData.message ||
                isDeletedAction(reportActionData)
            ) {
                continue;
            }

            updatedReportAction[reportActionID] = {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                previousMessage: reportAction?.message,
                message: [
                    {
                        type: 'COMMENT',
                        html: '',
                        text: '',
                        isEdited: true,
                    },
                ],
                errors: null,
            };
        }
    }
    // STEP 4: Update the iouReport and reportPreview with new totals and messages if it wasn't deleted
    let updatedIOUReport;
    const currency = getCurrency(transaction);
    const updatedReportPreviewAction: Partial<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>> = cloneDeep(reportPreviewAction ?? {});
    updatedReportPreviewAction.pendingAction = shouldDeleteIOUReport ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;

    const transactionPendingDelete = transactionIDsPendingDeletion?.map((id) => allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]);
    const selectedTransactions = selectedTransactionIDs?.map((id) => allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]);
    const canEditTotal = !selectedTransactions?.some((trans) => getCurrency(trans) !== iouReport?.currency);
    // Invoice reports store their totals expense-style (see MoneyRequestBuilder/UpdateMoneyRequest), so they must take
    // the same sign math as expense reports here; otherwise the optimistic invoice total/preview would use IOU-style signs.
    const isExpenseReportType = isExpenseReport(iouReport) || isInvoiceReport(iouReport);
    const amountDiff = getAmount(transaction, isExpenseReportType) + (transactionPendingDelete?.reduce((prev, curr) => prev + getAmount(curr, isExpenseReportType), 0) ?? 0);
    const unheldAmountDiff =
        getAmount(transaction, isExpenseReportType) + (transactionPendingDelete?.reduce((prev, curr) => prev + (!isOnHold(curr) ? getAmount(curr, isExpenseReportType) : 0), 0) ?? 0);

    const wasAlreadyIndeterminate = isReportTotalPending(iouReport);
    let didUpdateOptimisticTotal = false;

    if (iouReport && isExpenseReportType) {
        // Capture previous fresh reimbursable totals before mutating, so the diffs apply whether or
        // not the iouReport already had reimbursableTotal/unheldReimbursableTotal populated locally.
        const previousReimbursableTotal = getReimbursableTotal(iouReport);
        const previousUnheldReimbursableTotal = getUnheldReimbursableTotal(iouReport);
        updatedIOUReport = {...iouReport};

        if (typeof updatedIOUReport.total === 'number' && currency === iouReport?.currency && canEditTotal) {
            didUpdateOptimisticTotal = true;
            // Because of the Expense reports are stored as negative values, we add the total from the amount
            updatedIOUReport.total += amountDiff;

            if (!transaction?.reimbursable && typeof updatedIOUReport.nonReimbursableTotal === 'number') {
                const nonReimbursableAmountDiff =
                    getAmount(transaction, true) + (transactionPendingDelete?.reduce((prev, curr) => prev + (!curr?.reimbursable ? getAmount(curr, true) : 0), 0) ?? 0);
                updatedIOUReport.nonReimbursableTotal += nonReimbursableAmountDiff;
            }

            if (transaction?.reimbursable) {
                const reimbursableAmountDiff =
                    getAmount(transaction, true) + (transactionPendingDelete?.reduce((prev, curr) => prev + (curr?.reimbursable ? getAmount(curr, true) : 0), 0) ?? 0);
                updatedIOUReport.reimbursableTotal = previousReimbursableTotal + reimbursableAmountDiff;
            }

            if (!isTransactionOnHold) {
                if (typeof updatedIOUReport.unheldTotal === 'number') {
                    updatedIOUReport.unheldTotal += unheldAmountDiff;
                }

                if (!transaction?.reimbursable && typeof updatedIOUReport.unheldNonReimbursableTotal === 'number') {
                    const unheldNonReimbursableAmountDiff =
                        getAmount(transaction, true) +
                        (transactionPendingDelete?.reduce((prev, curr) => prev + (!isOnHold(curr) && !curr?.reimbursable ? getAmount(curr, true) : 0), 0) ?? 0);
                    updatedIOUReport.unheldNonReimbursableTotal += unheldNonReimbursableAmountDiff;
                }

                if (transaction?.reimbursable) {
                    const unheldReimbursableAmountDiff =
                        getAmount(transaction, true) + (transactionPendingDelete?.reduce((prev, curr) => prev + (!isOnHold(curr) && curr?.reimbursable ? getAmount(curr, true) : 0), 0) ?? 0);
                    updatedIOUReport.unheldReimbursableTotal = previousUnheldReimbursableTotal + unheldReimbursableAmountDiff;
                }
            }
        }
    } else if (iouReport && !canEditTotal) {
        updatedIOUReport = {...iouReport};
    } else {
        // Without an IOU action, treat the report owner as the requester
        const actorAccountID = reportAction ? reportAction.actorAccountID : iouReport?.ownerAccountID;
        updatedIOUReport = updateIOUOwnerAndTotal(iouReport, actorAccountID ?? CONST.DEFAULT_NUMBER_ID, amountDiff, currency, true, false, isTransactionOnHold, unheldAmountDiff);
        // Match `updateIOUOwnerAndTotal`'s early-return guard so future refactors of that helper don't silently flip this flag.
        didUpdateOptimisticTotal = !!iouReport && currency === iouReport.currency;
    }

    if (updatedIOUReport) {
        const lastVisibleAction = getLastVisibleAction(iouReport?.reportID, canUserPerformWriteAction, updatedReportAction, undefined, undefined, currentUserAccountID);
        const iouReportLastMessageText = getLastVisibleMessage(iouReport?.reportID, canUserPerformWriteAction, updatedReportAction).lastMessageText;
        updatedIOUReport.lastMessageText = iouReportLastMessageText;
        updatedIOUReport.lastVisibleActionCreated = lastVisibleAction?.created;

        // Overlay pending-DELETE transactions so the Formula engine excludes them from date-derived parts.
        if (!shouldDeleteIOUReport && transaction?.transactionID && policy && didUpdateOptimisticTotal && !wasAlreadyIndeterminate) {
            const overlay: Record<string, OnyxTypes.Transaction> = {[transaction.transactionID]: {...transaction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}};
            // Prior-iteration transactions are re-stamped explicitly because the Onyx module cache these come
            // from doesn't observe iter N's `Onyx.merge` until the next microtask — mid-bulk-loop it's stale.
            for (const priorTxn of transactionPendingDelete ?? []) {
                if (priorTxn?.transactionID) {
                    overlay[priorTxn.transactionID] = {...priorTxn, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
                }
            }
            updatedIOUReport = maybeUpdateReportNameForFormulaTitle(updatedIOUReport, policy, getCurrencyDecimals, overlay, iouReportNameValuePairs);
        }
    }

    const isTotalIndeterminate = wasAlreadyIndeterminate || !didUpdateOptimisticTotal;

    const hasNonReimbursableTransactions = hasNonReimbursableTransactionsTransactionUtils(iouReportTransactions);
    const previewAmount = getReimbursableTotal(updatedIOUReport) + (updatedIOUReport?.nonReimbursableTotal ?? 0);
    // This message is stored on the report preview action, so it is built with hardcoded English strings
    // and en-locale amount formatting regardless of the viewer's locale (same convention as
    // getReportPreviewReportActionMessage). Keep in sync with iou.payerSpentAmount / iou.payerOwesAmount in en.ts.
    const formattedPreviewAmount = convertToDisplayStringEnLocale(previewAmount, updatedIOUReport?.currency, getCurrencyDecimals);
    const payerText = getPersonalDetailsForAccountID(updatedIOUReport?.managerID ?? CONST.DEFAULT_NUMBER_ID).login ?? '';
    const messageText = hasNonReimbursableTransactions ? `${payerText} spent ${formattedPreviewAmount}` : `${payerText} owes ${formattedPreviewAmount}`;

    if (getReportActionMessage(updatedReportPreviewAction)) {
        if (Array.isArray(updatedReportPreviewAction?.message)) {
            const message = updatedReportPreviewAction.message.at(0);
            if (message) {
                message.text = messageText;
                message.html = messageText;
                message.deleted = shouldDeleteIOUReport ? DateUtils.getDBTime() : '';
            }
        } else if (!Array.isArray(updatedReportPreviewAction.message) && updatedReportPreviewAction.message) {
            updatedReportPreviewAction.message.text = messageText;
            updatedReportPreviewAction.message.deleted = shouldDeleteIOUReport ? DateUtils.getDBTime() : '';
        }
    }

    if (updatedReportPreviewAction && reportPreviewAction?.childMoneyRequestCount && reportPreviewAction?.childMoneyRequestCount > 0) {
        updatedReportPreviewAction.childMoneyRequestCount = reportPreviewAction.childMoneyRequestCount - 1;
    }

    return {
        shouldDeleteTransactionThread,
        shouldDeleteIOUReport,
        updatedReportAction,
        updatedIOUReport,
        updatedReportPreviewAction,
        transactionThreadID: transactionThreadReport?.reportID,
        transactionThreadReport,
        transaction,
        reportPreviewAction,
        iouReportActions,
        isTotalIndeterminate,
    };
}

type GetNavigationUrlOnMoneyRequestDeleteParams = {
    transactionID: string | undefined;
    reportAction: OnyxTypes.ReportAction | undefined;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    chatReport: OnyxEntry<OnyxTypes.Report>;
    isChatReportArchived: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    currentUserAccountID: number;
    isSingleTransactionView?: boolean;
    chatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;
};

/**
 * Calculate the URL to navigate to after a money request deletion
 * @returns The URL to navigate to
 */
function getNavigationUrlOnMoneyRequestDelete({
    transactionID,
    reportAction,
    transactionThreadReport,
    iouReport,
    iouReportTransactions,
    chatReport,
    isChatReportArchived,
    getCurrencyDecimals,
    currentUserAccountID,
    isSingleTransactionView = false,
    chatReportActions,
}: GetNavigationUrlOnMoneyRequestDeleteParams): Route | undefined {
    if (!transactionID) {
        return undefined;
    }
    const {shouldDeleteTransactionThread, shouldDeleteIOUReport} = prepareToCleanUpMoneyRequest({
        transactionID,
        reportAction,
        transactionThreadReport,
        iouReport,
        iouReportTransactions,
        chatReport,
        isChatReportArchived,
        getCurrencyDecimals,
        currentUserAccountID,
        chatReportActions,
    });

    // Determine which report to navigate back to
    if (iouReport && isSingleTransactionView && shouldDeleteTransactionThread && !shouldDeleteIOUReport) {
        return ROUTES.REPORT_WITH_ID.getRoute(iouReport.reportID);
    }

    if (iouReport?.chatReportID && shouldDeleteIOUReport) {
        return ROUTES.REPORT_WITH_ID.getRoute(iouReport.chatReportID);
    }

    return undefined;
}

/**
 * Deleting the last expense of a report also deletes the report. When that report is the screen under the opened
 * expense, going back to it would show the "Not here" page, so this closes the super wide RHP that shows it, or goes
 * to its chat when it is in the central pane. Returns whether it navigated.
 */
function navigateAwayFromDeletedLastExpenseReport(iouReport: OnyxEntry<OnyxTypes.Report>, iouReportTransactions: OnyxTypes.Transaction[]): boolean {
    const reportID = iouReport?.reportID;
    const chatReportID = iouReport?.chatReportID;
    if (!reportID || !chatReportID || iouReportTransactions.length !== 1) {
        return false;
    }

    if (Navigation.getTopmostSuperWideRHPReportID() === reportID) {
        Navigation.dismissModal();
        return true;
    }
    // A report left open on an inactive Inbox tab is not the screen under the expense, so only the active tab counts
    if (getCentralPaneReportID() === reportID) {
        const chatRoute = ROUTES.REPORT_WITH_ID.getRoute(chatReportID);
        setDeleteTransactionNavigateBackUrl(chatRoute);
        navigateBackOnDeleteTransaction(chatRoute);
        return true;
    }
    return false;
}

/**
 * Performs a local-only cleanup of a money request: nulls the transaction and its violations from Onyx,
 * updates (or deletes) the IOU report and report actions, and clears outstanding flags on the chat.
 *
 * Use this when the optimistic state needs to be torn down without going through the full server-backed
 * `deleteMoneyRequest()` flow — for example when the user dismisses a failed-upload receipt that wasn't
 * confirmed server-side, or when an optimistic transaction needs to be reverted without telling the
 * server to delete a resource. For deleting a confirmed server-side expense, use `deleteMoneyRequest()`
 * instead.
 *
 * @param transactionID  - The transactionID of IOU
 * @param reportAction - The reportAction of the transaction in the IOU report
 * @param isSingleTransactionView - whether we are in the transaction thread report
 * @return the url to navigate back once the money request is deleted
 */
type CleanUpMoneyRequestParams = {
    transactionID: string;
    currentUserAccountID: number;
    reportAction: OnyxTypes.ReportAction;
    reportID: string;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    chatReport: OnyxEntry<OnyxTypes.Report>;
    isChatIOUReportArchived: boolean | undefined;
    originalReportID: string | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    isOffline: boolean;
    isSingleTransactionView?: boolean;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    parentHierarchicalReports: OnyxCollection<ReportHierarchyInfo>;
    relatedReportActions: OnyxCollection<OnyxTypes.ReportActions>;
    chatReportActions?: OnyxEntry<OnyxTypes.ReportActions>;

    /** RNVP of `iouReport`, needed to recalculate its title when the title is a formula */
    iouReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

function cleanUpMoneyRequest({
    transactionID,
    currentUserAccountID,
    reportAction,
    reportID,
    transactionThreadReport,
    iouReport,
    iouReportTransactions,
    chatReport,
    isChatIOUReportArchived,
    originalReportID,
    getCurrencyDecimals,
    isOffline,
    isSingleTransactionView = false,
    policy,
    parentHierarchicalReports,
    relatedReportActions,
    chatReportActions,
    iouReportNameValuePairs,
}: CleanUpMoneyRequestParams) {
    const {shouldDeleteTransactionThread, shouldDeleteIOUReport, updatedReportAction, updatedIOUReport, updatedReportPreviewAction, transactionThreadID, reportPreviewAction} =
        prepareToCleanUpMoneyRequest({
            transactionID,
            reportAction,
            transactionThreadReport,
            iouReport,
            iouReportTransactions,
            chatReport,
            isChatReportArchived: isChatIOUReportArchived,
            getCurrencyDecimals,
            shouldRemoveIOUTransactionID: false,
            policy,
            currentUserAccountID,
            chatReportActions,
            iouReportNameValuePairs,
        });

    const urlToNavigateBack = getNavigationUrlOnMoneyRequestDelete({
        transactionID,
        reportAction,
        transactionThreadReport,
        iouReport,
        iouReportTransactions,
        chatReport,
        isChatReportArchived: isChatIOUReportArchived,
        getCurrencyDecimals,
        currentUserAccountID,
        isSingleTransactionView,
        chatReportActions,
    });
    // build Onyx data

    // Onyx operations to delete the transaction, update the IOU report action and chat report action
    const reportActionsOnyxUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const onyxUpdates: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT>
    > = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: null,
        },
    ];
    if (shouldDeleteIOUReport) {
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: {
                [reportAction.reportActionID]: shouldDeleteIOUReport
                    ? null
                    : {
                          pendingAction: null,
                      },
            },
        });
    } else {
        reportActionsOnyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: {
                [reportAction.reportActionID]: shouldDeleteIOUReport
                    ? null
                    : {
                          pendingAction: null,
                      },
            },
        });
    }

    if (reportPreviewAction?.reportActionID) {
        reportActionsOnyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [reportPreviewAction.reportActionID]: {
                    ...updatedReportPreviewAction,
                    pendingAction: null,
                    errors: null,
                },
            },
        });
    }

    // added the operation to delete associated transaction violations
    onyxUpdates.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
        value: null,
    });

    // added the operation to delete transaction thread
    if (shouldDeleteTransactionThread) {
        onyxUpdates.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`,
                value: null,
            },
        );
    }

    if (shouldDeleteIOUReport) {
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: updatedReportAction,
        });
    } else {
        // added operations to update IOU report and chat report
        reportActionsOnyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: updatedReportAction,
        });
    }

    if (updatedIOUReport) {
        if (iouReport?.reportID) {
            onyxUpdates.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                value: updatedIOUReport,
            });
        }
        if (chatReport?.reportID) {
            onyxUpdates.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                value: getOutstandingChildRequest(updatedIOUReport),
            });
        }
    }

    if (!shouldDeleteIOUReport && updatedReportPreviewAction.childMoneyRequestCount === 0) {
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
            value: {
                hasOutstandingChildRequest: false,
            },
        });
    }

    if (shouldDeleteIOUReport) {
        let canUserPerformWriteAction = true;
        if (chatReport) {
            canUserPerformWriteAction = !!canUserPerformWriteActionReportUtils(chatReport, isChatIOUReportArchived);
        }

        const lastMessageText = getLastVisibleMessage(
            iouReport?.chatReportID,
            canUserPerformWriteAction,
            reportPreviewAction?.reportActionID ? {[reportPreviewAction.reportActionID]: null} : {},
            undefined,
            undefined,
            currentUserAccountID,
        )?.lastMessageText;
        const lastVisibleActionCreated = getLastVisibleAction(
            iouReport?.chatReportID,
            canUserPerformWriteAction,
            reportPreviewAction?.reportActionID ? {[reportPreviewAction.reportActionID]: null} : {},
            undefined,
            undefined,
            currentUserAccountID,
        )?.created;

        onyxUpdates.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
                value: {
                    hasOutstandingChildRequest: false,
                    iouReportID: null,
                    lastMessageText,
                    lastVisibleActionCreated,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                value: null,
            },
        );
    }

    if (!shouldDeleteIOUReport) {
        clearAllRelatedReportActionErrors({reportID, reportAction, originalReportID, isOffline, reports: parentHierarchicalReports, reportActions: relatedReportActions});
    }

    // First, update the reportActions to ensure related actions are not displayed.
    Onyx.update(reportActionsOnyxUpdates).then(() => {
        Navigation.goBack(urlToNavigateBack, {
            afterTransition: () => {
                if (shouldDeleteIOUReport) {
                    clearAllRelatedReportActionErrors({reportID, reportAction, originalReportID, isOffline, reports: parentHierarchicalReports, reportActions: relatedReportActions});
                }
                Onyx.update(onyxUpdates);
            },
        });
    });
}

/**
 * @param transactionThreadID - The transaction thread reportID of the transaction
 * @param shouldDeleteTransactionThread - Flag indicating whether the transactionThread should be optimistically deleted
 * @param reportAction - The IOU action of the transaction
 * @return Returns Onyx data including information about deleting the transactionThread and updating the child comment count for the preview report action
 */
function getCleanUpTransactionThreadReportOnyxData({
    transactionThreadID,
    shouldDeleteTransactionThread,
    reportAction,
    isChatIOUReportArchived,
    updatedReportPreviewAction,
    shouldAddUpdatedReportPreviewActionToOnyxData = true,
    currentUserAccountID,
    transactionThread: transactionThreadParam,
    iouReport,
    isArchivedIOUReport,
    chatReport,
    transactionThreadReportActionsParam,
}: {
    transactionThreadID?: string;
    shouldDeleteTransactionThread: boolean;
    isChatIOUReportArchived?: boolean;
    updatedReportPreviewAction?: ReportAction;
    shouldAddUpdatedReportPreviewActionToOnyxData?: boolean;
    currentUserAccountID: number;
    transactionThread?: OnyxEntry<OnyxTypes.Report>;
    transactionThreadReportActionsParam?: OnyxEntry<OnyxTypes.ReportActions>;
} &
    // IouReport, chatReport and isArchivedIOUReport are required when reportAction is passed. As reportAction can be optional, this union gives better type check
    (
        | {
              reportAction: ReportAction;
              iouReport: OnyxEntry<OnyxTypes.Report>;
              chatReport: OnyxEntry<OnyxTypes.Report>;
              isArchivedIOUReport: boolean;
          }
        | {
              reportAction?: undefined;
              iouReport?: OnyxEntry<OnyxTypes.Report>;
              chatReport?: OnyxEntry<OnyxTypes.Report>;
              isArchivedIOUReport?: boolean;
          }
    )) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];

    if (shouldDeleteTransactionThread) {
        let transactionThread = null;
        let transactionThreadReportActions = null;
        if (transactionThreadID) {
            transactionThread = transactionThreadParam ?? null;
            transactionThreadReportActions = transactionThreadReportActionsParam ?? null;
        }

        optimisticData.push(
            // Use merge instead of set to avoid deleting the report too quickly, which could cause a brief "not found" page to appear.
            // The remaining parts of the report object will be removed after the API call is successful.
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadID}`,
                value: {
                    reportID: null,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                    participants: {
                        [currentUserAccountID]: {
                            notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                        },
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`,
                value: null,
            },
        );
        if (transactionThread) {
            successData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadID}`,
                value: null,
            });
        }
        failureData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadID}`,
                value: transactionThread ?? null,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`,
                value: transactionThreadReportActions,
            },
        );
    }

    // Update the child comment visible count for reportPreviewAction.
    const iouReportID = isMoneyRequestAction(reportAction) ? reportAction?.reportID : undefined;
    const originalReportPreviewAction = getReportPreviewReportAction(chatReport?.reportID, iouReport?.reportID) ?? undefined;
    let reportPreviewAction = updatedReportPreviewAction ?? originalReportPreviewAction;
    if (
        originalReportPreviewAction?.reportActionID &&
        reportPreviewAction?.reportActionID &&
        reportPreviewAction?.childVisibleActionCount &&
        reportPreviewAction?.childVisibleActionCount > 0 &&
        reportAction?.childVisibleActionCount &&
        reportAction?.childVisibleActionCount > 0
    ) {
        let canUserPerformWriteAction = true;
        if (chatReport) {
            canUserPerformWriteAction = !!canUserPerformWriteActionReportUtils(chatReport, isChatIOUReportArchived ?? isArchivedIOUReport);
        }
        const lastVisibleAction = getLastVisibleAction(iouReportID, canUserPerformWriteAction, {}, undefined, undefined, currentUserAccountID);

        const {childVisibleActionCount, childCommenterCount, childLastVisibleActionCreated, childOldestFourAccountIDs} = updateOptimisticParentReportAction(
            reportPreviewAction,
            lastVisibleAction?.childLastVisibleActionCreated ?? lastVisibleAction?.created ?? '',
            CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            reportAction.childVisibleActionCount,
        );

        if (shouldAddUpdatedReportPreviewActionToOnyxData) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
                value: {
                    [reportPreviewAction.reportActionID]: {
                        childVisibleActionCount,
                        childCommenterCount,
                        childLastVisibleActionCreated,
                        childOldestFourAccountIDs,
                    },
                },
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
                value: {
                    [reportPreviewAction.reportActionID]: {
                        childVisibleActionCount: originalReportPreviewAction.childVisibleActionCount,
                        childCommenterCount: originalReportPreviewAction.childCommenterCount,
                        childLastVisibleActionCreated: originalReportPreviewAction.childLastVisibleActionCreated,
                        childOldestFourAccountIDs: originalReportPreviewAction.childOldestFourAccountIDs,
                    },
                },
            });
        }

        reportPreviewAction = {
            reportActionID: originalReportPreviewAction.reportActionID,
            childVisibleActionCount,
            childCommenterCount,
            childLastVisibleActionCreated,
            childOldestFourAccountIDs,
        } as ReportAction;
    }

    return {
        optimisticData,
        successData,
        failureData,
        updatedReportPreviewAction: reportPreviewAction,
    };
}

/**
 *
 * @param transactionID  - The transactionID of IOU
 * @param reportAction - The reportAction of the transaction in the IOU report
 * @param isSingleTransactionView - whether we are in the transaction thread report
 * @return the url to navigate back once the money request is deleted
 */
function deleteMoneyRequest({
    transactionID,
    reportAction,
    transactions,
    transactionThreadReport,
    violations,
    iouReport,
    iouReportTransactions,
    chatReport,
    isChatIOUReportArchived,
    isArchivedIOUReport,
    isSingleTransactionView = false,
    transactionIDsPendingDeletion,
    selectedTransactionIDs,
    searchHash,
    fullyDeletedGroupKey,
    allTransactionViolationsParam,
    currentUserAccountID,
    currentUserEmail,
    transactionThreadReportActions,
    policy,
    getCurrencyDecimals,
    chatReportActions,
    iouReportNameValuePairs,
    writeBarrier,
}: DeleteMoneyRequestFunctionParams) {
    if (!transactionID) {
        return;
    }

    // STEP 1: Calculate and prepare the data
    const {
        shouldDeleteTransactionThread,
        shouldDeleteIOUReport,
        updatedReportAction,
        updatedIOUReport,
        updatedReportPreviewAction,
        transactionThreadID,
        reportPreviewAction,
        iouReportActions,
        isTotalIndeterminate,
    } = prepareToCleanUpMoneyRequest({
        transactionID,
        reportAction,
        transactionThreadReport,
        iouReport,
        iouReportTransactions,
        chatReport,
        isChatReportArchived: isChatIOUReportArchived,
        getCurrencyDecimals,
        shouldRemoveIOUTransactionID: false,
        transactionIDsPendingDeletion,
        selectedTransactionIDs,
        policy,
        currentUserAccountID,
        chatReportActions,
        iouReportNameValuePairs,
    });

    const urlToNavigateBack = getNavigationUrlOnMoneyRequestDelete({
        transactionID,
        reportAction,
        transactionThreadReport,
        iouReport,
        iouReportTransactions,
        chatReport,
        isChatReportArchived: isChatIOUReportArchived,
        getCurrencyDecimals,
        currentUserAccountID,
        isSingleTransactionView,
        chatReportActions,
    });

    // STEP 2: Build Onyx data
    // The logic mostly resembles the cleanUpMoneyRequest function
    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        },
    ];

    optimisticData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
        value: null,
    });

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [
        // The transaction is only removed on success. Setting back the queue-time copy would restore pending fields that earlier requests already cleared.
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {pendingAction: null},
        },
    ];

    removeTransactionFromDuplicateTransactionViolation({optimisticData, failureData}, transactionID, transactions, violations);

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
        value: updatedReportAction,
    });

    const shouldMarkPendingTotal = isTotalIndeterminate && !shouldDeleteIOUReport;
    if (updatedIOUReport) {
        if (iouReport?.reportID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                value: {...updatedIOUReport, ...(shouldMarkPendingTotal && {pendingFields: {total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}})},
            });
        }
        if (chatReport?.reportID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                value: getOutstandingChildRequest(updatedIOUReport),
            });
        }
    }

    if (reportPreviewAction?.reportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {[reportPreviewAction.reportActionID]: updatedReportPreviewAction},
        });
    }

    if (chatReport && updatedIOUReport && !shouldDeleteIOUReport && updatedReportPreviewAction?.childMoneyRequestCount === 0) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
            value: {
                hasOutstandingChildRequest: hasOutstandingChildRequest(
                    chatReport,
                    updatedIOUReport,
                    currentUserEmail,
                    currentUserAccountID,
                    allTransactionViolationsParam,
                    undefined,
                    isChatIOUReportArchived,
                ),
            },
        });
    }

    if (shouldDeleteIOUReport) {
        let canUserPerformWriteAction = true;
        if (chatReport) {
            canUserPerformWriteAction = !!canUserPerformWriteActionReportUtils(chatReport, isChatIOUReportArchived);
        }

        const optimisticReportActions = reportPreviewAction?.reportActionID ? {[reportPreviewAction.reportActionID]: null} : {};
        const optimisticLastReportData = optimisticReportLastData(
            iouReport?.chatReportID ?? String(CONST.DEFAULT_NUMBER_ID),
            currentUserAccountID,
            optimisticReportActions,
            canUserPerformWriteAction,
        );

        if (chatReport) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
                value: {
                    hasOutstandingChildRequest: hasOutstandingChildRequest(
                        chatReport,
                        iouReport?.reportID,
                        currentUserEmail,
                        currentUserAccountID,
                        allTransactionViolationsParam,
                        undefined,
                        isChatIOUReportArchived,
                    ),
                    iouReportID: null,
                    ...optimisticLastReportData,
                },
            });
        }
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: {
                reportID: null,
                pendingFields: {
                    preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            },
        });
    }

    const cleanUpTransactionThreadReportOnyxData = getCleanUpTransactionThreadReportOnyxData({
        shouldDeleteTransactionThread,
        transactionThreadID,
        reportAction,
        isChatIOUReportArchived,
        currentUserAccountID,
        transactionThread: transactionThreadReport,
        iouReport,
        isArchivedIOUReport,
        chatReport,
        transactionThreadReportActionsParam: transactionThreadReportActions,
    });
    optimisticData.push(...cleanUpTransactionThreadReportOnyxData.optimisticData);

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
        shouldDeleteIOUReport
            ? {
                  onyxMethod: Onyx.METHOD.SET,
                  key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                  value: null,
              }
            : {
                  onyxMethod: Onyx.METHOD.MERGE,
                  key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                  value: reportAction
                      ? {
                            [reportAction.reportActionID]: {
                                pendingAction: null,
                            },
                        }
                      : {},
              },
    ];

    if (reportPreviewAction?.reportActionID) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [reportPreviewAction.reportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
            },
        });
    }

    // Ensure that any remaining data is removed upon successful completion, even if the server sends a report removal response.
    // This is done to prevent the removal update from lingering in the applyHTTPSOnyxUpdates function.
    successData.push(...cleanUpTransactionThreadReportOnyxData.successData);

    if (shouldDeleteIOUReport) {
        successData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: null,
        });
    } else if (shouldMarkPendingTotal && iouReport?.reportID) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {pendingFields: {total: iouReport.pendingFields?.total ?? null}},
        });
    }

    successData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: null,
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
        value: allTransactionViolationsParam?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? null,
    });

    failureData.push(...cleanUpTransactionThreadReportOnyxData.failureData);

    const errorKey = DateUtils.getMicroseconds();

    const originalReportActionsUpdate = {} as Record<string, Partial<OnyxTypes.ReportAction>>;
    if (shouldDeleteIOUReport) {
        for (const action of Object.values(iouReportActions ?? {})) {
            if (action.reportActionID === reportAction?.reportActionID) {
                continue;
            }
            originalReportActionsUpdate[action.reportActionID] = {
                pendingAction: action.pendingAction ?? null,
                message: action.message,
            };
        }
    }

    if (iouReport?.reportID) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
            value: {
                ...originalReportActionsUpdate,
                ...(reportAction && {
                    [reportAction.reportActionID]: {
                        ...reportAction,
                        pendingAction: null,
                        errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericDeleteFailureMessage', errorKey),
                    },
                }),
            },
        });

        failureData.push(
            shouldDeleteIOUReport
                ? {
                      onyxMethod: Onyx.METHOD.SET,
                      key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                      value: iouReport,
                  }
                : {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                      value: {...iouReport, ...(shouldMarkPendingTotal && {pendingFields: {total: iouReport.pendingFields?.total ?? null}})},
                  },
        );
    }

    if (reportPreviewAction?.reportActionID) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [reportPreviewAction.reportActionID]: {
                    ...reportPreviewAction,
                    pendingAction: null,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericDeleteFailureMessage', errorKey),
                },
            },
        });
    }

    if (chatReport && shouldDeleteIOUReport) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: chatReport,
        });
    }

    if (!shouldDeleteIOUReport && updatedReportPreviewAction?.childMoneyRequestCount === 0) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
            value: {
                hasOutstandingChildRequest: true,
            },
        });
    }

    const parameters: DeleteMoneyRequestParams = {
        transactionID,
        reportActionID: reportAction?.reportActionID,
    };

    // A group row in a grouped search outlives its child transactions, so flagging the group's own snapshot entry
    // is what keeps the row out of the list until the next Search response drops it. Riding along with this request
    // is what puts the row back if the delete fails.
    const groupPendingDeleteData = getGroupPendingDeleteOnyxUpdate(searchHash, fullyDeletedGroupKey ? [fullyDeletedGroupKey] : []);
    if (groupPendingDeleteData) {
        optimisticData.push(...(groupPendingDeleteData.optimisticData ?? []));
        failureData.push(...(groupPendingDeleteData.failureData ?? []));
    }

    // STEP 3: Make the API request
    API.writeWhenReady(WRITE_COMMANDS.DELETE_MONEY_REQUEST, parameters, {optimisticData, successData, failureData}, writeBarrier ?? IMMEDIATE);
    clearPdfByOnyxKey(transactionID);

    return urlToNavigateBack;
}

export {cleanUpMoneyRequest, deleteMoneyRequest, getNavigationUrlOnMoneyRequestDelete, getCleanUpTransactionThreadReportOnyxData, navigateAwayFromDeletedLastExpenseReport};
