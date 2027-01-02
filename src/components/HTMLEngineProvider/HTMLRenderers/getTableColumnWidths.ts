/**
 * Sizes the columns of an HTML table (e.g. the expense tables Concierge sends) from their content, so a table only
 * scrolls horizontally when its content genuinely needs more room than the message has.
 */
import calculateDynamicColumnWidths, {distributeEqualWidths} from '@components/Table/calculateDynamicColumnWidths';

import {canMeasureText} from '@libs/measureTextWidth';
import createWidestTextMeasurer from '@libs/measureTextWidth/widestTextMeasurer';

import {textVariants} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

import {getElementChildren} from './TableChildrenRenderer';
import {getTextContent} from './TableRowLink';

/**
 * Native can't measure text synchronously, so there a cell's width is estimated from its character count. This is wide
 * enough for a date, whose digits are wider than most lowercase letters.
 */
const ESTIMATED_CHARACTER_WIDTH_TO_FONT_SIZE_RATIO = 0.55;

/**
 * How much wider a wide character is estimated than the others, and how much narrower a narrow one. Without it the
 * estimate cuts off merchant names in capitals (e.g. `HOME DEPOT`) and short amounts (e.g. `$600` or `MX$600`), and
 * leaves so much room for longer amounts (e.g. `$1,234.56`) that a table which fits a phone scrolls.
 */
const ESTIMATED_WIDTH_DIFFERENCE_TO_FONT_SIZE_RATIO = 0.3;

/** Matches capital letters and currency symbols. */
const WIDE_CHARACTER_PATTERN = /[\p{Lu}\p{Sc}]/gu;

/**
 * Matches the thousands separators of an amount with decimals. Those in an amount without decimals are left out, since
 * counting them as narrow cuts off amounts in currencies with a wider symbol (e.g. `₩60,000`).
 */
const NARROW_CHARACTER_PATTERN = /,(?=[\d,]*\.\d)/g;

/**
 * Matches a word of four or more letters, in any script. Dates and amounts have none, even with a currency code or a
 * short month name (e.g. `CA$14.00`, `USD 14.00` or `Nov 19, 2026`).
 */
const WORD_PATTERN = /\p{L}{4,}/u;

type TableColumnWidths = {
    /** Px width of each column, in column order. */
    columnWidths: number[];

    /** Width of the table's rows: the viewport width, or wider when the columns don't fit and the table scrolls. */
    contentWidth: number;
};

function estimateTextWidth(text: string, fontSize: number): number {
    const wideCharacterCount = text.match(WIDE_CHARACTER_PATTERN)?.length ?? 0;
    const narrowCharacterCount = text.match(NARROW_CHARACTER_PATTERN)?.length ?? 0;
    return (text.length * ESTIMATED_CHARACTER_WIDTH_TO_FONT_SIZE_RATIO + (wideCharacterCount - narrowCharacterCount) * ESTIMATED_WIDTH_DIFFERENCE_TO_FONT_SIZE_RATIO) * fontSize;
}

function measureColumn(cells: TNode[]) {
    const measurer = createWidestTextMeasurer();
    let estimatedWidth = 0;
    let hasText = false;

    for (const cell of cells) {
        const isHeaderCell = cell.tagName === 'th';
        const text = getTextContent(cell).trim();

        // Any cell can hold bold text, which is wider than regular text, so every cell is measured as bold.
        const {fontFamily, fontSize, fontWeight} = isHeaderCell ? textVariants.microStrong : textVariants.textStrong;

        measurer.add(text, {fontFamily, fontSize, fontWeight: String(fontWeight)});
        estimatedWidth = Math.max(estimatedWidth, estimateTextWidth(text, fontSize));
        hasText = hasText || (!isHeaderCell && WORD_PATTERN.test(text));
    }

    return {
        // Rounded up, since a column a fraction of a px narrower than its text would truncate text that fits.
        contentWidth: Math.ceil((measurer.getWidestWidth() ?? estimatedWidth) + variables.htmlTableCellSpacing),
        hasText,
    };
}

/**
 * Splits the row's spare width equally between every column but the last. The last column's text is right-aligned, so
 * widening it would only add to the gap before it. This way the gaps between the columns' content are the same, give or
 * take rounding. A table's only column takes all of the spare width, so the row is still filled.
 */
function distributeSpareWidth(contentWidths: number[], spareWidth: number): number[] {
    const growableColumnCount = Math.max(1, contentWidths.length - 1);
    const share = Math.floor(spareWidth / growableColumnCount);
    const remainder = spareWidth - share * growableColumnCount;

    return contentWidths.map((contentWidth, index) => {
        if (index === 0) {
            return contentWidth + share + remainder;
        }

        return index < growableColumnCount ? contentWidth + share : contentWidth;
    });
}

/**
 * Resolves the column widths of an HTML table for the width it is shown in.
 *
 * When everything fits, each column takes the width of its content and the spare width goes between the columns. Native
 * keeps the columns equal where it can instead, since its estimate can be narrower than the text (e.g. for `100%`), and
 * a last column without spare width would cut that text off.
 *
 * When the content needs more room than the row has, columns with text are squeezed down to a readable minimum and
 * truncated, while dates and amounts stay whole, since truncating one hides the value itself. Once even those minimums
 * don't fit, the table scrolls, and the text columns get a wider minimum since room is no longer scarce.
 */
function getTableColumnWidths(tableNode: TNode, viewportWidth: number, chevronWidth: number): TableColumnWidths {
    const rows = getElementChildren(tableNode)
        .flatMap((section) => getElementChildren(section))
        .map((row) => getElementChildren(row));

    // Counted across every row, header included, so a header cell beyond the body's columns still gets a width.
    const columnCount = Math.max(0, ...rows.map((cells) => cells.length));
    const columns = Array.from({length: columnCount}, (_, columnIndex) => measureColumn(rows.flatMap((cells) => cells.at(columnIndex) ?? [])));

    const rowChromeWidth = 2 * variables.tableRowPaddingHorizontal + chevronWidth;

    // Floored, since the widths are whole px and a fractional budget would leave the last column a sub-px past the row.
    const availableWidth = Math.max(0, Math.floor(viewportWidth - rowChromeWidth));

    const spareWidth = availableWidth - columns.reduce((total, {contentWidth}) => total + contentWidth, 0);
    if (canMeasureText() && spareWidth >= 0) {
        const contentWidths = columns.map(({contentWidth}) => contentWidth);
        return {columnWidths: distributeSpareWidth(contentWidths, spareWidth), contentWidth: viewportWidth};
    }

    const resolveWidths = (textMinWidth: number) =>
        calculateDynamicColumnWidths(
            columns.map(({contentWidth, hasText}) => ({contentWidth, minWidth: hasText ? textMinWidth : contentWidth, maxWidth: Number.POSITIVE_INFINITY})),
            availableWidth,
        );

    const squeezedLayout = resolveWidths(variables.htmlTableColumnMinWidth);
    const {widths} = squeezedLayout.shouldScrollHorizontally ? resolveWidths(CONST.TABLES.DYNAMIC_COLUMNS.SCROLLED_FREE_TEXT_COLUMN_WIDTH) : squeezedLayout;

    // No widths means every column fits an equal share, which the cells still need as px widths.
    const columnWidths = widths.length > 0 ? widths : distributeEqualWidths(columnCount, availableWidth);
    const columnsWidth = columnWidths.reduce((total, width) => total + width, 0) + rowChromeWidth;

    return {columnWidths, contentWidth: Math.max(viewportWidth, columnsWidth)};
}

export default getTableColumnWidths;
