/**
 * Runs the Workspaces list scroll effects that only apply while the list screen is focused: scrolling to a
 * just-duplicated workspace and scrolling to the top when the list gets its first workspace. It owns the focus read,
 * so a focus change re-renders this component and not the whole list page.
 */
import type {TableHandle} from '@components/Table';
import type {WorkspaceRowData, WorkspaceTableColumnKey} from '@components/Tables/WorkspaceListTable';

import {clearDuplicateWorkspace} from '@libs/actions/Policy/Policy';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import type {RefObject} from 'react';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useRef} from 'react';

type WorkspacesListFocusEffectsProps = {
    /** Handle of the workspaces table, used to scroll it */
    tableRef: RefObject<TableHandle<WorkspaceRowData, WorkspaceTableColumnKey, string> | null>;

    /** ID of the workspace that was just duplicated, if any */
    duplicateWorkspacePolicyID: string | undefined;

    /** Number of workspace rows the page passes to the table, before the table's search or filters. A change re-runs the scroll effects */
    workspaceRowsCount: number;
};

function WorkspacesListFocusEffects({tableRef, duplicateWorkspacePolicyID, workspaceRowsCount}: WorkspacesListFocusEffectsProps) {
    const isFocused = useIsFocused();

    useEffect(() => {
        const filteredWorkspaces = tableRef.current?.getProcessedData() ?? [];

        if (!duplicateWorkspacePolicyID || !filteredWorkspaces.length || !isFocused) {
            return;
        }

        const duplicateWorkspaceIndex = filteredWorkspaces.findIndex((workspace) => workspace.policyID === duplicateWorkspacePolicyID);

        if (duplicateWorkspaceIndex < 0) {
            return;
        }

        tableRef.current?.scrollToIndex({index: duplicateWorkspaceIndex, animated: false, viewPosition: 0.5});
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => clearDuplicateWorkspace(),
        });

        return () => handle.cancel();
    }, [duplicateWorkspacePolicyID, isFocused, workspaceRowsCount, tableRef]);

    // Scroll to the top when the list gets its first workspace, so it's visible. On web, returning from the create
    // flow restores the scroll position the empty list had (it was scrolled down to reach the "New workspace" button),
    // which would otherwise hide the new row — so reset after the navigation transition, once that restore has run.
    const wasWorkspaceListEmptyRef = useRef(workspaceRowsCount === 0);
    useEffect(() => {
        if (workspaceRowsCount === 0) {
            wasWorkspaceListEmptyRef.current = true;
            return;
        }
        if (!wasWorkspaceListEmptyRef.current || !isFocused) {
            return;
        }
        wasWorkspaceListEmptyRef.current = false;
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => tableRef.current?.scrollToOffset({offset: 0, animated: false}),
        });
        return () => handle.cancel();
    }, [workspaceRowsCount, isFocused, tableRef]);

    return null;
}

export default WorkspacesListFocusEffects;
