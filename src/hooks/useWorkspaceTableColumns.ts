import {setTableColumns} from '@libs/actions/TableColumns';
import {getTableColumnsToSave} from '@libs/WorkspaceTableColumnsUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {WorkspaceCustomColumnsTableID} from '@src/types/onyx/TableColumns';

import {tableColumnsSelector} from '@selectors/TableColumns';

import useOnyx from './useOnyx';

/** Reads the user's saved columns for a workspace table and saves or resets them */
function useWorkspaceTableColumns(tableID: WorkspaceCustomColumnsTableID) {
    const [savedColumns] = useOnyx(ONYXKEYS.NVP_TABLE_COLUMNS, {selector: tableColumnsSelector(tableID)});

    /**
     * Saves the user's pick unless it matches what the table shows.
     *
     * @param currentColumns - what the table shows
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
