/**
 * Sizes the columns of an HTML table (e.g. the expense tables Concierge sends) from their content, so a table only
 * scrolls horizontally when its content genuinely needs more room than the message has.
 */
import type {TNode} from '@native-html/render';

type TableColumnWidths = {
    /** Px width of each column, in column order. */
    columnWidths: number[];

    /** Width of the table's rows: the viewport width, or wider when the columns don't fit and the table scrolls. */
    contentWidth: number;
};

export type {TableColumnWidths};
