/**
 * Shows loading rows in the first frame of the Workspaces tab and mounts the table right after it, so a tap on the tab
 * doesn't wait for the whole table to render. Owns the scrolling, because the table ref is empty until the table mounts.
 *
 * NavigationDeferredMount mounts its children in a transition, which frequent Onyx updates keep restarting. That can leave
 * the loading rows up for seconds here, where the table is the main content, so this mounts it in a normal update instead.
 */
import type {TableHandle} from '@components/Table';
import type {WorkspaceListTableProps, WorkspaceRowData, WorkspaceTableColumnKey} from '@components/Tables/WorkspaceListTable';
import WorkspaceListTable from '@components/Tables/WorkspaceListTable';
import WorkspaceListTableSkeleton from '@components/Tables/WorkspaceListTable/WorkspaceListTableSkeleton';

import useOnyx from '@hooks/useOnyx';
import useRunAfterTransitionsOnMount from '@hooks/useRunAfterTransitionsOnMount';

import {clearDuplicateWorkspace} from '@libs/actions/Policy/Policy';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import ONYXKEYS from '@src/ONYXKEYS';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';

type WorkspaceListDeferredTableProps = Omit<WorkspaceListTableProps, 'ref'>;

function WorkspaceListDeferredTable({workspaces, headerComponent, onDeleteWorkspace, onArchiveWorkspace, pendingDeletePolicyID}: WorkspaceListDeferredTableProps) {
    const tableRef = useRef<TableHandle<WorkspaceRowData, WorkspaceTableColumnKey, string>>(null);
    const [isTableReady, setIsTableReady] = useState(false);
    const isFocused = useIsFocused();
    const [duplicateWorkspace] = useOnyx(ONYXKEYS.DUPLICATE_WORKSPACE);
    const duplicateWorkspacePolicyID = duplicateWorkspace?.policyID;

    useRunAfterTransitionsOnMount(
        () => {
            const frameID = requestAnimationFrame(() => setIsTableReady(true));
            return () => cancelAnimationFrame(frameID);
        },
        {waitForUpcomingTransition: false},
    );

    useEffect(() => {
        if (!isTableReady || !duplicateWorkspacePolicyID || !isFocused) {
            return;
        }

        const duplicateWorkspaceIndex = tableRef.current?.getProcessedData().findIndex((workspace) => workspace.policyID === duplicateWorkspacePolicyID) ?? -1;

        if (duplicateWorkspaceIndex < 0) {
            return;
        }

        tableRef.current?.scrollToIndex({index: duplicateWorkspaceIndex, animated: false, viewPosition: 0.5});
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => clearDuplicateWorkspace(),
        });

        return () => handle.cancel();
    }, [duplicateWorkspacePolicyID, isFocused, isTableReady, workspaces.length]);

    // Scroll to the top when the list gets its first workspace, so it's visible. On web, returning from the create
    // flow restores the scroll position the empty list had (it was scrolled down to reach the "New workspace" button),
    // which would otherwise hide the new row — so reset after the navigation transition, once that restore has run.
    const wasWorkspaceListEmptyRef = useRef(workspaces.length === 0);
    useEffect(() => {
        if (workspaces.length === 0) {
            wasWorkspaceListEmptyRef.current = true;
            return;
        }
        if (!isTableReady || !wasWorkspaceListEmptyRef.current || !isFocused) {
            return;
        }
        wasWorkspaceListEmptyRef.current = false;
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => tableRef.current?.scrollToOffset({offset: 0, animated: false}),
        });
        return () => handle.cancel();
    }, [workspaces.length, isFocused, isTableReady]);

    if (!isTableReady) {
        return (
            <>
                {headerComponent}
                <WorkspaceListTableSkeleton rowCount={workspaces.filter((workspace) => !workspace.isArchived).length} />
            </>
        );
    }

    return (
        <WorkspaceListTable
            ref={tableRef}
            workspaces={workspaces}
            headerComponent={headerComponent}
            onDeleteWorkspace={onDeleteWorkspace}
            onArchiveWorkspace={onArchiveWorkspace}
            pendingDeletePolicyID={pendingDeletePolicyID}
        />
    );
}

export default WorkspaceListDeferredTable;
