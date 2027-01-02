import type {ReportActionsListActions, ReportActionsListState as ListState, ReportActionsReadinessSignals} from '@hooks/useReportActionsListModel';

import {isOneTransactionReport, isOpenExpenseReport, isUnread} from '@libs/ReportUtils';

import {createContext, useContext} from 'react';

type ReportActionsListState = ListState & {shouldDeferDraftRead: boolean};

/**
 * Carries the render `state` slice from the guard to `ReportActionsList` so the list renders from the same
 * derivations as the skeleton decision without re-subscribing.
 */
const ReportActionsListStateContext = createContext<ReportActionsListState | null>(null);

/**
 * Carries the command handles (load older/newer, show previous messages). Kept on a separate context from
 * the state slice because the handles are referentially stable, so actions-only consumers don't re-render
 * when the state slice churns.
 */
const ReportActionsListActionsContext = createContext<ReportActionsListActions | null>(null);

/** Read the report-actions render state. Throws if used outside the guard's provider. */
function useReportActionsListState(): ReportActionsListState {
    const value = useContext(ReportActionsListStateContext);
    if (value === null) {
        throw new Error('useReportActionsListState must be used within a ReportActionsListStateContext.Provider');
    }
    return value;
}

/** Read the report-actions command handles. Throws if used outside the guard's provider. */
function useReportActionsListActions(): ReportActionsListActions {
    const value = useContext(ReportActionsListActionsContext);
    if (value === null) {
        throw new Error('useReportActionsListActions must be used within a ReportActionsListActionsContext.Provider');
    }
    return value;
}

/**
 * Pure derivation of the two skeleton states from the readiness signals: a loading skeleton and the
 * skeleton shown while the report has no actions to compute visibility from. The guard uses these to decide whether to render the list.
 * `hasDisplayedReportActions` tells whether the calling guard has already rendered this list since it mounted.
 */
