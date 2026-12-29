import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useLocalize from '@hooks/useLocalize';
import useMarkAsRead from '@hooks/useMarkAsRead';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useParentReportAction from '@hooks/useParentReportAction';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePrevious from '@hooks/usePrevious';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportsParentHierarchy from '@hooks/useReportsParentHierarchy';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useThemeStyles from '@hooks/useThemeStyles';
import useUnreadMarker from '@hooks/useUnreadMarker';

import {isBillPayReport, shouldKeepBillPayActorHeader} from '@libs/BillPayReportActionUtils';
import {isConsecutiveChronosAutomaticTimerAction} from '@libs/ChronosUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import isUnreadStateIncomplete from '@libs/isUnreadStateIncomplete';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import type {ReportsSplitNavigatorParamList} from '@libs/Navigation/types';
import {getFeedbackPromptActionIDs, getOneTransactionThreadReportID, hasNextActionMadeBySameActor} from '@libs/ReportActionsUtils';
import {canUserPerformWriteAction, chatIncludesChronosWithID, getReportLastVisibleActionCreated, isHarvestCreatedExpenseReport, shouldShowMarkAsDone} from '@libs/ReportUtils';
import markOpenReportEnd from '@libs/telemetry/markOpenReportEnd';

import ConciergeThinkingMessage from '@pages/home/report/ConciergeThinkingMessage';
import {useActionListRef} from '@pages/inbox/ActionListContext';
import {useConciergeDraft} from '@pages/inbox/ConciergeDraftContext';
import CollapsedSystemMessages from '@pages/inbox/report/CollapsedSystemMessages';
import FloatingMessageCounter from '@pages/inbox/report/FloatingMessageCounter';
import {ReportActionPositionContextProvider, ReportActionScrollToNewestContext} from '@pages/inbox/report/ReportActionIndexContext';
import ReportActionsListItemRenderer from '@pages/inbox/report/ReportActionsListItemRenderer';
import useReportActionsPresentation from '@pages/inbox/report/useReportActionsPresentation';

