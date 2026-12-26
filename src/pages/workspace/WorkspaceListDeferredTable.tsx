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
import isWorkspaceShownByDefault from '@components/Tables/WorkspaceListTable/isWorkspaceShownByDefault';
import WorkspaceListTableSkeleton from '@components/Tables/WorkspaceListTable/WorkspaceListTableSkeleton';

import useRunAfterTransitionsOnMount from '@hooks/useRunAfterTransitionsOnMount';

import {clearDuplicateWorkspace} from '@libs/actions/Policy/Policy';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import {useFocusEffect} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';

type WorkspaceListDeferredTableProps = Omit<WorkspaceListTableProps, 'ref'> & {
    /** The workspace just duplicated, which the list scrolls to once the table mounts */
    duplicateWorkspacePolicyID: string | undefined;
};

function WorkspaceListDeferredTable({workspaces, headerComponent, selectedKeys, onRowSelectionChange, bulkActionOptions, duplicateWorkspacePolicyID}: WorkspaceListDeferredTableProps) {
    const tableRef = useRef<TableHandle<WorkspaceRowData, WorkspaceTableColumnKey, string>>(null);
    const [isTableReady, setIsTableReady] = useState(false);

    useRunAfterTransitionsOnMount(
        () => {
            const frameID = requestAnimationFrame(() => setIsTableReady(true));
            return () => cancelAnimationFrame(frameID);
        },
        {waitForUpcomingTransition: false},
    );

    // The scroll effects below only apply while the list screen is focused. useFocusEffect runs them on focus and when
    // their inputs change while focused, without the re-render on every focus change that a focus read would cause.
    useFocusEffect(() => {
        // Reading the row count makes React Compiler re-create this effect when rows land, so a duplicate that reaches
        // the list after its ID is set still gets scrolled to
        if (!isTableReady || !duplicateWorkspacePolicyID || !workspaces.length) {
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
    });

    // Reset to the top after the transition, because web restores the empty list's scroll offset and hides the first row.
    // The list can become empty while another screen is focused, so that is tracked outside the focus effect.
    const wasWorkspaceListEmptyRef = useRef(workspaces.length === 0);
    useEffect(() => {
        if (workspaces.length !== 0) {
            return;
        }
        wasWorkspaceListEmptyRef.current = true;
    }, [workspaces.length]);
    useFocusEffect(() => {
        if (!isTableReady || workspaces.length === 0 || !wasWorkspaceListEmptyRef.current) {
            return;
        }
        wasWorkspaceListEmptyRef.current = false;
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => tableRef.current?.scrollToOffset({offset: 0, animated: false}),
        });
        return () => handle.cancel();
    });

    if (!isTableReady) {
        return (
            <>
                {headerComponent}
                <WorkspaceListTableSkeleton rowCount={workspaces.filter(isWorkspaceShownByDefault).length} />
            </>
        );
    }

    return (
        <WorkspaceListTable
            ref={tableRef}
            workspaces={workspaces}
            headerComponent={headerComponent}
            selectedKeys={selectedKeys}
            onRowSelectionChange={onRowSelectionChange}
            bulkActionOptions={bulkActionOptions}
        />
    );
}

export default WorkspaceListDeferredTable;
