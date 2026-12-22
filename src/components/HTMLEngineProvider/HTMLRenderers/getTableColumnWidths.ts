/**
 * Sizes the columns of an HTML table (e.g. the expense tables Concierge sends) from their content, so a table only
 * scrolls horizontally when its content genuinely needs more room than the message has.
 */
import calculateDynamicColumnWidths, {distributeEqualWidths} from '@components/Table/calculateDynamicColumnWidths';
import type {DynamicColumnConstraints} from '@components/Table/calculateDynamicColumnWidths';

import measureTextWidth, {canMeasureText} from '@libs/measureTextWidth';
import type {MeasurableFont} from '@libs/measureTextWidth/types';

import FontUtils from '@styles/utils/FontUtils';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

import estimateTextWidth from './estimateTextWidth';
import {getElementChildren} from './TableChildrenRenderer';

/** Tags the HTML engine renders in the bold face, which is wider than the regular one. */
const BOLD_TAG_NAMES = new Set(['strong', 'b']);

/** Tag the comment wraps emoji in, which renders them larger than the text around them. */
const EMOJI_TAG_NAME = 'emoji';

/** Matches any letter, in any script. */
const LETTER_PATTERN = /\p{L}/u;

/** Font sizes the table's text renders at, read from the styles that render it so measurements can't drift from them. */
type TableFontSizes = {
    header: number;
    body: number;

    /** Emoji render larger than the text around them. */
    emoji: number;
};

type TableColumnWidths = {
    /** Px width of each column, in column order. */
    columnWidths: number[];

    /** Width of the table's rows: the viewport width, or wider when the columns don't fit and the table scrolls. */
    contentWidth: number;
};

/** A run of a cell's text that renders in a single font. */
type TextRun = {
    text: string;
    isBold: boolean;
    isEmoji: boolean;
};

/** What a column's sizing bounds are derived from. */
type ColumnMeasurement = {
    /** Width the column's widest cell, header included, needs to render in full, with the cell's trailing spacing. */
    contentWidth: number;

    /** Width the header label needs, so squeezing the column never truncates it. */
    headerWidth: number;

    /**
     * Whether every value in the column is a date, amount, count or other value without letters. Truncating one of those
     * hides the value itself, so such a column always keeps its full width.
     */
    hasOnlyValuesWithoutLetters: boolean;
};

/** Collects the node's text as runs, each marked with whether it renders bold or as an emoji. */
function collectTextRuns(node: TNode, isBold: boolean, isEmoji: boolean, runs: TextRun[]) {
    if ('data' in node && typeof node.data === 'string') {
        runs.push({text: node.data, isBold, isEmoji});
        return;
    }

    const tagName = node.tagName ?? '';
    for (const child of node.children ?? []) {
        collectTextRuns(child, isBold || BOLD_TAG_NAMES.has(tagName), isEmoji || tagName === EMOJI_TAG_NAME, runs);
    }
}

/** The cell's text runs, with the whitespace the source HTML leaves around its content dropped. */
function getCellTextRuns(cell: TNode): TextRun[] {
    const runs: TextRun[] = [];
    collectTextRuns(cell, false, false, runs);

    const firstRun = runs.at(0);
    const lastRun = runs.at(-1);
    if (firstRun) {
        firstRun.text = firstRun.text.trimStart();
    }
    if (lastRun) {
        lastRun.text = lastRun.text.trimEnd();
    }
    return runs.filter((run) => run.text.length > 0);
}

/**
 * Width of the cell's text, each run in the font it renders in. Web measures it; native can't measure text
 * synchronously, so there it is estimated from the font's glyph widths.
 */
function getCellTextWidth(runs: TextRun[], fontSize: number, emojiFontSize: number, isMeasurable: boolean): number {
    const boldFont = {fontWeight: String(FontUtils.fontWeight.bold), fontFamily: FontUtils.fontFamily.platform.EXP_NEUE_BOLD.fontFamily};

    return runs.reduce((total, {text, isBold, isEmoji}) => {
        const runFontSize = isEmoji ? emojiFontSize : fontSize;
        if (!isMeasurable) {
            return total + estimateTextWidth(text, runFontSize, isBold);
        }
        const font: MeasurableFont = isBold ? {...boldFont, fontSize: runFontSize} : {fontSize: runFontSize};
        return total + (measureTextWidth(text, font) ?? 0);
    }, 0);
}

