import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {canUserPerformWriteAction, getReportLastVisibleActionCreated, isReportTransactionThread as isReportTransactionThreadUtil} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import {useConciergeChatHistoryActions} from '@pages/inbox/ConciergeChatHistoryContext';

import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {getStableReportSelector} from '@src/selectors/Report';
import {reportActionsListLoadingStateSelector} from '@src/selectors/ReportMetaData';

import {useRoute} from '@react-navigation/native';
import {useState} from 'react';

import useConciergeAskState from './useConciergeAskState';
import {useIsAppLoadPending} from './useInFlightRequests';
import useInitial from './useInitial';
import useIsFinancialReportOrExpenseThread from './useIsFinancialReportOrExpenseThread';
import useIsReportEmpty from './useIsReportEmpty';
import useLoadReportActions from './useLoadReportActions';
import useNetworkWithOfflineStatus from './useNetworkWithOfflineStatus';
import useOnyx from './useOnyx';
import useParentReportAction from './useParentReportAction';
import usePrevious from './usePrevious';
import useReportActionsPagination from './useReportActionsPagination';
import useReportActionsVisibility from './useReportActionsVisibility';
import useReportIsArchived from './useReportIsArchived';

/**
 * Single read/derive pipeline for the report-actions list: the subscriptions and derivations the skeleton
 * decision and the list render both need, computed once. Side-effect-free (no writes/navigation/telemetry).
 * The guard calls it once and passes `state`/`actions` via `ReportActionsListStateContext` and
 * `ReportActionsListActionsContext` so the content doesn't re-subscribe.
 */
