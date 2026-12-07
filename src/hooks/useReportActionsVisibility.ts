import {getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import {
    isCreatedAction,
    isCurrentUserPendingAddAction,
    isDeletedParentAction,
    isIOUActionMatchingTransactionList,
    isReportActionVisible,
    shouldHidePayAction,
} from '@libs/ReportActionsUtils';
import {isConciergeChatReport} from '@libs/ReportUtils';

import filterHiddenSupportTicketSurveys from '@pages/inbox/report/ReportActionsList/filterHiddenSupportTicketSurveys';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import {reportVisibleActionsSelector} from '@selectors/ReportAction';

import useConciergeSidePanelReportActions from './useConciergeSidePanelReportActions';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useIsInSidePanel from './useIsInSidePanel';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useReportTransactionsCollection from './useReportTransactionsCollection';
import useSidePanelState from './useSidePanelState';

type UseReportActionsVisibilityParams = {
    reportID: string | undefined;
    reportActions: ReportAction[];
    allReportActions: ReportAction[];
    sortedAllReportActions: ReportAction[] | undefined;
    canPerformWriteAction: boolean;
    hasOlderActions: boolean;
    loadOlderChats: (force?: boolean) => void;
    setConciergeShowFullHistory?: (show: boolean) => void;
};

type UseReportActionsVisibilityResult = {
    sortedReportActions: ReportAction[];
    sortedVisibleReportActions: ReportAction[];
    visibleActionsWithHiddenSurveys: ReportAction[];
    isMissingDerivedReportActions: boolean;
    isConciergeSidePanel: boolean;
    isConciergeHiddenHistory: boolean;
    showConciergeSidePanelWelcome: boolean;
    showFullHistory: boolean;
    hasPreviousMessages: boolean;
    handleShowPreviousMessages: () => void;
};

function useReportActionsVisibility({
    reportID,
    reportActions,
    allReportActions,
    sortedAllReportActions,
    canPerformWriteAction,
    hasOlderActions,
    loadOlderChats,
    setConciergeShowFullHistory,
}: UseReportActionsVisibilityParams): UseReportActionsVisibilityResult {
    const {isOffline} = useNetwork();
    const {translate} = useLocalize();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
        selector: (value) => ({reopenedAsReportID: value?.reopenedAsReportID}),
    });
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [visibleReportActionsData] = useOnyx(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS, {
        selector: reportVisibleActionsSelector(reportID),
    });

    const isInSidePanel = useIsInSidePanel();
    const isConciergeSidePanel = isInSidePanel && isConciergeChatReport(report, conciergeReportID);
    const isConciergeMainDM = !isInSidePanel && isConciergeChatReport(report, conciergeReportID);
    const isConciergeHiddenHistory = isConciergeSidePanel;

    const {sessionStartTime} = useSidePanelState();

    const hasUserSentMessage =
        isConciergeHiddenHistory && sessionStartTime
            ? allReportActions.some(
                  (action) =>
                      !isCreatedAction(action) &&
                      action.actorAccountID === currentUserAccountID &&
                      (isCurrentUserPendingAddAction(action, currentUserAccountID) || action.created >= sessionStartTime),
              )
            : false;

    const reportTransactions = useReportTransactionsCollection(reportID);
    const [areTransactionsLoaded] = useOnyx(ONYXKEYS.DERIVED.REPORT_TRANSACTIONS_AND_VIOLATIONS, {
        selector: (data) => data !== undefined,
    });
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
        if (!isReportActionVisible(reportAction, actionReportID, canPerformWriteAction, visibleReportActionsData)) {
            return false;
        }

        if (!isIOUActionMatchingTransactionList(reportAction, reportTransactionIDs)) {
            return false;
        }

        return true;
    });

    const {filteredVisibleActions, filteredReportActions, showConciergeSidePanelWelcome, showFullHistory, hasPreviousMessages, handleShowPreviousMessages} =
        useConciergeSidePanelReportActions({
            report,
            reportActions,
            visibleReportActions,
            isConciergeHiddenHistory,
            hasUserSentMessage,
            hasOlderActions,
            sessionStartTime,
            currentUserAccountID,
            greetingText: translate('common.concierge.greeting'),
            loadOlderChats,
        });

    const removeHiddenPayActions = (actions: ReportAction[]) => (report?.isWaitingOnBankAccount ? actions.filter((action) => !shouldHidePayAction(action, true)) : actions);
    const removeHiddenSurveys = (actions: ReportAction[]) => filterHiddenSupportTicketSurveys({reportActions: actions, sortedAllReportActions, report, reportNameValuePairs});
    // The server includes hidden surveys in its newest-action timestamp. Scroll freshness still needs them.
    const visibleActionsWithHiddenSurveys = removeHiddenPayActions(filteredVisibleActions);

    const showConciergeMainDMHistory = () => {
        setConciergeShowFullHistory?.(true);
        loadOlderChats(true);
    };

    return {
        sortedReportActions: removeHiddenSurveys(removeHiddenPayActions(filteredReportActions)),
        sortedVisibleReportActions: removeHiddenSurveys(visibleActionsWithHiddenSurveys),
        visibleActionsWithHiddenSurveys,
        // A window holding only rows the list hides is loaded, so the skeleton must not wait on `VISIBLE_REPORT_ACTIONS` for it.
        isMissingDerivedReportActions: filteredVisibleActions.length === 0,
        isConciergeSidePanel,
        isConciergeHiddenHistory,
        showConciergeSidePanelWelcome,
        showFullHistory,
        hasPreviousMessages,
        handleShowPreviousMessages: isConciergeMainDM ? showConciergeMainDMHistory : handleShowPreviousMessages,
    };
}

export default useReportActionsVisibility;
