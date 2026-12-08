import {setTableColumns} from '@libs/actions/TableColumns';
import {getTableColumnsToSave} from '@libs/WorkspaceTableColumnsUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {WorkspaceCustomColumnsTableID} from '@src/types/onyx/TableColumns';

import {tableColumnsSelector} from '@selectors/TableColumns';

import useOnyx from './useOnyx';

/**
 * The user's saved column selection for one workspace table, with the ways to change it. It only reads Onyx, so pages
 * call it with their other hooks, before computing anything, which keeps React Compiler caching the page's values.
 * Pages pass `savedColumns` to `getVisibleTableColumns` to get what the table shows.
 */
function useWorkspaceTableColumns(tableID: WorkspaceCustomColumnsTableID) {
    const [savedColumns] = useOnyx(ONYXKEYS.NVP_TABLE_COLUMNS, {selector: tableColumnsSelector(tableID)});

    /**
     * Saves the user's pick unless it matches what the table shows.
     *
     * @param currentColumns - what the table shows, which the columns settings page opened with
     * @param availableColumns - the columns this workspace supports
     */
    const saveColumns = (selectedColumns: readonly string[], currentColumns: readonly string[], availableColumns: readonly string[]) => {
        const columnsToSave = getTableColumnsToSave(selectedColumns, currentColumns, savedColumns, availableColumns);
        if (columnsToSave) {
            setTableColumns(tableID, columnsToSave, savedColumns);
        }
    };

    const resetColumns = () => {
        setTableColumns(tableID, [], savedColumns);
    };

    return {savedColumns, saveColumns, resetColumns};
}

export default useWorkspaceTableColumns;
