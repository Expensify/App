/** One table's layout, saved when a drag ends. Painted as saved, except that columns the user never dragged absorb room changes and a capped group's cap narrows its columns. */
type StoredTableColumnWidths = {
    /** Table width minus selection column, gaps, margin and padding, when saved. */
    availableColumnsWidth: number;

    /** Width of every column rendered when saved. It is the painted width, except that a capped group's columns are saved at their width before the cap narrowed them. */
    columnWidths: Record<string, number>;

    /** Columns the user dragged. The rest absorb room changes, except a capped group's columns, which only their cap narrows. */
    resizedColumnKeys: string[];

    /** The capped group's column the user resized last, which keeps its width while the group's other columns narrow. */
    heldColumnKey?: string;

    /** Widths the capped group's other columns narrow to first, taken from where they were painted while `heldColumnKey` was held. */
    cappedColumnWidths?: Record<string, number>;

    /** How much narrower than its cap asks the group stays, in px, as it was painted when saved. */
    cappedSlackWidth?: number;
};

/** Saved table layouts, keyed by `columnResizingID`. */
type TableColumnWidths = Record<string, StoredTableColumnWidths>;

export default TableColumnWidths;
export type {StoredTableColumnWidths};
