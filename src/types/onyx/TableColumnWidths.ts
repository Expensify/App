/** One table's layout, saved when a drag ends. Painted as saved, and only columns the user never dragged absorb room changes. */
type StoredTableColumnWidths = {
    /** Table width minus selection column, gaps, margin and padding, when saved. */
    availableColumnsWidth: number;

    /** Painted width of every column rendered when saved. */
    columnWidths: Record<string, number>;

    /** Columns the user dragged. The rest absorb room changes. */
    resizedColumnKeys: string[];

    /** The capped group's column the user resized last, which keeps its width while the group's columns after it narrow. */
    heldColumnKey?: string;

    /** Width before the cap narrowed them, for the capped group's columns before `heldColumnKey` that `columnWidths` saves narrower. */
    uncappedColumnWidths?: Record<string, number>;

    /** Width the capped group's columns from `heldColumnKey` on gave up to the cap when saved. Can be negative. */
    heldNarrowingWidth?: number;
};

/** Saved table layouts, keyed by `columnResizingID`. */
type TableColumnWidths = Record<string, StoredTableColumnWidths>;

export default TableColumnWidths;
export type {StoredTableColumnWidths};
