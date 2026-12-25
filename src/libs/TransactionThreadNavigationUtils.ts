import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import type {IntroSelected, PersonalDetailsList, Report, ReportAction, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {createTransactionThreadReport, setOptimisticTransactionThread} from './actions/Report';
import Navigation from './Navigation/Navigation';
import {getAllReportActions, getExpenseCreationIOUActionForTransactionID, getSentMoneyReportActionForTransactionID, isSentMoneyReportAction} from './ReportActionsUtils';
import {findSelfDMReportID, getReportOrDraftReport, isIOUReport} from './ReportUtils';
import {createAndOpenSearchTransactionThread} from './SearchUIUtils';
import {isExpenseUnreported} from './TransactionUtils';

/**
 * Minimal, side-effect-free description of a sibling expense. It carries just enough snapshot-derived data for
 * the prev/next carousel to resolve (and, if needed, create) the report to open lazily — only for the sibling
 * the user actually navigates to, rather than eagerly resolving every sibling up front.
 */
type TransactionThreadNavigationDescriptor = {
    /** The expense's parent report ID */
    reportID: string;

    /** The expense's parent IOU report action, from the Search snapshot */
    reportAction?: ReportAction;

    /** The expense's parent report, from the Search snapshot */
    report?: Report;
} & (
    | {transaction: Transaction; searchSnapshotHash?: never}
    | {
          transaction: TransactionListItemType;

          /** Lets OpenReport store the thread ID on the snapshot row when the expense has no IOU action. */
          searchSnapshotHash: number;
      }
);

/** Context needed to create a transaction thread on demand when one doesn't exist yet. */
type ResolveReportContext = {
    introSelected: OnyxEntry<IntroSelected>;
    currentUserEmail: string | undefined;
    currentUserAccountID: number;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    conciergeChat: OnyxEntry<Report>;
    isSelfTourViewed: boolean | undefined;
    hasCompletedGuidedSetupFlow: boolean | undefined;
    delegateAccountID?: number;
    getCurrencyDecimals?: CurrencyListActionsContextType['getCurrencyDecimals'];

    /** The lastModified of each policy's cached full policy snapshot, keyed by policyID */
    fullPolicySnapshotLastModifiedByPolicyID?: Record<string, number>;
};

/**
 * The action that created an expense, looked up in a report's own actions.
 *
 * Deliberately not `getIOUActionForReportID`: paying, approving or rejecting an expense produces further IOU
 * actions carrying the same `IOUTransactionID`, each with its own thread, and opening one of those shows a system
 * message instead of the expense.
 */
function getExpenseCreationIOUActionForReportID(reportID: string | undefined, transactionID: string | undefined): OnyxEntry<ReportAction> {
    if (!reportID || !transactionID) {
        return undefined;
    }
    return getExpenseCreationIOUActionForTransactionID(Object.values(getAllReportActions(reportID)), transactionID);
}

/**
 * Resolves which report to open for a single expense, creating its transaction thread only if necessary.
 *
 * This is intentionally lazy: callers resolve one expense at a time, so opening a list never creates threads
 * for expenses the user hasn't navigated to.
 */
function getReportIDToOpenForExpense(expense: TransactionThreadNavigationDescriptor, context: ResolveReportContext): string {
    const {transaction, reportID} = expense;
    const isUnreported = isExpenseUnreported(transaction);

    // A sent-money (pay) action's childReportID is the "marked as paid" system message thread, not the expense.
    // Opening the paid expense should land on its report, so send these to the parent report rather than the
    // pay action's thread. Mirrors how the Search page navigates single-transaction reports to the report itself.
    if (isSentMoneyReportAction(expense.reportAction)) {
        return reportID;
    }

    // An unreported (tracked) expense's IOU action lives in the self-DM, not under report "0", so that is where
    // its thread has to be resolved from. Falling back to local report actions also lets an optimistic (offline)
    // expense — absent from the snapshot — resolve to its real thread.
    const iouActionReportID = isUnreported ? findSelfDMReportID() : reportID;
    const liveIOUAction = getExpenseCreationIOUActionForReportID(iouActionReportID, transaction.transactionID);

    // Prefer the transaction thread resolved from the Search snapshot. The main reportActions_ collection
    // may be empty (e.g. right after clearing Onyx) so the local lookup can fail and incorrectly
    // fall back to the whole parent expense report; the snapshot already carries the correct childReportID.
    // A truth test, so an empty childReportID on the snapshot still falls through to the stored action.
    const threadReportID = expense.reportAction?.childReportID || liveIOUAction?.childReportID;
    if (threadReportID) {
        // The expense page shows only placeholders without its thread, so set a thread that has not been loaded yet. Its read time is not known.
        if (liveIOUAction && !getReportOrDraftReport({reportID: threadReportID, reportDraft: {}})) {
            setOptimisticTransactionThread(threadReportID, iouActionReportID, liveIOUAction.reportActionID, expense.report?.policyID, liveIOUAction.created);
        }
        return threadReportID;
    }

    // Prefer the live action from the main collection (it may carry a newer childReportID), fall back to the
    // snapshot action carried on the descriptor so a snapshot-only expense can still resolve/create its thread.
    const iouAction = liveIOUAction ?? expense.reportAction;
    if (!iouAction) {
        // An unreported card expense can arrive without an IOU action. Spend can open it by transaction ID
        // and resolve the cardholder's self-DM even when the viewer is an admin.
        if (isUnreported && expense.searchSnapshotHash !== undefined && context.getCurrencyDecimals) {
            const existingThreadReportID = transaction.transactionThreadReportID;
            // Preserve live expense edits when reopening a thread from a stored snapshot.
            if (existingThreadReportID && existingThreadReportID !== CONST.FAKE_REPORT_ID && existingThreadReportID !== CONST.REPORT.UNREPORTED_REPORT_ID) {
                return existingThreadReportID;
            }
            return (
                createAndOpenSearchTransactionThread({
                    ...context,
                    item: expense.transaction,
                    backTo: Navigation.getActiveRoute(),
                    currentUserLogin: context.currentUserEmail ?? '',
                    delegateAccountID: context.delegateAccountID,
                    getCurrencyDecimals: context.getCurrencyDecimals,
                    shouldNavigate: false,
                    snapshotHash: expense.searchSnapshotHash,
                }) ?? reportID
            );
        }
        return reportID;
    }

    // No thread yet, so create one. An unreported expense used to return report "0" here instead, which is not a
    // report that can be opened: the prev/next carousel enabled its arrow from the transaction alone and then had
    // nowhere to navigate, so the press did nothing. createTransactionThreadReport recognizes an unreported
    // transaction and parents the new thread to the self-DM.
    // An unreported expense has no parent expense report to build the thread from; report "0" is a
    // placeholder, not a row in the collection.
    // reportID is the expense's own report, so it is never a draft.
    const iouReport = isUnreported ? undefined : (getReportOrDraftReport({reportID, reportDraft: {}}) ?? expense.report);
    const transactionThreadReport = createTransactionThreadReport({
        introSelected: context.introSelected,
        conciergeChat: context.conciergeChat,
        isSelfTourViewed: context.isSelfTourViewed,
        hasCompletedGuidedSetupFlow: context.hasCompletedGuidedSetupFlow,
        currentUserLogin: context.currentUserEmail ?? '',
        currentUserAccountID: context.currentUserAccountID,
        iouReport,
        iouReportAction: iouAction,
        transaction,
        personalDetails: context.personalDetails,
        fullPolicySnapshotLastModified: iouReport?.policyID ? context.fullPolicySnapshotLastModifiedByPolicyID?.[iouReport.policyID] : undefined,
    });
    return transactionThreadReport?.reportID ?? reportID;
}

/**
 * The thread of the pay action for money sent with Pay someone, once its report was moved to a workspace.
 *
 * That money has no action that created it, so `getReportIDToOpenForExpense` opens its report, which shows the expense
 * while the report is an IOU report. A moved report is an expense report that the table view shows as a table, so
 * stepping between expenses lands on the pay action's thread instead, as the money's row in that table does.
 */
function getMovedSentMoneyThreadReportID(expense: TransactionThreadNavigationDescriptor): string | undefined {
    const report = getReportOrDraftReport({reportID: expense.reportID, reportDraft: {}}) ?? expense.report;
    if (!report || isIOUReport(report)) {
        return undefined;
    }
    const payAction = isSentMoneyReportAction(expense.reportAction)
        ? expense.reportAction
        : getSentMoneyReportActionForTransactionID(Object.values(getAllReportActions(expense.reportID) ?? {}), expense.transaction.transactionID);
    if (!payAction?.childReportID) {
        return undefined;
    }
    // The thread exists server-side but may not have been fetched, so set it optimistically before navigating to it.
    if (!getReportOrDraftReport({reportID: payAction.childReportID, reportDraft: {}})) {
        setOptimisticTransactionThread(payAction.childReportID, expense.reportID, payAction.reportActionID, report.policyID);
    }
    return payAction.childReportID;
}

/**
 * Resolves the transaction thread report to navigate to for a given expense's IOU action: returns the existing
 * thread — optimistically materializing it in Onyx when the action references a thread that hasn't been fetched
 * yet — or creates a new thread when none exists. Shared by the duplicate-review action and the prev/next carousel.
 */
function getOrCreateTransactionThreadReportID(
    {
        threadReportID,
        threadReportExists,
        iouReport,
        iouReportAction,
        transaction,
    }: {
        /** The transaction thread report ID from the IOU action's childReportID, if any */
        threadReportID: string | undefined;

        /** Whether the thread report already exists in Onyx */
        threadReportExists: boolean;

        /** The expense's parent IOU report */
        iouReport: OnyxEntry<Report>;

        /** The expense's parent IOU report action */
        iouReportAction: OnyxEntry<ReportAction>;

        /** The expense transaction */
        transaction: OnyxEntry<Transaction>;
    },
    context: ResolveReportContext,
): string | undefined {
    // The thread already exists; it just may not have been fetched into Onyx yet, so set it optimistically.
    if (threadReportID) {
        if (!threadReportExists) {
            setOptimisticTransactionThread(threadReportID, iouReport?.reportID, iouReportAction?.reportActionID, iouReport?.policyID);
        }
        return threadReportID;
    }

    // No thread yet, so create it.
    const transactionThreadReport = createTransactionThreadReport({
        introSelected: context.introSelected,
        conciergeChat: context.conciergeChat,
        isSelfTourViewed: context.isSelfTourViewed,
        hasCompletedGuidedSetupFlow: context.hasCompletedGuidedSetupFlow,
        currentUserLogin: context.currentUserEmail ?? '',
        currentUserAccountID: context.currentUserAccountID,
        iouReport,
        iouReportAction,
        transaction,
        personalDetails: context.personalDetails,
        fullPolicySnapshotLastModified: iouReport?.policyID ? context.fullPolicySnapshotLastModifiedByPolicyID?.[iouReport.policyID] : undefined,
    });
    return transactionThreadReport?.reportID;
}

export {getReportIDToOpenForExpense, getMovedSentMoneyThreadReportID, getOrCreateTransactionThreadReportID};
export type {TransactionThreadNavigationDescriptor};