function computeReportActionsSkeletonState(readinessSignals: ReportActionsReadinessSignals, hasDisplayedReportActions = false, canShowCachedExpense = false) {
    const {
        report,
        isOffline,
        reportActionIDFromRoute,
        transactionThreadReport,
        isReportArchived,
        isReportTransactionThread,
        shouldWaitForUnreadAnchor,
        isReportLoadPending,
        isWaitingForNewestPage,
        hasOnceLoadedReportActions,
        isLoadingInitialReportActions,
        isLoadingApp,
        reportActionsLength,
        oldestUnreadReportAction,
        isSingleExpenseReport,
        isMissingReportActions,
        hasVisibleReportActionsData,
        derivedIsEmptyReport,
    } = readinessSignals;

    const isReportUnread = isUnread(report, transactionThreadReport, isReportArchived, derivedIsEmptyReport);

    // Before the first successful load, a missing loading-state entry means ReportFetchHandler has not
    // enqueued OpenReport yet. Once a terminal failure writes false, the stored state releases the gate.
    // A list that is already on screen stays mounted when a queued OpenReport resumes on reconnect, because
    // remounting it would discard the scroll position. A new mount still waits, even if the report loaded
    // earlier in this session, so it can open at the first unread message.
    const shouldKeepInitialReportLoadGated = !hasDisplayedReportActions && (isReportLoadPending || (!hasOnceLoadedReportActions && isLoadingInitialReportActions !== false));

    // A new draft with no read timestamp looks unread, but its only row is the expense itself.
    // Never skip an unread position, a linked comment, or a missing page.
    const isShowingPendingDraft =
        canShowCachedExpense &&
        isReportUnread &&
        !hasDisplayedReportActions &&
        isReportLoadPending &&
        !isOffline &&
        !isLoadingApp &&
        !isReportArchived &&
        !hasOnceLoadedReportActions &&
        readinessSignals.canPerformWriteAction &&
        isSingleExpenseReport &&
        readinessSignals.hasOnlyCreatedAction &&
        !isMissingReportActions &&
        hasVisibleReportActionsData &&
        !readinessSignals.hasNewerActions &&
        !readinessSignals.hasOlderActions &&
        !reportActionIDFromRoute &&
        !shouldWaitForUnreadAnchor &&
        !oldestUnreadReportAction &&
        !report?.lastReadTime &&
        !report?.lastMentionedTime &&
        !report?.manuallyMarkedUnreadReportActionID &&
        isOpenExpenseReport(report) &&
        isOneTransactionReport(report) &&
        !!transactionThreadReport?.reportID &&
        !!transactionThreadReport.parentReportActionID &&
        transactionThreadReport.parentReportID === report?.reportID &&
        !transactionThreadReport.lastMentionedTime &&
        !transactionThreadReport.manuallyMarkedUnreadReportActionID;

    // When opening an unread report, it is very likely that the message we will open to is not the latest,
    // which is the only one we will have in cache.
    const isInitiallyLoadingReport = isReportUnread && shouldKeepInitialReportLoadGated && reportActionsLength <= 1 && !isShowingPendingDraft;

    // Same for unread messages, we need to wait for the results from the OpenReport API call
    // if the oldest unread report action is not available yet. Only applies during the *first* load
    // for this report: after `hasOnceLoadedReportActions` is set, a later "mark as unread" must not
    // bring back this loading gate (we are not re-opening the report from a cold cache).
    const isUnreadMessagePageLoadingInitially =
        shouldWaitForUnreadAnchor && !reportActionIDFromRoute && isReportUnread && !oldestUnreadReportAction && !hasOnceLoadedReportActions && shouldKeepInitialReportLoadGated;

    // Once all the above conditions are met, we can consider the report ready.
    const isReportLoading = isInitiallyLoadingReport || isUnreadMessagePageLoadingInitially;
    const isReportReady = isOffline || !isReportLoading;

    const isMissingTransactionThreadReportID = !transactionThreadReport?.reportID;
    const isReportDataIncomplete = isSingleExpenseReport && isMissingTransactionThreadReportID;

    const shouldShowSkeletonForInitialLoad = isReportLoadPending && (isReportDataIncomplete || isMissingReportActions) && !isOffline;

    // Once the list is on screen, an app load that resumes on reconnect must not swap it for a skeleton,
    // because remounting the list would discard the scroll position.
    const shouldShowSkeletonForAppLoad = !!isLoadingApp && !isOffline && !hasDisplayedReportActions;

    // When opening a linked message online, wait for the first load before rendering the list: the batch of
    // actions that arrives right after the initial load shifts the list and breaks the anchor to the linked action.
    const shouldShowSkeletonForLinkedMessageLoad = !!reportActionIDFromRoute && !isOffline && !hasOnceLoadedReportActions && isReportLoadPending;

    // After a jump to the newest messages, the newest page the cache has can be the old one the user just left.
    // Wait for the real one instead of showing the end of that page as if it were the end of the chat.
    const shouldShowSkeletonForNewestPageLoad = isWaitingForNewestPage && !isOffline;

    const shouldShowInitialSkeleton = shouldShowSkeletonForInitialLoad || shouldShowSkeletonForAppLoad || shouldShowSkeletonForLinkedMessageLoad || shouldShowSkeletonForNewestPageLoad;

    // Until the report's actions are loaded, its visibility isn't computed, so an empty list may not mean the report has no visible actions.
    const isWaitingForVisibleReportActions = isMissingReportActions && !hasVisibleReportActionsData;

    const shouldShowLoadingSkeleton = !report || !isReportReady || shouldShowInitialSkeleton;
    const shouldShowDerivedTimingSkeleton = !isReportTransactionThread && isWaitingForVisibleReportActions;

    return {
        shouldShowLoadingSkeleton,
        shouldShowDerivedTimingSkeleton,
        isShowingPendingDraft,
    };
}

export {ReportActionsListStateContext, ReportActionsListActionsContext, useReportActionsListState, useReportActionsListActions, computeReportActionsSkeletonState};
