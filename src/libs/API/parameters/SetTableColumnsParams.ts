type SetTableColumnsParams = {
    /** The table the columns belong to, one of `CONST.TABLES.WORKSPACE_CUSTOM_COLUMNS_TABLE_IDS` */
    table: string;

    /** JSON-encoded array of the visible column names, in display order. An empty array clears the table's saved columns. */
    columns: string;
};

export default SetTableColumnsParams;
