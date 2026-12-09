import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** ID of a workspace table with custom columns */
type WorkspaceCustomColumnsTableID = ValueOf<typeof CONST.TABLES.WORKSPACE_CUSTOM_COLUMNS_TABLE_IDS>;

/**
 * The current user's custom columns for workspace tables, keyed by table ID. Each value lists the visible column names in
 * display order. A table with no entry shows its default columns.
 */
type TableColumns = Partial<Record<WorkspaceCustomColumnsTableID, string[]>>;

export default TableColumns;
export type {WorkspaceCustomColumnsTableID};
