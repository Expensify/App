/**
 * Helpers for the workspace tables whose columns each user can choose. They turn a table's columns and the user's saved
 * selection into the columns to show, and the user's pick into the list to save.
 */

type VisibleTableColumnsParams<TColumn extends string> = {
    /** The columns the workspace supports, in default order */
    availableColumns: TColumn[];

    /** The columns the table shows without a saved selection, in default order */
    defaultColumns: TColumn[];

    /** Columns that always show */
    requiredColumns: TColumn[];

    /** The user's saved selection for this table, if any. It can hold columns this workspace or this app version lacks. */
    savedColumns: readonly string[] | undefined;

    /** Only the wide layout applies the saved selection. Narrower layouts keep the default columns. */
    isWideLayout: boolean;
};

/**
 * Returns the columns to show, in display order. Saved columns the workspace doesn't support, or that the table doesn't
 * know, are skipped. A required column missing from the selection goes back to its default position.
 */
function getVisibleTableColumns<TColumn extends string>({availableColumns, defaultColumns, requiredColumns, savedColumns, isWideLayout}: VisibleTableColumnsParams<TColumn>): TColumn[] {
    if (!isWideLayout || !savedColumns?.length) {
        return defaultColumns;
    }

    const visibleColumns: TColumn[] = [];
    for (const savedColumn of savedColumns) {
        const column = availableColumns.find((availableColumn) => availableColumn === savedColumn);
        if (column && !visibleColumns.includes(column)) {
            visibleColumns.push(column);
        }
    }

    for (const [defaultIndex, column] of availableColumns.entries()) {
        if (requiredColumns.includes(column) && !visibleColumns.includes(column)) {
            visibleColumns.splice(Math.min(defaultIndex, visibleColumns.length), 0, column);
        }
    }

    return visibleColumns;
}

/**
 * Returns the list to save for the columns the user picked, or undefined when the pick matches what the table shows.
 * Saving an unchanged pick would pin columns that today come and go with the data, e.g. a custom field that shows once a
 * member has a value. The selection applies on every workspace, so saved columns this workspace doesn't offer are kept,
 * each right after the saved column it followed.
 *
 * @param currentColumns - what the table shows, which the columns settings page opened with
 */
function getTableColumnsToSave(
    selectedColumns: readonly string[],
    currentColumns: readonly string[],
    savedColumns: readonly string[] | undefined,
    availableColumns: readonly string[],
): string[] | undefined {
    if (selectedColumns.length === currentColumns.length && selectedColumns.every((column, index) => column === currentColumns.at(index))) {
        return undefined;
    }

    const columnsToSave = [...selectedColumns];
    const availableColumnSet = new Set(availableColumns);

    // The last saved column that is in the new list, so the next unavailable one can go right after it
    let previousColumn: string | undefined;
    for (const savedColumn of savedColumns ?? []) {
        if (availableColumnSet.has(savedColumn)) {
            if (columnsToSave.includes(savedColumn)) {
                previousColumn = savedColumn;
            }
            continue;
        }
        if (columnsToSave.includes(savedColumn)) {
            continue;
        }
        const insertIndex = previousColumn === undefined ? 0 : columnsToSave.indexOf(previousColumn) + 1;
        columnsToSave.splice(insertIndex, 0, savedColumn);
        previousColumn = savedColumn;
    }

    return columnsToSave;
}

export {getVisibleTableColumns, getTableColumnsToSave};
