/**
 * Owns the visibility filtering for the money-request report view.
 *
 * The paginated report actions chain contains entries this view must not render: the expense/transaction
 * data lives in a separate list at the top of the report, actions pending deletion disappear as soon as we
 * are back online, and IOU actions can outlive the transaction they point at. This hook applies those rules
 * in one place and hands the result back in both orderings the view needs - oldest-first for the
 * non-inverted unified list, newest-first for the shared unread/mark-as-read hooks - so callers never
 * re-derive or re-sort them.
 */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyxState from '@hooks/useOnyxState';
import useVisibleReportActions from '@hooks/useVisibleReportActions';

import {isActionVisibleOnMoneyRequestReport} from '@libs/MoneyRequestReportUtils';
import {
    getFirstVisibleReportActionID,
    getLatestExportOutcomeCreated,
    isDeletedParentAction,
    isIOUActionMatchingTransactionList,
    isReportActionVisible,
    shouldHidePayAction,
} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

type UseMoneyRequestReportVisibleActionsParams = {
    /** The report whose actions are being displayed */
    reportID: string | undefined;

    /** Paginated report actions, newest-first */
    reportActions: OnyxTypes.ReportAction[];

    /** IDs of the report's non-deleted transactions, used to filter IOU actions to the visible transaction list */
    reportTransactionIDs: string[];

    /** Whether the current user can perform write actions on the report */
    canPerformWriteAction: boolean;

    /** Keeps creation history visible for harvested expense reports, bills, and invoices linked to bills. */
    shouldShowCreatedAction: boolean;

    /** Whether the network is offline */
    isOffline: boolean;

    /** Whether expense payments are hidden while the payee adds a bank account or wallet */
    isWaitingOnBankAccount?: boolean;
};

type UseMoneyRequestReportVisibleActionsResult = {
    /** Actions to render in the unified list. Oldest-first, because this view starts at the top and is not inverted. */
    visibleReportActions: OnyxTypes.ReportAction[];

    /** The same visible actions in the newest-first domain shared hooks like `useMarkAsRead` expect */
    visibleReportActionsNewestFirst: OnyxTypes.ReportAction[];

    /** The newest visible action */
    lastAction: OnyxTypes.ReportAction | undefined;

    /** The ID of the first visible action within the full paginated chain */
    firstVisibleReportActionID: string | undefined;
};

/**
 * Filters the paginated report actions down to the ones the money-request report view renders and
 * returns them in both orderings: oldest-first for the non-inverted unified list, newest-first for
 * the shared unread/mark-as-read hooks.
 */
function useMoneyRequestReportVisibleActions({
    reportID,
    reportActions,
    reportTransactionIDs,
    canPerformWriteAction,
    shouldShowCreatedAction,
    isOffline,
    isWaitingOnBankAccount = false,
}: UseMoneyRequestReportVisibleActionsParams): UseMoneyRequestReportVisibleActionsResult {
    const visibleReportActionsData = useVisibleReportActions(reportID);
    const latestExportOutcomeCreated = useOnyxState((state) => getLatestExportOutcomeCreated(state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]), {shouldUseLiveData: true});
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const reportTransactionIDsSet = new Set(reportTransactionIDs);
    const reportActionsWithVisiblePayments = isWaitingOnBankAccount ? reportActions.filter((action) => !shouldHidePayAction(action, true)) : reportActions;
    const visibleReportActionsNewestFirst = reportActionsWithVisiblePayments.filter((reportAction) => {
        const isActionVisibleOnMoneyReport = isActionVisibleOnMoneyRequestReport(reportAction, shouldShowCreatedAction);
        if (!isActionVisibleOnMoneyReport) {
            return false;
        }

        const passesOfflineCheck = isOffline || isDeletedParentAction(reportAction) || reportAction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || reportAction.errors;
        if (!passesOfflineCheck) {
            return false;
        }

        const actionReportID = reportAction.reportID ?? reportID;
        if (
            !isReportActionVisible(
                reportAction,
                actionReportID,
                canPerformWriteAction,
                visibleReportActionsData,
                currentUserAccountID,
                undefined,
                actionReportID === reportID ? latestExportOutcomeCreated : undefined,
            )
        ) {
            return false;
        }

        if (!isIOUActionMatchingTransactionList(reportAction, reportTransactionIDsSet)) {
            return false;
        }

        return true;
    });

    const visibleReportActions = visibleReportActionsNewestFirst.slice().reverse();
    const lastAction = visibleReportActionsNewestFirst.at(0);
    const firstVisibleReportActionID = getFirstVisibleReportActionID(reportActionsWithVisiblePayments, isOffline);

    return {
        visibleReportActions,
        visibleReportActionsNewestFirst,
        lastAction,
        firstVisibleReportActionID,
    };
}

export default useMoneyRequestReportVisibleActions;
