import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {isSupportAuthToken} from '@libs/Network/NetworkStore';

import ONYXKEYS from '@src/ONYXKEYS';
import type {WorkspaceCustomColumnsTableID} from '@src/types/onyx/TableColumns';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/**
 * Saves the user's columns for one table. An empty list clears the saved columns, so the table goes back to its defaults.
 *
 * @param previousColumns - the table's saved columns before this change, restored if the request fails
 */
function setTableColumns(tableID: WorkspaceCustomColumnsTableID, columns: string[], previousColumns: string[] | undefined) {
    // The server drops the table's entry when it gets an empty list, so mirror that rather than storing an empty array
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_TABLE_COLUMNS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_TABLE_COLUMNS,
            value: {[tableID]: columns.length > 0 ? columns : null},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_TABLE_COLUMNS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_TABLE_COLUMNS,
            value: {[tableID]: previousColumns ?? null},
        },
    ];

    // Support agents change the columns to troubleshoot, which must not change how the customer sees their tables
    if (isSupportAuthToken()) {
        Onyx.update(optimisticData);
        return;
    }

    write(WRITE_COMMANDS.SET_TABLE_COLUMNS, {table: tableID, columns: JSON.stringify(columns)}, {optimisticData, failureData});
}

// eslint-disable-next-line import/prefer-default-export -- the action file for one NVP, with room for more table actions
export {setTableColumns};
