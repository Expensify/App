import {createTransitionBarrier} from '@libs/API';
import type {FlowNavigation} from '@libs/Navigation/helpers/closeFlowOnReturn';
import closeFlowOnReturn from '@libs/Navigation/helpers/closeFlowOnReturn';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import popReportsSplitNavigatorToReport from '@libs/Navigation/helpers/popReportsSplitNavigatorToReport';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {isSelfDM, navigateBackOnDeleteTransaction} from '@libs/ReportUtils';
import {isTracking, setPendingSubmitFollowUpAction} from '@libs/telemetry/submitFollowUpAction';
import {getChildTransactions} from '@libs/TransactionUtils';

import signalExpenseAddedGrowl from '@userActions/IOU/signalExpenseAddedGrowl';
import type {UpdateSplitTransactionsData} from '@userActions/IOU/SplitTransactionUpdate';
import {hasEditableSplitExpenseLeft, updateSplitTransactions, willSplitUpdateEmptyExpenseReport} from '@userActions/IOU/SplitTransactionUpdate';
import {setDeleteTransactionNavigateBackUrl} from '@userActions/Report';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

type SplitExpensesFlowParams = UpdateSplitTransactionsData & {
    /** Navigation of the split flow when the user has opened another panel over it since they pressed Save. That panel stays open. */
    coveredFlowNavigation?: FlowNavigation;
};

/**
 * Saves the split-expenses flow: writes the splits through updateSplitTransactions and moves the user off screens the save
 * invalidates. Which screens those are depends on where the save was started from, which only the view layer knows.
 */
