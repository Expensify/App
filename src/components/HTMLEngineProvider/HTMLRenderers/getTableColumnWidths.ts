/**
 * Sizes the columns of an HTML table (e.g. the expense tables Concierge sends) from their content, so a table only
 * scrolls horizontally when its content genuinely needs more room than the message has.
 */
import calculateDynamicColumnWidths, {distributeEqualWidths} from '@components/Table/calculateDynamicColumnWidths';
import type {DynamicColumnConstraints} from '@components/Table/calculateDynamicColumnWidths';

import measureTextWidth from '@libs/measureTextWidth';
import type {MeasurableFont} from '@libs/measureTextWidth/types';
import createWidestTextMeasurer from '@libs/measureTextWidth/widestTextMeasurer';

import {textVariants} from '@styles/typography';
import FontUtils from '@styles/utils/FontUtils';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

import type {CellHorizontalAlignment} from './TableColumnAlignmentContext';

import estimateTextWidth from './estimateTextWidth';
import {getElementChildren} from './TableChildrenRenderer';
import {getTextContent} from './TableRowLink';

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
 * never wider than its content.
 */
function getMinWidth({contentWidth, hasOnlyValuesWithoutLetters}: ColumnMeasurement, floor: number): number {
    if (hasOnlyValuesWithoutLetters) {
        return contentWidth;
    }
    return Math.min(contentWidth, floor);
}

/** Whether any of the node's text renders bold. */
function hasBoldText(node: TNode): boolean {
    return getElementChildren(node).some((child) => BOLD_TAG_NAMES.has(child.tagName ?? '') || hasBoldText(child));
}

/**
 * Width the column's widest cell needs to render in full, including the cell's trailing spacing. Header cells are
 * measured in the smaller font they render in, and a cell with any bold text is measured entirely in the bold face, so
 * a bold total is never sized for the narrower regular face. Where text can't be measured (native), each cell's width
 * is estimated from the font's glyph widths instead.
 */
function getColumnContentWidth(cells: TNode[]): number {
    const measurer = createWidestTextMeasurer();
    const boldFont = FontUtils.fontFamily.platform.EXP_NEUE_BOLD;
    let estimatedWidth = 0;

    for (const cell of cells) {
        const text = getTextContent(cell).trim();
        const fontSize = cell.tagName === 'th' ? textVariants.micro.fontSize : textVariants.text.fontSize;
        const isBold = hasBoldText(cell);
        measurer.add(text, isBold ? {fontSize, fontWeight: String(FontUtils.fontWeight.bold), fontFamily: boldFont.fontFamily} : {fontSize});
        estimatedWidth = Math.max(estimatedWidth, estimateTextWidth(text, fontSize, isBold));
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
