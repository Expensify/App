import useOnyxState from '@hooks/useOnyxState';

import {isGroupPolicyByType} from '@libs/PolicyUtils';
import type {ConciergeDraftEvent} from '@libs/Pusher/types';

import ONYXKEYS from '@src/ONYXKEYS';
import {policyTypeSelector} from '@src/selectors/Policy';
import type {ReportAction} from '@src/types/onyx';

import React, {createContext, useContext} from 'react';

import {useAgentZeroStatus} from './AgentZeroStatusContext';
import {CONCIERGE_DRAFT_STATUS} from './conciergeDraftState';
import usePusherDraftPacing from './usePusherDraftPacing';

type ConciergeDraftState = {
    draftReportAction: ReportAction | null;
    hasActiveDraft: boolean;
    isDraftPendingCompletion: boolean;
};

type ConciergeDraftActions = {
    clearDraft: () => void;
    /**
     * Apply a draft event from a non-Pusher source (e.g. a local pacer for
     * pregenerated replies). Uses the same reducer as the Pusher path so
     * `reportActionID`-based reconciliation works unchanged.
     */
    dispatchLocalDraftEvent: (event: ConciergeDraftEvent) => void;
    revealDraftFromReportAction: (reportAction: ReportAction) => void;
};

const defaultState: ConciergeDraftState = {
    draftReportAction: null,
    hasActiveDraft: false,
    isDraftPendingCompletion: false,
};

const defaultActions: ConciergeDraftActions = {
    clearDraft: () => {},
    dispatchLocalDraftEvent: () => {},
    revealDraftFromReportAction: () => {},
};

const ConciergeDraftStateContext = createContext<ConciergeDraftState>(defaultState);
const ConciergeDraftActionsContext = createContext<ConciergeDraftActions>(defaultActions);

type ConciergeDraftProviderProps = React.PropsWithChildren<{
    reportID: string;
}>;

function ConciergeDraftProvider({reportID, children}: ConciergeDraftProviderProps) {
    const {isActive} = useAgentZeroStatus();
    const isGroupPolicyReport = useOnyxState((state) => {
        const policyID = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.policyID;
        return !!policyID && isGroupPolicyByType(policyTypeSelector(state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]));
    });
    const {clearDraft, dispatchLocalDraftEvent, draft, revealDraftFromReportAction} = usePusherDraftPacing(reportID, isGroupPolicyReport, isActive);
    const stateValue: ConciergeDraftState = {
        draftReportAction: draft?.reportAction ?? null,
        hasActiveDraft: !!draft?.reportAction,
        isDraftPendingCompletion: !!draft?.reportAction && (draft.status !== CONCIERGE_DRAFT_STATUS.COMPLETED || !!draft.pusherPendingCompletionEvent),
    };
    const actionsValue: ConciergeDraftActions = {
        clearDraft,
        dispatchLocalDraftEvent,
        revealDraftFromReportAction,
    };

    return (
        <ConciergeDraftActionsContext.Provider value={actionsValue}>
            <ConciergeDraftStateContext.Provider value={stateValue}>{children}</ConciergeDraftStateContext.Provider>
        </ConciergeDraftActionsContext.Provider>
    );
}

function useConciergeDraft(): ConciergeDraftState {
    return useContext(ConciergeDraftStateContext);
}

function useConciergeDraftActions(): ConciergeDraftActions {
    return useContext(ConciergeDraftActionsContext);
}

export {ConciergeDraftProvider, useConciergeDraft, useConciergeDraftActions};
