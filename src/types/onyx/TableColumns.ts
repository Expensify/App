import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** A workspace table whose columns each user can choose */
type WorkspaceCustomColumnsTableID = ValueOf<typeof CONST.TABLES.WORKSPACE_CUSTOM_COLUMNS_TABLE_IDS>;

/**
 * The columns each user chose for the workspace tables that offer custom columns, keyed by table ID. Each value lists the visible
 * column names in display order. A table with no entry shows its default columns.
 */
type TableColumns = Partial<Record<WorkspaceCustomColumnsTableID, string[]>>;

export default TableColumns;
export type {WorkspaceCustomColumnsTableID};
