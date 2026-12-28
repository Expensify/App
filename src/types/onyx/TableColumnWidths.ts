/** What the last resize of a capped group's column saved, so the group paints the same again. */
type StoredCappedGroup = {
    /** The group's column the user resized last, which keeps its width while the group's other columns narrow. */
    heldColumnKey: string;

    /** Widths the group's other columns narrow to first, which is where they were painted when `heldColumnKey` was last resized. Omitted when none was painted narrower than it is saved. */
    narrowedColumnWidths?: Record<string, number>;

    /** How much narrower than its cap asks the group stays, in px, as it was painted when `heldColumnKey` was last resized. Only saved next to `narrowedColumnWidths`, and omitted when it is zero. */
    slackWidth?: number;
};

/** One table's layout, saved when a resize ends or before a capped group gains or loses a column. Painted as saved, except that columns the user never dragged absorb room changes and a capped group's cap narrows its columns. */
type StoredTableColumnWidths = {
    /** Table width minus selection column, gaps, margin and padding, when saved. */
    availableColumnsWidth: number;

    /** Width of every column rendered when saved. It is the painted width, except that a capped group's columns are saved at their width before the cap narrowed them, and a save made before the group gains or loses a column leaves out the leftover room the last column fills. */
    columnWidths: Record<string, number>;

    /** Columns the user dragged. The rest absorb room changes, except a capped group's columns, which only their cap narrows. */
    resizedColumnKeys: string[];

    /** Omitted until the user resizes a column of a capped group. The next save after one of the group's columns is reset, or after the held column leaves the group, drops it again. */
    cappedGroup?: StoredCappedGroup;
};

/** Saved table layouts, keyed by `columnResizingID`. */
type TableColumnWidths = Record<string, StoredTableColumnWidths>;

export default TableColumnWidths;
export type {StoredCappedGroup, StoredTableColumnWidths};
