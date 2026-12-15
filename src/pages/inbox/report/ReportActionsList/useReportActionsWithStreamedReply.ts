/** Shares the temporary reply and its handoff to the saved action across report feeds. */
import {useConciergeDraft, useConciergeDraftActions} from '@pages/inbox/ConciergeDraftContext';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import {useEffect} from 'react';

import getReportActionsWithStreamedReply from './getReportActionsWithStreamedReply';

function useReportActionsWithStreamedReply(sortedVisibleReportActions: ReportAction[], sortedAllReportActions: ReportAction[] | undefined) {
    const {draftReportAction, isDraftPendingCompletion} = useConciergeDraft();
    const {clearDraft, revealDraftFromReportAction} = useConciergeDraftActions();

    const persistedDraftReportAction = draftReportAction
        ? (sortedAllReportActions ?? sortedVisibleReportActions).find(
              (action) => action.reportActionID === draftReportAction.reportActionID && action.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
          )
        : undefined;

    const {reportActionsWithStreamedReply: renderedVisibleReportActions, isSyntheticDraftVisible} = getReportActionsWithStreamedReply({
        sortedVisibleReportActions,
        draftReportAction,
        isDraftPendingCompletion,
        hasPersistedDraft: !!persistedDraftReportAction,
    });

    useEffect(() => {
        if (!draftReportAction || isSyntheticDraftVisible) {
            return;
        }

        clearDraft();
    }, [clearDraft, draftReportAction, isSyntheticDraftVisible]);

    useEffect(() => {
        if (!isDraftPendingCompletion || !draftReportAction || !persistedDraftReportAction) {
            return;
        }

        // The persisted action is the durable completion signal when a terminal Pusher event is missed.
        // Reconcile by action ID even when its HTML is byte-identical to the last streamed draft.
        revealDraftFromReportAction(persistedDraftReportAction);
    }, [draftReportAction, isDraftPendingCompletion, persistedDraftReportAction, revealDraftFromReportAction]);

    return {renderedVisibleReportActions, isSyntheticDraftVisible, draftReportAction, isDraftPendingCompletion};
}

export default useReportActionsWithStreamedReply;