function measureColumn(cells: TNode[], fontSizes: TableFontSizes, isMeasurable: boolean): ColumnMeasurement {
    let widestCellWidth = 0;
    let headerWidth = 0;
    let hasOnlyValuesWithoutLetters = true;

    for (const cell of cells) {
        const isHeaderCell = cell.tagName === 'th';
        const runs = getCellTextRuns(cell);
        const cellWidth = getCellTextWidth(runs, isHeaderCell ? fontSizes.header : fontSizes.body, fontSizes.emoji, isMeasurable);

        widestCellWidth = Math.max(widestCellWidth, cellWidth);
        if (isHeaderCell) {
            headerWidth = Math.max(headerWidth, cellWidth);
        } else if (runs.some((run) => LETTER_PATTERN.test(run.text))) {
            hasOnlyValuesWithoutLetters = false;
        }
    }

    // Rounded up, since a column a fraction of a px narrower than its text would truncate text that fits.
    return {
        contentWidth: Math.ceil(widestCellWidth + variables.htmlTableCellSpacing),
        headerWidth: headerWidth > 0 ? Math.ceil(headerWidth + variables.htmlTableCellSpacing) : 0,
        hasOnlyValuesWithoutLetters,
    };
}

/**
 * The narrowest a column may be squeezed to: its full width when its values have no letters, otherwise `floor`, but
 * never narrower than its header label and never wider than its content.
 */
function getMinWidth({contentWidth, headerWidth, hasOnlyValuesWithoutLetters}: ColumnMeasurement, floor: number): number {
    if (hasOnlyValuesWithoutLetters) {
        return contentWidth;
    }
    return Math.max(Math.min(contentWidth, floor), headerWidth);
}

/**
 * Resolves the column widths of an HTML table for the width it is shown in.
 *
 * Columns that fit share the row: equally when every column fits an equal share, otherwise each takes what its content
 * needs and the rest share what's left, so no value is truncated while the message still has room for it. When the
 * content needs more room than the row has, columns with text are squeezed down to a readable minimum and truncated,
 * while dates, amounts and other values without letters always stay whole. Once even those minimums don't fit, the
 * table scrolls, and the text columns get a wider minimum since room is no longer scarce. That is the same sequence
 * `useDynamicColumnWidths` applies to the app's other tables, kept separate because these columns are measured from
 * HTML rather than from row data.
 */
function getTableColumnWidths(tableNode: TNode, viewportWidth: number, chevronWidth: number, fontSizes: TableFontSizes): TableColumnWidths {
    const rows = getElementChildren(tableNode).flatMap((section) => getElementChildren(section));
    const cellsByColumn: TNode[][] = [];

    // Counted across every row, header included, so a header cell beyond the body's columns still gets a width.
    for (const row of rows) {
        for (const [columnIndex, cell] of getElementChildren(row).entries()) {
            const columnCells = cellsByColumn.at(columnIndex);
            if (columnCells) {
                columnCells.push(cell);
            } else {
                cellsByColumn.push([cell]);
            }
        }
    }

    const isMeasurable = canMeasureText();
    const measurements = cellsByColumn.map((cells) => measureColumn(cells, fontSizes, isMeasurable));

    const rowChromeWidth = 2 * variables.tableRowPaddingHorizontal + chevronWidth;
    // Floored, since the widths are whole px and a fractional budget would leave the last column a sub-px past the row.
    const availableWidth = Math.max(0, Math.floor(viewportWidth - rowChromeWidth));

    const squeezedMinWidths = measurements.map((measurement) => getMinWidth(measurement, variables.htmlTableColumnMinWidth));
    const willScroll = squeezedMinWidths.reduce((total, minWidth) => total + minWidth, 0) > availableWidth;

    const constraints: DynamicColumnConstraints[] = measurements.map((measurement, columnIndex) => ({
        contentWidth: measurement.contentWidth,
        minWidth: willScroll ? getMinWidth(measurement, CONST.TABLES.DYNAMIC_COLUMNS.SCROLLED_FREE_TEXT_COLUMN_WIDTH) : (squeezedMinWidths.at(columnIndex) ?? 0),
        maxWidth: Number.POSITIVE_INFINITY,
    }));

    const {widths} = calculateDynamicColumnWidths(constraints, availableWidth);
    // No widths means every column fits an equal share, which the cells still need as px widths.
    const columnWidths = widths.length > 0 ? widths : distributeEqualWidths(constraints.length, availableWidth);
    const columnsWidth = columnWidths.reduce((total, width) => total + width, 0) + rowChromeWidth;

    return {columnWidths, contentWidth: Math.max(viewportWidth, columnsWidth)};
}

export default getTableColumnWidths;
export type {TableFontSizes};