function useReportActionsListModel(reportID: string, isReportLoadPending: boolean) {
    const {isOffline} = useNetworkWithOfflineStatus();
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const reportActionIDFromRoute = route?.params?.reportActionID;

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    // The list leaves out the read and last message fields, which change on every send and read. Hooks that need them read the report themselves.
    const [stableReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getStableReportSelector});

    const {
        reportActions,
        allReportActions,
        allReportActionIDs,
        persistedReportActionIDs,
        hasOlderActions,
        hasNewerActions,
        sortedAllReportActions,
        oldestUnreadReportAction,
        transactionThreadReportID,
        transactionThreadReport,
        parentReportActionForTransactionThread,
        isUnreadAnchorReleased,
        releaseUnreadAnchor,
        reportPreviewAction,
    } = useReportActionsPagination(reportID, reportActionIDFromRoute);

    // A jump to the newest messages starts before its OpenReport is queued, so remember it until that load ends or can't run.
    const [isLoadingNewestPage, setIsLoadingNewestPage] = useState(false);
    const wasReportLoadPending = usePrevious(isReportLoadPending);
    const hasReportLoadEnded = wasReportLoadPending && !isReportLoadPending;
    if (isLoadingNewestPage && (isOffline || hasReportLoadEnded)) {
        setIsLoadingNewestPage(false);
    }

    const parentReportAction = useParentReportAction(report);
    const shouldWaitForUnreadAnchor = !useIsFinancialReportOrExpenseThread(reportID);

    const [reportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {
        selector: reportActionsListLoadingStateSelector,
    });
    // Cached actions displayed offline must stay mounted when queued loads resume.
    const hasUsableReportActions = reportLoadingState?.hasOnceLoadedReportActions || (isOffline && reportActions.length > 0);
    const hasOnceLoadedReportActions = useInitial(hasUsableReportActions ? true : undefined);
    // The skeleton can hold the list content back until OpenReport finishes, so the guard, which stays mounted, remembers seeing it run
    const hasSeenReportLoad = useInitial(isReportLoadPending ? true : undefined);
    const isLoadingInitialReportActions = reportLoadingState?.isLoadingInitialReportActions;
    const isInitialReportLoadPending = !hasOnceLoadedReportActions && (isReportLoadPending || isLoadingInitialReportActions !== false);
    const isLoadingOlderReportActions = reportLoadingState?.isLoadingOlderReportActions;
    const hasLoadingOlderReportActionsError = reportLoadingState?.hasLoadingOlderReportActionsError;
    const hasLoadingNewerReportActionsError = reportLoadingState?.hasLoadingNewerReportActionsError;

    const {setShowFullHistory: setConciergeShowFullHistory} = useConciergeChatHistoryActions();
    const {
        shouldShowWelcome: shouldShowConciergeWelcome,
        isHistoryExpanded: isConciergeHistoryExpanded,
        hasUnreadMessageFromOthers: hasUnreadConciergeMessageFromOthers,
    } = useConciergeAskState(reportID);
    const isReportTransactionThread = isReportTransactionThreadUtil(report);

    const isReportArchived = useReportIsArchived(reportID);
    const derivedIsEmptyReport = useIsReportEmpty(reportID);
    const canPerformWriteAction = !!canUserPerformWriteAction(report, isReportArchived);

    const isAppLoadPending = useIsAppLoadPending();

    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`);
    const [reportPaginationState] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`);
    const [hasReportActionPages = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`, {selector: (pages) => !!pages?.length});

    const {loadOlderChats, loadNewerChats, currentReportOldestActionID} = useLoadReportActions({
        reportID,
        reportActions,
        allReportActionIDs,
        transactionThreadReportID,
        hasOlderActions,
        hasNewerActions,
        newestFetchedReportActionID: reportPaginationState?.newestFetchedReportActionID,
    });

    const {sortedReportActions, sortedVisibleReportActions, visibleActionsWithHiddenSurveys, hasVisibleReportActionsData, handleShowPreviousMessages} = useReportActionsVisibility({
        reportID,
        reportActions,
        allReportActions,
        sortedAllReportActions,
        canPerformWriteAction,
        loadOlderChats,
        setConciergeShowFullHistory,
    });

    const isMissingReportActions = sortedVisibleReportActions.length === 0;
    const isSingleExpenseReport = reportPreviewAction?.childMoneyRequestCount === 1;

    // Opening a link drops the marker of the cached newest page, so compare its newest message with the report's last one instead.
    // That message has to be on a page, because one that was just sent or received can sit on top of a gap.
    const hasCachedNewestPage = () => {
        const newestAction = sortedVisibleReportActions.at(0);
        return (
            !!newestAction &&
            newestAction.created === getReportLastVisibleActionCreated(report, transactionThreadReport) &&
            !!reportActionPages?.some((page) => page.includes(newestAction.reportActionID))
        );
    };
    const isWaitingForNewestPage = isLoadingNewestPage && !reportActionIDFromRoute && hasNewerActions && !hasCachedNewestPage();

    // Readiness signals for the skeleton decision (some also read by the guard's effect hooks). Off the
    // context so their churn (loading, app-load, navigation) never re-renders the list.
    const readinessSignals = {
        report,
        isOffline,
        reportActionIDFromRoute,
        transactionThreadReport,
        isReportArchived,
        isReportTransactionThread,
        shouldWaitForUnreadAnchor,
        isReportLoadPending,
        isWaitingForNewestPage,
        isLoadingOlderReportActions,
        hasLoadingOlderReportActionsError,
        hasOnceLoadedReportActions,
        isLoadingInitialReportActions,
        isLoadingApp: isAppLoadPending,
        reportActionsLength: reportActions.length,
        hasReportActionPages,
        oldestReportActionID: currentReportOldestActionID,
        hasOlderActions,
        hasNewerActions,
        oldestUnreadReportAction,
        isSingleExpenseReport,
        isMissingReportActions,
        hasVisibleReportActionsData,
        derivedIsEmptyReport,
        hasUnreadConciergeMessageFromOthers,
    };

    // The render state slice on `ReportActionsListStateContext`; this is what drives list re-renders.
    // Ambient state (network, route, archived, concierge chat history) is read locally in the content instead
    // of carried here.
    const state = {
        report: stableReport,
        hasOnceLoadedReportActions,
        isInitialReportLoadPending,
        hasLoadingOlderReportActionsError,
        hasLoadingNewerReportActionsError,
        hasOlderActions,
        // Pagination reports no older actions until a load stores pages, so a pending report load may still bring some.
        isWaitingForOlderActions: hasOlderActions || isReportLoadPending,
        hasReportLoadFinished: !!hasSeenReportLoad && !isReportLoadPending,
        hasNewerActions,
        oldestReportActionID: currentReportOldestActionID,
        sortedAllReportActions,
        oldestUnreadReportAction,
        hasJumpedToNewestActions: isUnreadAnchorReleased,
        transactionThreadReport,
        parentReportActionForTransactionThread,
        parentReportAction,
        sortedReportActions,
        sortedVisibleReportActions,
        visibleActionsWithHiddenSurveys,
        persistedReportActionIDs,
        shouldShowConciergeWelcome,
        isConciergeHistoryExpanded,
    };

    // The command handles on `ReportActionsListActionsContext`. Referentially stable, so actions-only
    // consumers don't re-render when the state slice churns.
    const actions = {
        jumpToNewestActions: () => {
            releaseUnreadAnchor();
            setIsLoadingNewestPage(true);
        },
        handleShowPreviousMessages,
        loadOlderChats,
        loadNewerChats,
    };

    return {readinessSignals, state, actions};
}

type ReportActionsListModel = ReturnType<typeof useReportActionsListModel>;
type ReportActionsReadinessSignals = ReportActionsListModel['readinessSignals'];
type ReportActionsListState = ReportActionsListModel['state'];
type ReportActionsListActions = ReportActionsListModel['actions'];

export default useReportActionsListModel;
export type {ReportActionsReadinessSignals, ReportActionsListState, ReportActionsListActions};
