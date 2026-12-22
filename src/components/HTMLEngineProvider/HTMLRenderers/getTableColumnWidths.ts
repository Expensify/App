/**
 * Sizes the columns of an HTML table (e.g. the expense tables Concierge sends) from their content, so a table only
 * scrolls horizontally when its content genuinely needs more room than the message has.
 */
import calculateDynamicColumnWidths, {distributeEqualWidths} from '@components/Table/calculateDynamicColumnWidths';
import type {DynamicColumnConstraints} from '@components/Table/calculateDynamicColumnWidths';

import createWidestTextMeasurer from '@libs/measureTextWidth/widestTextMeasurer';

import {textVariants} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

import type {CellHorizontalAlignment} from './TableColumnAlignmentContext';

import {getElementChildren} from './TableChildrenRenderer';
import {getTextContent} from './TableRowLink';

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

/**
 * Width the column's widest cell needs to render in full, including the cell's trailing spacing. Header cells are
 * measured in the smaller font they render in.
 */
function getColumnContentWidth(cells: TNode[]): number {
    const measurer = createWidestTextMeasurer();
    let estimatedWidth = 0;

    for (const cell of cells) {
        const text = getTextContent(cell).trim();
        const fontSize = cell.tagName === 'th' ? textVariants.micro.fontSize : textVariants.text.fontSize;
        measurer.add(text, {fontSize});
        estimatedWidth = Math.max(estimatedWidth, text.length * fontSize * ESTIMATED_CHARACTER_WIDTH_TO_FONT_SIZE_RATIO);
    }

    // Rounded up, since a column a fraction of a px narrower than its text would truncate text that fits.
    return Math.ceil((measurer.getWidestWidth() ?? estimatedWidth) + variables.htmlTableCellSpacing);
}

/**
 * Resolves the column widths of an HTML table for the width it is shown in.
 *
 * Columns that fit share the row: equally when every column fits an equal share, otherwise each takes what its content
 * needs and the rest share what's left, so no value is truncated while the message still has room for it. When the
 * content needs more room than the row has, long free-text columns are squeezed down to a readable minimum and
 * truncated, while short values and the right-aligned amount column always stay whole. The table scrolls only once
 * even those minimums don't fit.
 */
function getTableColumnWidths(tableNode: TNode, columnAlignments: CellHorizontalAlignment[], viewportWidth: number, chevronWidth: number): TableColumnWidths {
    const rows = getElementChildren(tableNode).flatMap((section) => getElementChildren(section));
    const cellsByColumn: TNode[][] = columnAlignments.map(() => []);

    for (const row of rows) {
        for (const [columnIndex, cell] of getElementChildren(row).entries()) {
            cellsByColumn.at(columnIndex)?.push(cell);
        }
    }

    const constraints: DynamicColumnConstraints[] = cellsByColumn.map((cells, columnIndex) => {
        const contentWidth = getColumnContentWidth(cells);
        const isRightAligned = columnAlignments.at(columnIndex) === 'right';

        return {
            contentWidth,
            // Only long free text, like a merchant name, gives up room. Dates, amounts and other short values stay
            // whole, since truncating them would hide the value itself.
            minWidth: isRightAligned || contentWidth <= CONST.TABLES.DYNAMIC_COLUMNS.MIN_FREE_TEXT_COLUMN_WIDTH ? contentWidth : variables.htmlTableColumnMinWidth,
            maxWidth: Number.POSITIVE_INFINITY,
        };
    });

    const rowChromeWidth = 2 * variables.tableRowPaddingHorizontal + chevronWidth;
    // Floored, since the widths are whole px and a fractional budget would leave the last column a sub-px past the row.
    const availableWidth = Math.max(0, Math.floor(viewportWidth - rowChromeWidth));
    const {widths} = calculateDynamicColumnWidths(constraints, availableWidth);
    const columnWidths = widths.length > 0 ? widths : distributeEqualWidths(constraints.length, availableWidth);
    const columnsWidth = columnWidths.reduce((total, width) => total + width, 0) + rowChromeWidth;

    return {columnWidths, contentWidth: Math.max(viewportWidth, columnsWidth)};
}

export default getTableColumnWidths;
export {ESTIMATED_CHARACTER_WIDTH_TO_FONT_SIZE_RATIO};
export type {TableColumnWidths};
