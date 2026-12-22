import type {WorkspaceCustomColumnsTableID} from '@src/types/onyx/TableColumns';

type SetTableColumnsParams = {
    /** The table the columns belong to */
    table: WorkspaceCustomColumnsTableID;

    /** JSON array of the visible column names in display order. An empty array clears the table's saved columns. */
    columns: string;
};

export default SetTableColumnsParams;