import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {getStableReportSelector} from '@src/selectors/Report';
import {isLinkedToBillSelector} from '@src/selectors/ReportNameValuePairs';
import type * as OnyxTypes from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {LayoutChangeEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {useRoute} from '@react-navigation/native';
import {getCustomAgentAccountIDs} from '@selectors/AgentZeroChat';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {accountIDSelector} from '@selectors/Session';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import MoneyRequestReportEmptyStateView from './MoneyRequestReportEmptyStateView';
import MoneyRequestReportTransactionList from './MoneyRequestReportTransactionList';
import SelectionToolbar from './SelectionToolbar';
import useMoneyRequestReportData from './useMoneyRequestReportData';
import useMoneyRequestReportPagination from './useMoneyRequestReportPagination';
import useMoneyRequestReportScroll from './useMoneyRequestReportScroll';
import useMoneyRequestReportVisibleActions from './useMoneyRequestReportVisibleActions';
import useShouldShowReportBulkActionBar from './useShouldShowReportBulkActionBar';

/**
 * In this view we are not handling the special single transaction case, we're just handling the report
 */
const EmptyParentReportActionForTransactionThread = undefined;

type MoneyRequestReportListProps = {
    onLayout?: (event: LayoutChangeEvent) => void;

    /** Found by the parent, which stays mounted when a one-expense report switches to this table, so the second expense still counts as new */
    newTransactions: OnyxTypes.Transaction[];
};

type MoneyRequestReportActionsListContentProps = MoneyRequestReportListProps & {
    /** The reportID from the route, keying the content per report */
    reportIDFromRoute: string | undefined;
};

function reportNameValuePairsSelector(reportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>) {
    return {
        origin: reportNameValuePairs?.origin,
        originalID: reportNameValuePairs?.originalID,
        billID: reportNameValuePairs?.billID,
        conciergeFeedbackForReportActionID: reportNameValuePairs?.conciergeFeedbackForReportActionID,
    };
}

/**
 * Renders the money-request report's unified list (transactions table + report actions). Composes the
 * view's data/behavior hooks (`useMoneyRequestReportVisibleActions` / `useMoneyRequestReportPagination` /
 * `useMoneyRequestReportScroll`) with the hooks shared with the chat list (`useUnreadMarker` / `useMarkAsRead`).
 * Mounted with `key={reportID}` by the wrapper below, so all hook state resets on report switch.
 */
function MoneyRequestReportActionsListContent({reportIDFromRoute, onLayout, newTransactions}: MoneyRequestReportActionsListContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {shouldUseNarrowLayout} = useResponsiveLayoutOnWideRHP();
    const shouldReserveBulkActionBarSpace = useShouldShowReportBulkActionBar();
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const linkedReportActionID = route?.params?.reportActionID;
    const isReportLoadPending = useIsReportLoadPending(reportIDFromRoute);

    // Self-subscribe to report, policy, metadata, actions, transactions
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    const [reportStable] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`, {selector: getStableReportSelector});
    const reportsParentHierarchy = useReportsParentHierarchy(reportIDFromRoute);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(report?.policyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [reportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportIDFromRoute}`);
    const [reportPaginationState] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportIDFromRoute}`);
    const reportID = report?.reportID;

    const {reportActions: unfilteredReportActions, hasNewerActions, hasOlderActions} = usePaginatedReportActions(reportID, linkedReportActionID);
    const {draftReportAction, isDraftPendingCompletion} = useConciergeDraft();
    const draftReportActionID = draftReportAction?.reportActionID;

    const {reportActions, transactions, hasPendingDeletionTransaction, reportTransactionIDs, reportActionIDs} = useMoneyRequestReportData(
        reportIDFromRoute,
        unfilteredReportActions,
        isOffline,
    );
    const showReportActionsLoadingState = reportLoadingState?.isLoadingInitialReportActions && !reportLoadingState?.hasOnceLoadedReportActions;
    const isInitialReportLoadPending = !isOffline && isReportLoadPending && !reportLoadingState?.hasOnceLoadedReportActions;
    // A stored report opens before its first load. The loading state is read directly, because a failed load doesn't bring the read time or the missing comments.
    const shouldWaitForFirstLoad = !reportLoadingState?.hasOnceLoadedReportActions && isUnreadStateIncomplete(report, unfilteredReportActions);
    // The first load can bring only a part of the missing comments, so the hold lasts until the newest page is in
    const [isHeldForFirstLoad, setIsHeldForFirstLoad] = useState(shouldWaitForFirstLoad);
    const shouldHoldForFirstLoad = shouldWaitForFirstLoad || (isHeldForFirstLoad && hasNewerActions);
    if (shouldHoldForFirstLoad !== isHeldForFirstLoad) {
        setIsHeldForFirstLoad(shouldHoldForFirstLoad);
    }
    const wasHeldForFirstLoad = usePrevious(isHeldForFirstLoad);
    // False when newer pages were already missing on opening, for example from a link to an older comment. Then only reaching the end reads the report.
    const [wasOpenedAtNewest] = useState(!hasNewerActions);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.chatReportID)}`);

    // Set when the report is opened from an "X Replies" link, which should land on the latest message
    const shouldScrollToLatestOnOpen = route?.params?.[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST] === 'true';
    const scrolledToLatestOnOpenForReportIDRef = useRef<string | undefined>(undefined);

    const parentReportAction = useParentReportAction(report);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});

    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    // A table shows comments on the report, not on the inline expense thread.
    const transactionThreadReportID = shouldUseSingleExpenseTableView ? undefined : getOneTransactionThreadReportID(report, chatReport, reportActions, false, reportTransactionIDs);
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`);

    const isReportArchived = useReportIsArchived(reportID);
    const canPerformWriteAction = canUserPerformWriteAction(report, isReportArchived);

    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: reportNameValuePairsSelector,
    });
    const shouldShowHarvestCreatedAction = isHarvestCreatedExpenseReport(reportNameValuePairs?.origin, reportNameValuePairs?.originalID);
    const isInvoiceLinkedToBill = isLinkedToBillSelector(reportNameValuePairs);

    const {visibleReportActions, visibleReportActionsNewestFirst, lastAction, firstVisibleReportActionID} = useMoneyRequestReportVisibleActions({
        reportID,
        reportActions,
        reportTransactionIDs,
        canPerformWriteAction: !!canPerformWriteAction,
        shouldShowCreatedAction: shouldShowHarvestCreatedAction || isBillPayReport(reportStable, isInvoiceLinkedToBill),
        isOffline,
        isWaitingOnBankAccount: !!report?.isWaitingOnBankAccount,
    });

    const listRef = useActionListRef();
    const didLayout = useRef(false);

    const lastVisibleActionCreated = getReportLastVisibleActionCreated(report, transactionThreadReport);
    const hasNewestReportAction = lastAction?.created === lastVisibleActionCreated;

    const conciergeFeedbackForReportActionID = reportNameValuePairs?.conciergeFeedbackForReportActionID;

    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});

    // An agent account can be opened through Copilot, and the agent must not rate its own replies
    const actorAccountIDs = [...new Set(visibleReportActionsNewestFirst.map((action) => action.actorAccountID))].filter((accountID) => accountID !== currentUserAccountID);
    const [customAgentAccountIDs = getEmptyArray<number>()] = usePersonalDetailsByIDs(actorAccountIDs, getCustomAgentAccountIDs);

    // Skip inside the thread the backend opens after a thumbs down, while a Concierge answer is still streaming, and while newer actions are not loaded because the newest reply may not be in the list yet
    const latestConciergeFeedbackActionIDs =
        conciergeFeedbackForReportActionID || isDraftPendingCompletion || hasNewerActions
            ? getEmptyArray<string>()
            : getFeedbackPromptActionIDs(visibleReportActionsNewestFirst, reportActionIDs, customAgentAccountIDs);

    const {onStartReached, onEndReached} = useMoneyRequestReportPagination({
        reportID,
        reportActions,
        transactionThreadReportID,
        hasOlderActions,
        hasNewerActions,
        isOffline,
        reportPaginationState,
        reportLoadingState,
    });

    const [hasScrolledOverThreshold, setHasScrolledOverThreshold] = useState(false);

    const {unreadMarkerReportActionID} = useUnreadMarker({
        reportID: reportID ?? reportIDFromRoute ?? '',
        sortedVisibleReportActions: visibleReportActions,
        isReversed: true,
        sortedReportActions: reportActions,
        oldestUnreadReportActionID: undefined,
        // Comments that come with the first load, or with the newer pages after it, are unread history, not messages the user saw arrive
        isScrolledOverThreshold: hasScrolledOverThreshold || wasHeldForFirstLoad,
        hasOnceLoadedReportActions: !!reportLoadingState?.hasOnceLoadedReportActions,
        shouldWaitForFirstLoad,
    });

    const {
        displayReportActions,
        canonicalIndexByReportActionID,
        runsByAnchorReportActionID,
        expandedSystemMessageReportActionIDs,
        unreadMarkerReportActionIndex,
        expandSystemMessageRun,
        focusRequestedReportActionID,
        onExpandedSystemMessageReady,
    } = useReportActionsPresentation({
        visibleReportActions,
        linkedReportActionID,
        unreadMarkerReportActionID,
    });

    const {markNewestActionAsRead, completeSkippedMarkAsRead} = useMarkAsRead({
        reportID: reportID ?? reportIDFromRoute ?? '',
        transactionThreadReport,
        sortedVisibleReportActions: visibleReportActionsNewestFirst,
        sortedReportActions: reportActions,
        // A read held back for the first load is done once the newest comments are in, as it would have been on opening, even when the report is longer than the panel
        isScrolledToEnd: !hasScrolledOverThreshold || (wasOpenedAtNewest && wasHeldForFirstLoad),
        // A read before the first load would also cover the comments that load brings, which the user has not seen
        hasNewerActions: hasNewerActions || shouldWaitForFirstLoad,
        scopeKey: 'moneyRequestReport',
        shouldRequireScreenFocus: true,
    });

    const {
        isFloatingMessageCounterVisible,
        trackVerticalScrolling,
        onViewableItemsChanged,
        scrollToLatestMessages,
        onListContentSizeChange,
        onListScrollBeginDrag,
        updateLastItemIndex,
        scrollToBottom,
        onListLayout: syncBottomOffsetFromLayout,
    } = useMoneyRequestReportScroll({
        reportID,
        resetKey: reportID ?? reportIDFromRoute ?? '',
        visibleReportActions,
        reportActionsLength: reportActions.length,
        lastAction,
        hasNewestReportAction,
        hasNewerActions,
        unreadMarkerReportActionIndex,
        onScrolledOverThresholdChange: setHasScrolledOverThreshold,
        // A jump to the latest message, for example from an "X Replies" link, must not mark the report as read before the first load either
        markNewestActionAsRead: shouldWaitForFirstLoad ? completeSkippedMarkAsRead : markNewestActionAsRead,
        completeSkippedMarkAsRead,
        fullPolicySnapshot: report?.policyID && fullPolicySnapshotLastModified ? {policyID: report.policyID, lastModified: fullPolicySnapshotLastModified} : undefined,
    });

    const [editScrollRequestID, setEditScrollRequestID] = useState(0);
    const completedEditScrollRequestIDRef = useRef(0);
    const requestScrollToNewestAfterEdit = () => {
        // Force a layout commit even when closing the editor leaves the row's height unchanged.
        setEditScrollRequestID((requestID) => requestID + 1);
    };
    const onCommitLayoutEffect = () => {
        if (editScrollRequestID <= completedEditScrollRequestIDRef.current) {
            return;
        }
        completedEditScrollRequestIDRef.current = editScrollRequestID;
        scrollToBottom();
    };

    // Wait for the actions to arrive before jumping, and clear the route param afterwards so a later remount
    // doesn't yank the user back down.
    useEffect(() => {
        if (!shouldScrollToLatestOnOpen || scrolledToLatestOnOpenForReportIDRef.current === reportIDFromRoute || visibleReportActions.length === 0) {
            return;
        }
        scrolledToLatestOnOpenForReportIDRef.current = reportIDFromRoute;
        scrollToLatestMessages();
        Navigation.setParams({[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST]: undefined});
    }, [shouldScrollToLatestOnOpen, visibleReportActions.length, scrollToLatestMessages, reportIDFromRoute]);

    const renderReportAction = (reportAction: OnyxTypes.ReportAction, indexWithinReportActions: number) => {
        const canonicalIndex = canonicalIndexByReportActionID.get(reportAction.reportActionID) ?? indexWithinReportActions;
        const systemMessageRun = runsByAnchorReportActionID.get(reportAction.reportActionID);
        const previousReportAction = indexWithinReportActions > 0 ? displayReportActions.at(indexWithinReportActions - 1) : undefined;
        const previousRun = previousReportAction ? runsByAnchorReportActionID.get(previousReportAction.reportActionID) : undefined;
        const isAfterCollapsedRun = indexWithinReportActions > 0 && !!previousRun && !previousRun.isExpanded;

        const displayAsGroup =
            !isAfterCollapsedRun &&
            !shouldKeepBillPayActorHeader(reportAction, previousReportAction, reportStable, isInvoiceLinkedToBill) &&
            !isConsecutiveChronosAutomaticTimerAction(visibleReportActions, canonicalIndex, chatIncludesChronosWithID(reportAction?.reportID), isOffline) &&
            hasNextActionMadeBySameActor(visibleReportActions, canonicalIndex, isOffline);
        const shouldDisableContextMenuForConciergeDraft = isDraftPendingCompletion && draftReportActionID === reportAction.reportActionID;
        const isNewestReportAction = indexWithinReportActions === displayReportActions.length - 1;

        return (
            <ReportActionScrollToNewestContext.Provider value={requestScrollToNewestAfterEdit}>
                <ReportActionPositionContextProvider
                    index={indexWithinReportActions}
                    isNewest={isNewestReportAction}
                >
                    {systemMessageRun && !systemMessageRun.isExpanded ? (
                        <CollapsedSystemMessages
                            count={systemMessageRun.reportActionIDs.length}
                            earliestReportAction={systemMessageRun.earliestReportAction}
                            report={reportStable}
                            onPress={() => expandSystemMessageRun(systemMessageRun.reportActionIDs)}
                            unreadMarkerReportActionID={
                                unreadMarkerReportActionID && systemMessageRun.reportActionIDs.includes(unreadMarkerReportActionID) ? unreadMarkerReportActionID : undefined
                            }
                        />
                    ) : (
                        <ReportActionsListItemRenderer
                            reportAction={reportAction}
                            parentReportAction={parentReportAction}
                            parentReportActionForTransactionThread={EmptyParentReportActionForTransactionThread}
                            report={reportStable}
                            transactionThreadReport={transactionThreadReport}
                            chatReport={chatReport}
                            displayAsGroup={displayAsGroup}
                            shouldDisplayNewMarker={reportAction.reportActionID === unreadMarkerReportActionID}
                            shouldDisplayReplyDivider={visibleReportActions.length > 1}
                            isFirstVisibleReportAction={firstVisibleReportActionID === reportAction.reportActionID}
                            shouldHideThreadDividerLine
                            linkedReportActionID={linkedReportActionID}
                            isHarvestCreatedExpenseReport={shouldShowHarvestCreatedAction}
                            shouldDisableContextMenuForConciergeDraft={shouldDisableContextMenuForConciergeDraft}
                            isLatestConciergeFeedbackAction={latestConciergeFeedbackActionIDs.includes(reportAction.reportActionID)}
                            reportsParentHierarchy={reportsParentHierarchy}
                            onExpandedSystemMessageReady={
                                reportAction.reportActionID === focusRequestedReportActionID ? (target) => onExpandedSystemMessageReady(reportAction.reportActionID, target) : undefined
                            }
                        />
                    )}
                </ReportActionPositionContextProvider>
            </ReportActionScrollToNewestContext.Provider>
        );
    };

    const reportActionsExtraData = [
        draftReportActionID,
        isDraftPendingCompletion,
        latestConciergeFeedbackActionIDs,
        expandedSystemMessageReportActionIDs,
        unreadMarkerReportActionID,
        focusRequestedReportActionID,
    ];

    /**
     * Runs when the FlatList finishes laying out
     */
    const recordTimeToMeasureItemLayout = () => {
        if (didLayout.current || !reportIDFromRoute) {
            return;
        }

        didLayout.current = true;

        markOpenReportEnd(reportIDFromRoute, report, {warm: true});
    };

    const onListLayout = (event: LayoutChangeEvent) => {
        syncBottomOffsetFromLayout(event);
        recordTimeToMeasureItemLayout();
    };

    const isReportEmpty = visibleReportActions.length === 0 && transactions.length === 0 && !isInitialReportLoadPending;
    const showEmptyState = isReportEmpty;

    if (!report) {
        return null;
    }

    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({
        policy,
        report,
        isTrackIntentUser,
        rules,
    });

    // The narrow layout puts its selection controls in a header above the list, while the wide layout floats a bar over
    // the end of it. The floating bar has to follow the list here rather than lead it, or Tab reaches it only after the
    // rest of the app has been walked through and wrapped back around.
    const selectionToolbar = (
        <SelectionToolbar
            reportID={report.reportID}
            transactions={transactions}
            reportActions={reportActions}
        />
    );

    return (
        <View style={[styles.flex1]}>
            {shouldUseNarrowLayout && selectionToolbar}
            <View style={[styles.flex1, styles.justifyContentEnd, styles.overflowHidden]}>
                <FloatingMessageCounter
                    hasNewMessages={!!unreadMarkerReportActionID}
                    isActive={isFloatingMessageCounterVisible}
                    onClick={scrollToLatestMessages}
                    shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
                />
                {/* Exactly one of these two branches is active at a time:
                    1. showEmptyState — genuinely empty report
                    2. !isReportEmpty — report has data, render the FlashList */}
                {showEmptyState && (
                    <MoneyRequestReportEmptyStateView
                        report={report}
                        policy={policy}
                        onLayout={onLayout}
                    />
                )}
                {!isReportEmpty && !!reportStable && (
                    <MoneyRequestReportTransactionList
                        report={reportStable}
                        onLayout={onLayout}
                        transactions={transactions}
                        newTransactions={newTransactions}
                        hasPendingDeletionTransaction={hasPendingDeletionTransaction}
                        reportActions={reportActions}
                        policy={policy}
                        hasComments={visibleReportActions.length > 0}
                        isLoadingInitialReportActions={showReportActionsLoadingState}
                        visibleReportActions={displayReportActions}
                        renderReportAction={renderReportAction}
                        reportActionsExtraData={reportActionsExtraData}
                        linkedReportActionID={linkedReportActionID}
                        focusRequestedReportActionID={focusRequestedReportActionID}
                        listRef={listRef}
                        onLastItemIndexChange={updateLastItemIndex}
                        accessibilityLabel={translate('sidebarScreen.listOfChatMessages')}
                        onListLayout={onListLayout}
                        onCommitLayoutEffect={onCommitLayoutEffect}
                        onScroll={trackVerticalScrolling}
                        onScrollBeginDrag={onListScrollBeginDrag}
                        onContentSizeChange={onListContentSizeChange}
                        onViewableItemsChanged={onViewableItemsChanged}
                        onEndReached={onEndReached}
                        onStartReached={onStartReached}
                        // 20px between the report header and the first row of content, which is the report field inputs when the report has fields.
                        contentContainerStyle={[styles.pt5, shouldReserveBulkActionBarSpace && styles.bulkActionBarListSpacing]}
                        isLoadingInitialActions={isInitialReportLoadPending}
                        /* This list is not inverted, so the footer is the bottom of the message feed —
                           the same position the indicator occupies in ReportActionsList. */
                        listFooterComponent={<ConciergeThinkingMessage reportID={report.reportID} />}
                    />
                )}
            </View>
            {!shouldUseNarrowLayout && selectionToolbar}
        </View>
    );
}

function MoneyRequestReportActionsList({onLayout, newTransactions}: MoneyRequestReportListProps) {
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const reportIDFromRoute = route?.params?.reportID;

    return (
        <MoneyRequestReportActionsListContent
            key={reportIDFromRoute ?? ''}
            reportIDFromRoute={reportIDFromRoute}
            onLayout={onLayout}
            newTransactions={newTransactions}
        />
    );
}

export default MoneyRequestReportActionsList;
