import type {WorkspaceRowData} from '.';

/** Without a status filter only active workspaces show. The loading rows count the same ones, so they match the table. */
function isWorkspaceShownByDefault(workspace: Pick<WorkspaceRowData, 'isArchived'>) {
    return !workspace.isArchived;
}

export default isWorkspaceShownByDefault;
