import useBackfillWhenNoVisibleActions from '@hooks/useBackfillWhenNoVisibleActions';
import useCopySelectionEvent from '@hooks/useCopySelectionEvent';
import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useOnyx from '@hooks/useOnyx';
import usePendingConciergeResponse from '@hooks/usePendingConciergeResponse';
import useReportActionsListModel from '@hooks/useReportActionsListModel';

import {useConciergeChatHistoryActions} from '@pages/inbox/ConciergeChatHistoryContext';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isLoadingInitialReportActionsSelector} from '@src/selectors/ReportMetaData';

import type {ReactNode} from 'react';

import React, {useEffect, useState} from 'react';

import AskConciergeWelcome from './AskConciergeWelcome';
import {computeReportActionsSkeletonState, ReportActionsListActionsContext, ReportActionsListStateContext} from './ReportActionsListContext';
import ReportActionsLoadingSkeleton from './ReportActionsLoadingSkeleton';

type ReportActionsSkeletonGuardProps = {
    /** The ID of the report to display actions for */
    reportID: string;

    /** The report-actions list content, rendered only once content is ready */
    children: ReactNode;

    /** Whether the expense view can render a cached draft during its first load. */
    canShowCachedExpense?: boolean;
};

/**
 * Skeleton gate for the report-actions list, modeled on `ReportNotFoundGuard`. Owns the data pipeline
 * (`useReportActionsListModel`) and the skeleton decision, returning either the skeleton or `children`
 * (wrapped in `ReportActionsListStateContext`/`ReportActionsListActionsContext` so they render from the same
 * pipeline). Skeleton-phase effects live in dedicated hooks here because `children` isn't mounted yet; the
 * list's UI-close hooks live in `children`, so they can't run while the skeleton shows.
 *
 */
function ReportActionsSkeletonGuard({reportID, children, canShowCachedExpense}: ReportActionsSkeletonGuardProps) {
    const isReportLoadPending = useIsReportLoadPending(reportID);
    const {readinessSignals, state, actions} = useReportActionsListModel(reportID, isReportLoadPending);
    const [initialDisplay, setInitialDisplay] = useState<'loaded' | {draftThreadID: string}>();
    const draftThreadID = initialDisplay === 'loaded' ? undefined : initialDisplay?.draftThreadID;
    const [isLoadingDraftThread] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${draftThreadID}`, {selector: isLoadingInitialReportActionsSelector});
    const {shouldShowLoadingSkeleton, shouldShowDerivedTimingSkeleton, isShowingPendingDraft} = computeReportActionsSkeletonState(readinessSignals, !!initialDisplay, canShowCachedExpense);
    const isListDisplayed = !shouldShowLoadingSkeleton && !shouldShowDerivedTimingSkeleton;
    // Remember for this mount that the list is on screen, so a load that resumes on reconnect doesn't remount it and lose the scroll position.
    if (isListDisplayed && !initialDisplay) {
        // Keep the original thread ID because the draft stops qualifying as soon as either load finishes.
        const threadID = state.transactionThreadReport?.reportID;
        setInitialDisplay(isShowingPendingDraft && threadID ? {draftThreadID: threadID} : 'loaded');
    } else if (draftThreadID && state.hasReportLoadFinished && readinessSignals.hasLoadedFromServer && isLoadingDraftThread === false) {
        setInitialDisplay('loaded');
    }
    const shouldDeferDraftRead = !!draftThreadID;

    const {isMissingReportActions, hasOlderActions, hasNewerActions, isOffline, isLoadingOlderReportActions, hasLoadingOlderReportActionsError, oldestReportActionID} = readinessSignals;

    // Side effects that must run whenever the chat list is shown, including while the skeleton renders.
    useCopySelectionEvent();
    usePendingConciergeResponse(reportID);

    // Opening the chat marks the unread message as read, so expand the history to keep it on screen afterwards.
    const {setShowFullHistory: setConciergeShowFullHistory} = useConciergeChatHistoryActions();
    const {hasUnreadConciergeMessageFromOthers} = readinessSignals;
    useEffect(() => {
        if (!hasUnreadConciergeMessageFromOthers) {
            return;
        }
        setConciergeShowFullHistory(true);
    }, [hasUnreadConciergeMessageFromOthers, setConciergeShowFullHistory]);

    useBackfillWhenNoVisibleActions({
        reportID,
        isMissingReportActions,
        hasOlderActions,
        hasNewerActions,
        isOffline,
        isReportLoadPending,
        isLoadingOlderReportActions,
        hasLoadingOlderReportActionsError,
        oldestReportActionID,
        loadOlderChats: actions.loadOlderChats,
    });

    if ((shouldShowLoadingSkeleton || shouldShowDerivedTimingSkeleton) && state.shouldShowConciergeWelcome) {
        return (
            <AskConciergeWelcome
                reportID={reportID}
                onShowPreviousMessages={actions.handleShowPreviousMessages}
            />
        );
    }

    if (shouldShowLoadingSkeleton) {
        return (
            <ReportActionsLoadingSkeleton
                reportID={reportID}
                skeletonName={CONST.TELEMETRY.CANCELED_BY_SKELETON.SKELETON_GUARD_LOADING}
            />
        );
    }

    if (shouldShowDerivedTimingSkeleton) {
        return (
            <ReportActionsLoadingSkeleton
                reportID={reportID}
                skeletonName={CONST.TELEMETRY.CANCELED_BY_SKELETON.SKELETON_GUARD_DERIVED_TIMING}
                shouldAnimate={false}
            />
        );
    }

    return (
        <ReportActionsListActionsContext.Provider value={actions}>
            <ReportActionsListStateContext.Provider value={{...state, shouldDeferDraftRead}}>{children}</ReportActionsListStateContext.Provider>
        </ReportActionsListActionsContext.Provider>
    );
}

export default ReportActionsSkeletonGuard;
