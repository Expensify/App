import type {ComposerRef, TextSelection} from '@components/Composer/types';

import useShouldEditInComposer from '@pages/inbox/report/useShouldEditInComposer';

import CONST from '@src/CONST';

import type {RefObject} from 'react';

import {useEffect, useRef} from 'react';

import {useComposerEditActions, useComposerEditState} from './ComposerContext';
import ReportActionComposeUtils from './ReportActionComposeUtils';
import updateNativeTextInputValue from './updateNativeTextInputValue';

type UseEditComposerToggleProps = {
    selection: TextSelection;
    composerRef: RefObject<ComposerRef | null>;
    getPendingComment?: () => string | undefined;

    /** Handle changing the selection of the composer */
    onSelectionChange?: (selection: TextSelection) => void;

    /** Handle focusing the composer */
    onFocus?: () => void;

    /** Handle changing the value of the composer */
    onValueChange?: (value: string) => void;
};

type EditPlacement = {
    surface: 'none' | 'inline' | 'composer';
    reportID: string | null;
    actionID: string | null;
};

/** Switch the bottom input between the new comment and the edited message, keeping each selection with its draft. */
function useEditComposerToggle({selection, composerRef, getPendingComment, onFocus, onValueChange, onSelectionChange}: UseEditComposerToggleProps) {
    const shouldEditInComposer = useShouldEditInComposer();
    const {editingState, editingReportID, editingReportActionID, editingMessage, currentEditMessageSelection, draftComment} = useComposerEditState();
    const {setDidResetComposerHeightWhileEditing} = useComposerEditActions();

    const activeSurface = shouldEditInComposer ? 'composer' : 'inline';
    const surface = editingState === CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.OFF ? 'none' : activeSurface;
    const previousEditRef = useRef<EditPlacement>({surface, reportID: null, actionID: null});
    const normalDraftRef = useRef<{selection: TextSelection; pendingText?: string; storedText?: string} | null>(null);

    useEffect(() => {
        // Keep the last editing surface until Onyx removes the submitted draft.
        if (editingState === CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.SUBMITTED) {
            return;
        }

        const previous = previousEditRef.current;
        previousEditRef.current = {surface, reportID: editingReportID, actionID: editingReportActionID};
        const targetChanged = previous.reportID !== editingReportID || previous.actionID !== editingReportActionID;
        if (surface === previous.surface && !targetChanged) {
            return;
        }

        const applyComposerValue = (value: string, savedSelection: TextSelection | null, shouldForceNativeValueUpdate: boolean) => {
            const nextSelection = savedSelection ?? {start: value.length, end: value.length};
            onValueChange?.(value);
            updateNativeTextInputValue({text: value, shouldForceNativeValueUpdate, composerRef});
            onSelectionChange?.(nextSelection);
            ReportActionComposeUtils.updateNativeSelectionValue(composerRef, nextSelection.start, nextSelection.end ?? nextSelection.start);
        };

        if (previous.surface === 'composer' && surface !== 'composer') {
            // A quick resize can finish before the normal comment saves. A newer stored draft can also arrive from another tab.
            const suspendedDraft = normalDraftRef.current;
            const pendingText = suspendedDraft?.storedText === draftComment ? suspendedDraft?.pendingText : undefined;
            applyComposerValue(pendingText ?? draftComment ?? '', suspendedDraft?.selection ?? null, surface === 'none');
            if (surface === 'none') {
                setDidResetComposerHeightWhileEditing(false);
            }
        }

        if (surface === 'none') {
            normalDraftRef.current = null;
            if (previous.surface !== 'none') {
                onFocus?.();
            }
            return;
        }
        if (surface !== 'composer') {
            return;
        }

        // The user can move the normal cursor while editing inline, right up until the window narrows.
        if (previous.surface !== 'composer') {
            normalDraftRef.current = {selection, pendingText: getPendingComment?.(), storedText: draftComment};
        }
        const editSelection = previous.surface === 'none' ? null : currentEditMessageSelection;
        applyComposerValue(editingMessage ?? '', editSelection, previous.surface !== 'inline');
        onFocus?.();
    }, [
        surface,
        editingReportID,
        editingReportActionID,
        editingState,
        editingMessage,
        currentEditMessageSelection,
        draftComment,
        getPendingComment,
        selection,
        composerRef,
        onValueChange,
        onSelectionChange,
        onFocus,
        setDidResetComposerHeightWhileEditing,
    ]);
}

export default useEditComposerToggle;
