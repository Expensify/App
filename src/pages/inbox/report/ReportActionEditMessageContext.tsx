import type {TextSelection} from '@components/Composer/types';

import useTransactionThreadReportID from '@hooks/useTransactionThreadReportID';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {Dispatch, SetStateAction} from 'react';
import type {ValueOf} from 'type-fest';

import React, {createContext, useContext, useEffectEvent, useLayoutEffect, useReducer, useRef} from 'react';

import useActiveDraftReportAction from './useActiveDraftReportAction';
import useDebouncedSaveReportActionDraft from './useDebouncedSaveReportActionDraft';

function noop() {
    return null;
}

/** Whether the report is currently being edited, is already submitted or is not editing any m */
type ReportActionEditMessageState = ValueOf<typeof CONST.REPORT_ACTION_EDIT_MESSAGE_STATE>;

type ReportActionActiveEdit = {
    editingReportID: string | null;
    editingReportActionID: string | null;
    editingReportAction: OnyxTypes.ReportAction | null;
    editingMessage: string | null;
};

type ReportActionEditMessageContextValue = ReportActionActiveEdit & {
    currentEditMessageSelection: TextSelection | null;
    editingState: ReportActionEditMessageState;
};

type ReportActionEditMessageContextActions = {
    setEditingMessage: Dispatch<SetStateAction<string | null>>;
    setCurrentEditMessageSelection: Dispatch<SetStateAction<TextSelection | null>>;
    isActiveEdit: () => boolean;
    debouncedSaveReportActionDraft: ReturnType<typeof useDebouncedSaveReportActionDraft>['saveDraft'];
    isEditDraftSavePending: React.RefObject<boolean>;
    submitEdit: () => boolean;
    stopEditing: () => boolean;
};

const ReportActionEditMessageContext = createContext<ReportActionEditMessageContextValue>({
    editingState: CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.OFF,
    editingReportID: null,
    editingReportActionID: null,
    editingReportAction: null,
    editingMessage: null,
    currentEditMessageSelection: null,
});

/**
 * The report action currently being edited, if any.
 *
 * Deliberately its own context holding a bare ID rather than being read off the edit-state value above: that value is a
 * fresh object on every keystroke and selection change, so a list subscribing to it would rebuild its props for the
 * whole history while the user types. A primitive value only notifies consumers when the edited action itself changes.
 */
const ReportActionEditingReportActionIDContext = createContext<string | null>(null);

const ReportActionEditMessageActionsContext = createContext<ReportActionEditMessageContextActions>({
    setEditingMessage: noop,
    setCurrentEditMessageSelection: noop,
    isActiveEdit: () => false,
    debouncedSaveReportActionDraft: noop,
    isEditDraftSavePending: {current: false},
    submitEdit: () => false,
    stopEditing: () => false,
});

type ReportActionEditMessageContextProviderProps = {
    reportID: string | undefined;
    /**
     * When set, drafts for edits that render on money-request views but persist under the
     * one-transaction thread report are wired into this provider. Omit on non-money-request
     * screens, or supply the effective ID from `useTransactionThreadReportID` /
     * `ReportScreenEditMessageProviderWithTransactionThread`.
     */
    effectiveTransactionThreadReportID?: string;
    children: React.ReactNode;
};

type EditSessionTarget = {
    editingReportID: string | null;
    editingReportActionID: string;
};

type EditSession =
    | {editingState: typeof CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.OFF; target: null; editingMessage: null; selection: null}
    | {
          editingState: typeof CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.EDITING | typeof CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.SUBMITTED;
          target: EditSessionTarget;
          editingMessage: string | null;
          selection: TextSelection | null;
      };

type EditSessionEvent =
    | {type: 'reconcile'; activeDraft: ReturnType<typeof useActiveDraftReportAction>}
    | {type: 'message'; target: EditSessionTarget | null; message: SetStateAction<string | null>}
    | {type: 'selection'; target: EditSessionTarget | null; selection: SetStateAction<TextSelection | null>}
    | {type: 'submit' | 'stop'; target: EditSessionTarget | null};

const OFF_EDIT_SESSION: EditSession = {editingState: CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.OFF, target: null, editingMessage: null, selection: null};

function reduceEditSession(state: EditSession, event: EditSessionEvent): EditSession {
    if (event.type === 'reconcile') {
        const {activeDraft} = event;
        if (!activeDraft) {
            return OFF_EDIT_SESSION;
        }

        return {
            editingState: CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.EDITING,
            target: {editingReportID: activeDraft.editingReportID, editingReportActionID: activeDraft.editingReportActionID},
            editingMessage: activeDraft.draftMessage,
            selection: {start: activeDraft.draftMessage.length, end: activeDraft.draftMessage.length},
        };
    }

    // Delayed input callbacks belong to the session that created them, even when the next session edits the same action.
    if (state.editingState !== CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.EDITING || state.target !== event.target) {
        return state;
    }

    switch (event.type) {
        case 'stop':
            return OFF_EDIT_SESSION;
        case 'submit':
            return {...state, editingState: CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.SUBMITTED};
        case 'message':
            return {...state, editingMessage: typeof event.message === 'function' ? event.message(state.editingMessage) : event.message};
        case 'selection':
            return {...state, selection: typeof event.selection === 'function' ? event.selection(state.selection) : event.selection};
        default: {
            const exhaustiveEvent: never = event;
            return exhaustiveEvent;
        }
    }
}

