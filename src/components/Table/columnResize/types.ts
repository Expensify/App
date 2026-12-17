import type ChildrenProps from '@src/types/utils/ChildrenProps';

type ColumnResizeHandleProps = {
    /** The column this handle resizes. Its edge is the right edge of the cell the handle renders in. */
    columnKey: string;

    /** The column's heading, which names its edge for assistive technology. */
    columnLabel: string;

    /** How far past the column's edge the grip and line sit, so the last pinned column's land on the pinned group's border in the gap. */
    edgeOffset?: number;
};

type ColumnResizeScopeProps = ChildrenProps & {
    /** Receives the element the columns' width custom properties are written on. Omitted when the table isn't resizable. */
    onScopeElement?: (element: HTMLElement | null) => void;
};

export type {ColumnResizeHandleProps, ColumnResizeScopeProps};
