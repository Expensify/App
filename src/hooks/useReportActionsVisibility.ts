import {getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import {getLatestExportOutcomeCreated, isDeletedParentAction, isIOUActionMatchingTransactionList, isReportActionVisible, shouldHidePayAction} from '@libs/ReportActionsUtils';

import filterHiddenSupportTicketSurveys from '@pages/inbox/report/ReportActionsList/filterHiddenSupportTicketSurveys';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import {areTransactionsLoadedSelector} from '@selectors/ReportTransactionsAndViolations';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';
import useReportTransactionsCollection from './useReportTransactionsCollection';
import useVisibleReportActions from './useVisibleReportActions';

type UseReportActionsVisibilityParams = {
    reportID: string | undefined;
    reportActions: ReportAction[];
    allReportActions: ReportAction[];
    sortedAllReportActions: ReportAction[] | undefined;
    canPerformWriteAction: boolean;
    loadOlderChats: (force?: boolean) => void;
    setConciergeShowFullHistory?: (show: boolean) => void;
};

type UseReportActionsVisibilityResult = {
    sortedReportActions: ReportAction[];
    sortedVisibleReportActions: ReportAction[];
    visibleActionsWithHiddenSurveys: ReportAction[];
    hasVisibleReportActionsData: boolean;
    handleShowPreviousMessages: () => void;
};

function useReportActionsVisibility({
    reportID,
    reportActions,
    allReportActions,
    sortedAllReportActions,
    canPerformWriteAction,
    loadOlderChats,
    setConciergeShowFullHistory,
}: UseReportActionsVisibilityParams): UseReportActionsVisibilityResult {
    const {isOffline} = useNetwork();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [reopenedAsReportID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
        selector: (value) => value?.reopenedAsReportID,
    });
    const visibleReportActionsData = useVisibleReportActions(reportID);
    const latestExportOutcomeCreated = useOnyxState((state) => getLatestExportOutcomeCreated(state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]), {shouldUseLiveData: true});

    const reportTransactions = useReportTransactionsCollection(reportID);
    const areTransactionsLoaded = useOnyxState(areTransactionsLoadedSelector, {shouldUseLiveData: true});
    // When transactions haven't loaded yet, pass undefined to skip IOU filtering entirely
    // (undefined = "don't filter" in isIOUActionMatchingTransactionList).
    // Once loaded, filter normally — even if transactions is empty (genuinely no transactions).
    const reportTransactionIDs = areTransactionsLoaded
        ? new Set(getAllNonDeletedTransactions(reportTransactions, allReportActions ?? []).map((transaction) => transaction.transactionID))
        : undefined;

    const visibleReportActions = reportActions.filter((reportAction) => {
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

        if (!isIOUActionMatchingTransactionList(reportAction, reportTransactionIDs)) {
            return false;
        }

        return true;
    });

    const removeHiddenPayActions = (actions: ReportAction[]) => (report?.isWaitingOnBankAccount ? actions.filter((action) => !shouldHidePayAction(action, true)) : actions);
    const removeHiddenSurveys = (actions: ReportAction[]) => filterHiddenSupportTicketSurveys({reportActions: actions, sortedAllReportActions, report, reopenedAsReportID});
    // The server includes hidden surveys in its newest-action timestamp. Scroll freshness still needs them.
    const visibleActionsWithHiddenSurveys = removeHiddenPayActions(visibleReportActions);

    const handleShowPreviousMessages = () => {
        setConciergeShowFullHistory?.(true);
        loadOlderChats(true);
    };

    return {
        sortedReportActions: removeHiddenSurveys(removeHiddenPayActions(reportActions)),
        sortedVisibleReportActions: removeHiddenSurveys(visibleActionsWithHiddenSurveys),
        visibleActionsWithHiddenSurveys,
        hasVisibleReportActionsData: !!visibleReportActionsData,
        handleShowPreviousMessages,
    };
}

export default useReportActionsVisibility;