function updateSplitTransactionsFromSplitExpensesFlow({coveredFlowNavigation, ...params}: SplitExpensesFlowParams) {
    // Saving navigates, so every branch below holds its write until that transition ends. The factory registers
    // nothing until writeWhenReady invokes it, so one barrier serves whichever branch runs.
    const splitWriteParams = {...params, isFromSplitExpensesFlow: true, writeBarrier: createTransitionBarrier('navigation')};

    // Detect if this will be a reverse split that deletes the expense report.
    // When splits are reduced to 1, updateSplitTransactions performs a reverse split which
    // optimistically deletes the expense report if it's the last transaction. We need to
    // set the navigate-back URL before the deletion to prevent the "Not Found" page.
    const splitExpenses = params.transactionData?.splitExpenses ?? [];
    const originalTransactionID = params.transactionData?.originalTransactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
    const allChildTransactions = getChildTransactions(params.allTransactionsList, originalTransactionID);
    const currentSnapshotDataForSplits = params.allSnapshots?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}${params.searchContext?.currentSearchHash}`]?.data;
    const hasEditableSplitExpensesLeft = hasEditableSplitExpenseLeft(splitExpenses, params.allTransactionsList, params.allReportsList, currentSnapshotDataForSplits);

    // Unfiltered, so a pure selfDM 2-split still collapses via REVERT_SPLIT_TRANSACTION. The mixed
    // workspace/selfDM case is guarded below by willSplitUpdateEmptyExpenseReport instead.
    const isReverseSplitOperation = splitExpenses.length === 1 && allChildTransactions.length > 0 && hasEditableSplitExpensesLeft;

    // Newly created split transaction IDs, excluding ones already present in allChildTransactions.
    function getNewSplitTransactionIDs(): string[] {
        const existingChildTransactionIDs = new Set(allChildTransactions.map((tx) => tx?.transactionID).filter(Boolean));
        return splitExpenses.map((splitExpense) => splitExpense.transactionID).filter((transactionID) => transactionID && !existingChildTransactionIDs.has(transactionID));
    }
    const expenseReportID = params.expenseReport?.reportID;

    // Detect whether the expense report the user is editing from will be emptied by this save.
    // This covers both the pure-workspace reverse-split (handled by isReverseSplitOperation above)
    // and broader cases — e.g. the user had splits spread across multiple reports and removed all
    // splits belonging to the current expense report, or the only remaining split moved to selfDM.
    // In any of these cases we must navigate away from the soon-to-be-empty report so the user
    // isn't stranded on a "Not Found" page.
    // Same check updateSplitTransactions uses to delete the report, so we never navigate back into a report it removes. It covers
    // the reverse split too and skips transactions already pending deletion, so both sides agree on when the report is emptied.
    // Creating splits never removes the report, so it's skipped here just like in updateSplitTransactions.
    const isLastTransactionInReport = allChildTransactions.length > 0 && willSplitUpdateEmptyExpenseReport(expenseReportID, originalTransactionID, splitExpenses, params.allTransactionsList);
    const fallbackReportID = params.expenseReport?.chatReportID ?? params.expenseReport?.parentReportID;

    if (isLastTransactionInReport && fallbackReportID) {
        setDeleteTransactionNavigateBackUrl(ROUTES.REPORT_WITH_ID.getRoute(fallbackReportID));
    }

    const isSearchPageTopmostFullScreenRoute = isSearchTopmostFullScreenRoute();
    const isSelfDMSplit = !isSearchPageTopmostFullScreenRoute && isSelfDM(params.transactionReport) && !!params.transactionReport?.reportID;

    // For selfDM splits, navigate back to the selfDM report BEFORE the data update and delay
    // updateSplitTransactions until after the navigation animation completes. This prevents
    // the brief "Not Found" flash caused by the original transaction being deleted while
    // the transaction thread is still visible in the central pane.
    //
    // Pop any intermediate report screens above selfDM in the REPORTS_SPLIT_NAVIGATOR
    // (e.g. the original transaction's thread) BEFORE dismissing the modal. Those screens
    // become stale after the split because the original transaction's reportID is set to
    // SPLIT_REPORT_ID, so if the modal dismissal animation revealed them, the user would
    // briefly see FullPageNotFoundView before the pop landed them on selfDM.
    const selfDMReportID = params.transactionReport?.reportID;
    if (isSelfDMSplit && selfDMReportID && !coveredFlowNavigation) {
        popReportsSplitNavigatorToReport(selfDMReportID);
        Navigation.dismissModal();
        requestAnimationFrame(() => {
            // Navigates to selfDM, not the expense report - nothing mounts to consume the highlight rail.
            updateSplitTransactions({...splitWriteParams, shouldFlagNewSplitsForReportTable: false});
        });
        params?.searchContext?.clearSelectedTransactions?.(true);
        return;
    }

    const transactionThreadReportID = params.firstIOU?.childReportID;
    const transactionThreadReportScreen = Navigation.getReportRouteByID(transactionThreadReportID);

    // Reset selected transactions in search after saving split expenses
    const searchFullScreenRoutes = navigationRef.getRootState()?.routes.findLast((route) => route.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
    const lastRoute = searchFullScreenRoutes?.state?.routes?.at(-1);
    const isUserOnSearchPage = isSearchTopmostFullScreenRoute() && lastRoute?.name === SCREENS.SEARCH.ROOT;
    if (isUserOnSearchPage) {
        params?.searchContext?.clearSelectedTransactions?.(undefined, true);
    } else {
        params?.searchContext?.clearSelectedTransactions?.(true);
    }

    const targetReportID = params.expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);

    if (coveredFlowNavigation || isSearchPageTopmostFullScreenRoute || !params.transactionReport?.parentReportID) {
        // Returns to Search, not the expense report, so rail flags would sit unconsumed and highlight stale rows the
        // next time that report is opened from the Inbox.
        const growlTransactionID = isSearchPageTopmostFullScreenRoute && !isReverseSplitOperation ? getNewSplitTransactionIDs().at(-1) : undefined;
        updateSplitTransactions({...splitWriteParams, shouldFlagNewSplitsForReportTable: false, growlTransactionID});
        signalExpenseAddedGrowl(growlTransactionID, CONST.SEARCH.DATA_TYPES.EXPENSE);

        const leaveSplitFlow = () => {
            // Going back to the super wide RHP would land on the report this save empties and deletes, for example a
            // single-expense table opened from Spend, so close the whole modal and leave the user on Search instead.
            if (isLastTransactionInReport && !!expenseReportID && Navigation.getTopmostSuperWideRHPReportID() === expenseReportID) {
                Navigation.dismissModal();
            } else if (!isSelfDMSplit) {
                Navigation.navigateBackToLastSuperWideRHPScreen();
            }
        };

        if (coveredFlowNavigation) {
            // The chat behind the panel must not stay on the replaced expense, because that one can't be shown anymore
            if (!isSearchPageTopmostFullScreenRoute) {
                popReportsSplitNavigatorToReport(isSelfDMSplit ? selfDMReportID : targetReportID);
            }
            closeFlowOnReturn(coveredFlowNavigation, isSelfDMSplit ? undefined : leaveSplitFlow);
            return;
        }

        leaveSplitFlow();

        // After the modal is dismissed, remove the transaction thread report screen
        // to avoid navigating back to a report removed by the split transaction.
        requestAnimationFrame(() => {
            if (!transactionThreadReportScreen?.key) {
                return;
            }

            Navigation.removeScreenByKey(transactionThreadReportScreen.key);
        });

        return;
    }

    // When the reverse split deletes the expense report, use the backward navigation pattern
    // (dismissToSuperWideRHP + goBack) instead of dismissModalWithReport. This naturally pops
    // stale screens from the stack instead of leaving them behind.
    if (isLastTransactionInReport && fallbackReportID) {
        // Navigates to the fallback report, not the expense report - nothing mounts to consume the highlight rail.
        updateSplitTransactions({...splitWriteParams, shouldFlagNewSplitsForReportTable: false});

        const backRoute = ROUTES.REPORT_WITH_ID.getRoute(fallbackReportID);
        navigateBackOnDeleteTransaction(backRoute);

        // Remove the transaction thread report screen to avoid navigating back to a removed report
        requestAnimationFrame(() => {
            if (!transactionThreadReportScreen?.key) {
                return;
            }
            Navigation.removeScreenByKey(transactionThreadReportScreen.key);
        });

        return;
    }

    if (isTracking()) {
        setPendingSubmitFollowUpAction(CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT, targetReportID);
    }

    // When the transaction thread is the topmost report (e.g. it was opened directly from the "Expense added" growl,
    // without the expense report beneath it), replace it instead of removing it and pushing the expense report after the
    // dismissal animation - otherwise the stack empties down to the chat report and it flashes into view in between.
    const shouldReplaceTransactionThread = !!transactionThreadReportID && Navigation.getTopmostReportId() === transactionThreadReportID;

    popReportsSplitNavigatorToReport(targetReportID);
    Navigation.dismissModalWithReport({reportID: targetReportID}, navigationRef, {forceReplace: shouldReplaceTransactionThread});
    requestAnimationFrame(() => {
        updateSplitTransactions({...splitWriteParams, shouldFlagNewSplitsForReportTable: true});
        if (shouldReplaceTransactionThread || !transactionThreadReportScreen?.key) {
            return;
        }
        Navigation.removeScreenByKey(transactionThreadReportScreen.key);
    });
}

export default updateSplitTransactionsFromSplitExpensesFlow;