function ReportActionEditMessageContextProvider({reportID, effectiveTransactionThreadReportID, children}: ReportActionEditMessageContextProviderProps) {
    const activeDraftEditResolution = useActiveDraftReportAction({effectiveTransactionThreadReportID, reportID});

    const [editSession, dispatch] = useReducer(reduceEditSession, OFF_EDIT_SESSION);
    // Initialize a different target before rendering its editor. A write to the same Onyx draft can lag behind typing.
    if (
        editSession.target?.editingReportID !== activeDraftEditResolution?.editingReportID ||
        editSession.target?.editingReportActionID !== activeDraftEditResolution?.editingReportActionID
    ) {
        dispatch({type: 'reconcile', activeDraft: activeDraftEditResolution});
    }

    const editingReportID = activeDraftEditResolution?.editingReportID ?? null;
    const editingReportActionID = activeDraftEditResolution?.editingReportActionID ?? null;
    const editingReportAction = activeDraftEditResolution?.editingReportAction ?? null;
    const {editingState, target, editingMessage, selection: currentEditMessageSelection} = editSession;
    const activeTargetRef = useRef<EditSessionTarget | null>(null);
    // Both editors write the same draft. Resizing can unmount the inline input before its debounce expires.
    const {saveDraft: debouncedSaveReportActionDraft, isSavePending: isEditDraftSavePending, cancelSaveDraft} = useDebouncedSaveReportActionDraft();
    const cancelPreviousDraftSave = useEffectEvent(cancelSaveDraft);
    useLayoutEffect(() => {
        cancelPreviousDraftSave();
        activeTargetRef.current = target;
        return () => {
            activeTargetRef.current = null;
        };
    }, [target]);

    const setEditingMessage: ReportActionEditMessageContextActions['setEditingMessage'] = (message) => {
        dispatch({type: 'message', target, message});
    };

    const setCurrentEditMessageSelection: ReportActionEditMessageContextActions['setCurrentEditMessageSelection'] = (selection) => {
        dispatch({type: 'selection', target, selection});
    };

    const isActiveEdit = () => target !== null && activeTargetRef.current === target;
    const finishEdit = (type: 'submit' | 'stop') => {
        // Two input events can arrive before React commits. Only the first may edit the message or clear its draft.
        if (!isActiveEdit()) {
            return false;
        }
        activeTargetRef.current = null;
        cancelSaveDraft();
        dispatch({type, target});
        return true;
    };

    const reportActionEditMessageContextValue: ReportActionEditMessageContextValue = {
        editingState,
        editingReportID,
        editingReportActionID,
        editingReportAction,
        editingMessage,
        currentEditMessageSelection,
    };

    const actions: ReportActionEditMessageContextActions = {
        setEditingMessage,
        setCurrentEditMessageSelection,
        isActiveEdit,
        debouncedSaveReportActionDraft,
        isEditDraftSavePending,
        submitEdit: () => finishEdit('submit'),
        stopEditing: () => finishEdit('stop'),
    };

    return (
        <ReportActionEditMessageContext.Provider value={reportActionEditMessageContextValue}>
            <ReportActionEditMessageActionsContext.Provider value={actions}>
                <ReportActionEditingReportActionIDContext.Provider value={editingReportActionID}>{children}</ReportActionEditingReportActionIDContext.Provider>
            </ReportActionEditMessageActionsContext.Provider>
        </ReportActionEditMessageContext.Provider>
    );
}

type ReportScreenEditMessageProviderWithTransactionThreadProps = {
    reportID: string | undefined;
    children: React.ReactNode;
};

/** Wires `effectiveTransactionThreadReportID` from `useTransactionThreadReportID` for money-request report views. */
function ReportScreenEditMessageProviderWithTransactionThread({reportID, children}: ReportScreenEditMessageProviderWithTransactionThreadProps) {
    const {effectiveTransactionThreadReportID} = useTransactionThreadReportID(reportID);
    return (
        <ReportActionEditMessageContextProvider
            effectiveTransactionThreadReportID={effectiveTransactionThreadReportID}
            reportID={reportID}
        >
            {children}
        </ReportActionEditMessageContextProvider>
    );
}

function useReportActionActiveEdit() {
    return useContext(ReportActionEditMessageContext);
}

function useReportActionActiveEditActions() {
    return useContext(ReportActionEditMessageActionsContext);
}

/** Subscribes to which action is being edited only, so the subscribing list is left alone while the user types in the editor. */
function useEditingReportActionID() {
    return useContext(ReportActionEditingReportActionIDContext);
}

export {ReportActionEditMessageContextProvider, ReportScreenEditMessageProviderWithTransactionThread, useReportActionActiveEdit, useReportActionActiveEditActions, useEditingReportActionID};
export type {ReportActionEditMessageState};
