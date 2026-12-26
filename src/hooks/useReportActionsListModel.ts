import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {canUserPerformWriteAction, isReportTransactionThread as isReportTransactionThreadUtil} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import {useConciergeChatHistoryActions} from '@pages/inbox/ConciergeChatHistoryContext';

import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {getStableReportSelector} from '@src/selectors/Report';
import {reportActionsListLoadingStateSelector} from '@src/selectors/ReportMetaData';

import {useRoute} from '@react-navigation/native';

import useConciergeAskState from './useConciergeAskState';
import {useIsAppLoadPending} from './useInFlightRequests';
import useInitial from './useInitial';
import useIsFinancialReportOrExpenseThread from './useIsFinancialReportOrExpenseThread';
import useLoadReportActions from './useLoadReportActions';
import useNetworkWithOfflineStatus from './useNetworkWithOfflineStatus';
import useOnyx from './useOnyx';
import useParentReportAction from './useParentReportAction';
import useReportActionsPagination from './useReportActionsPagination';
import useReportActionsVisibility from './useReportActionsVisibility';
import {useDerivedIsEmptyReport} from './useReportAttributes';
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
        treatAsNoPaginationAnchor,
        setTreatAsNoPaginationAnchor,
        reportPreviewAction,
    } = useReportActionsPagination(reportID, reportActionIDFromRoute);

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
    const isLoadingOlderReportActions = reportLoadingState?.isLoadingOlderReportActions;
    const hasLoadingOlderReportActionsError = reportLoadingState?.hasLoadingOlderReportActionsError;

    const {setShowFullHistory: setConciergeShowFullHistory} = useConciergeChatHistoryActions();
    const {
        shouldShowWelcome: shouldShowConciergeWelcome,
        isHistoryExpanded: isConciergeHistoryExpanded,
        hasUnreadMessageFromOthers: hasUnreadConciergeMessageFromOthers,
    } = useConciergeAskState(reportID);
    const isReportTransactionThread = isReportTransactionThreadUtil(report);

    const isReportArchived = useReportIsArchived(reportID);
    const derivedIsEmptyReport = useDerivedIsEmptyReport(reportID);
    const canPerformWriteAction = !!canUserPerformWriteAction(report, isReportArchived);

    const isAppLoadPending = useIsAppLoadPending();

    const [reportPaginationState] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`);
    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`);
    const [isLoadingReportData] = useOnyx(ONYXKEYS.IS_LOADING_REPORT_DATA);
    const [hasFreshAppData] = useOnyx(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA);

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
    // Until the app's refresh (OpenApp, ReconnectApp or GetMissingOnyxMessages) has landed in this session, the stored report can miss newer actions.
    // Taken when the chat opens, so a refresh that ends before OpenReport responds keeps the skeleton as before.
    const wasAppRefreshPendingOnOpen = useInitial(isLoadingReportData !== false || !hasFreshAppData);
    // Inbox rows with a to-do link to an action that is already stored. When the report has nothing newer than the newest stored action,
    // and that action is the linked one or shares a saved page with it, nothing newer than the link is known on this device, so the list can open before OpenReport responds.
    const newestAction = reportActions.at(0);
    const isLinkedActionUpToDate =
        !wasAppRefreshPendingOnOpen &&
        !!reportActionIDFromRoute &&
        !!newestAction &&
        !hasNewerActions &&
        newestAction.created >= (report?.lastVisibleActionCreated ?? '') &&
        !!reportActionPages?.some(
            (page) => newestAction.reportActionID === reportActionIDFromRoute || (page.includes(reportActionIDFromRoute) && page.includes(newestAction.reportActionID)),
        );
    // Decided once per link. A new action that arrives before the response is in no saved page yet, and must not bring the skeleton back over the open list.
    const upToDateLinkedActionID = useInitial(isLinkedActionUpToDate ? reportActionIDFromRoute : undefined);
    const isSingleExpenseReport = reportPreviewAction?.childMoneyRequestCount === 1;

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
        isLoadingOlderReportActions,
        hasLoadingOlderReportActionsError,
        hasOnceLoadedReportActions,
        isLoadingInitialReportActions,
        isLoadingApp: isAppLoadPending,
        reportActionsLength: reportActions.length,
        oldestReportActionID: currentReportOldestActionID,
        hasOlderActions,
        hasNewerActions,
        oldestUnreadReportAction,
        isSingleExpenseReport,
        isMissingReportActions,
        upToDateLinkedActionID,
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
        // Pagination reports no older actions until a load stores pages, so a pending report load may still bring some.
        isWaitingForOlderActions: hasOlderActions || isReportLoadPending,
        hasReportLoadFinished: !!hasSeenReportLoad && !isReportLoadPending,
        hasNewerActions,
        sortedAllReportActions,
        oldestUnreadReportAction,
        transactionThreadReport,
        parentReportActionForTransactionThread,
        treatAsNoPaginationAnchor,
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
        setTreatAsNoPaginationAnchor,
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
