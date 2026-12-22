/**
 * Sizes the columns of an HTML table (e.g. the expense tables Concierge sends) from their content, so a table only
 * scrolls horizontally when its content genuinely needs more room than the message has.
 */
import type {TNode} from '@native-html/render';

/**
 * Native can't measure text synchronously, so there a cell's width is estimated from its character count. Expensify
 * Neue's digits and capitals, which make up the dates, amounts and merchant names these tables hold, average a little
 * over half the font size, so a short expense table still fits a phone-width message without scrolling.
 */
const ESTIMATED_CHARACTER_WIDTH_TO_FONT_SIZE_RATIO = 0.6;

type TableColumnWidths = {
    /** Px width of each column, in column order. */
    columnWidths: number[];

    /** Width of the table's rows: the viewport width, or wider when the columns don't fit and the table scrolls. */
    contentWidth: number;
};

export type {TableColumnWidths};
