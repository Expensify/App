import getTableColumnWidths from '@components/HTMLEngineProvider/HTMLRenderers/getTableColumnWidths';

import FontUtils from '@styles/utils/FontUtils';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

// Text measurement is a web-only canvas call, so it is mocked to return whatever each test declares, keyed by the
// measured string. Regular text measures 3px narrower than bold, so a test fails if bold text is measured as regular.
// Setting `mockCanMeasure` to false stands in for native, where measurement returns null.
const mockBoldWidths = new Map<string, number>();
const mockBoldFontWeight = String(FontUtils.fontWeight.bold);
let mockCanMeasure = true;
jest.mock('@libs/measureTextWidth', () => ({
    __esModule: true,
    canMeasureText: () => mockCanMeasure,
    default: (measuredText: string, font?: {fontWeight?: string}) => {
        if (!mockCanMeasure) {
            return null;
        }
        const boldWidth = mockBoldWidths.get(measuredText) ?? 0;
        return font?.fontWeight === mockBoldFontWeight ? boldWidth : boldWidth - 3;
    },
}));

type FakeNode = {
    tagName?: string;
    data?: string;
    children: FakeNode[];
    parent?: FakeNode;
};

/** Hands a fake to the code under test, which reads only tagName, data, children and parent. */
function asTNode(fakeNode: FakeNode): TNode {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- minimal mock that only exposes the fields the helper reads
    return fakeNode as unknown as TNode;
}

function node(tagName: string, children: FakeNode[] = []): FakeNode {
    const created: FakeNode = {tagName, children};
    for (const child of children) {
        child.parent = created;
    }
    return created;
}

function text(data: string): FakeNode {
    return {data, children: []};
}

/** A table with the given header labels and body rows, whose cells are plain text or a given node. */
function table(headers: string[], rows: Array<Array<string | FakeNode>>): TNode {
    const headerRow = node(
        'tr',
        headers.map((header) => node('th', [text(header)])),
    );
    const bodyRows = rows.map((cells) =>
        node(
            'tr',
            cells.map((cell) => node('td', [typeof cell === 'string' ? text(cell) : cell])),
        ),
    );
    return asTNode(node('table', [node('thead', [headerRow]), node('tbody', bodyRows)]));
}

function sumOf(values: number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

const ROW_PADDING_WIDTH = 2 * variables.tableRowPaddingHorizontal;
const CHEVRON_WIDTH = variables.htmlTableChevronColumnWidth;

// The table from the report: Merchant / Date / Amount with short values.
const EXPENSE_HEADERS = ['Merchant', 'Date', 'Amount'];
const EXPENSE_ROWS = [
    ['Advance', '2026-11-19', '$14'],
    ['Starbucks', '2026-11-11', '$8.40'],
    ['United', '2026-11-10', '$756.79'],
];

// A phone, or the Concierge side panel at its minimum width, leaves roughly this much room for the message.
const NARROW_VIEWPORT_WIDTH = 300;
const WIDE_VIEWPORT_WIDTH = 1000;

// Jest renders at the largest font scale, so native tests use a message a bit wider than a phone's to hold that larger text.
const NATIVE_VIEWPORT_WIDTH = 400;

// A merchant name far wider than a narrow message, and an amount wider than the short ones above.
const LONG_MERCHANT = 'The Grand Budapest Hotel and Conference Center';
const LONG_MERCHANT_WIDTH = 320;
const LARGE_AMOUNT = '$12,345.67';
const LARGE_AMOUNT_WIDTH = 80;

beforeEach(() => {
    mockCanMeasure = true;
    mockBoldWidths.clear();
    for (const [measuredText, width] of [
        ['Merchant', 50],
        ['Date', 30],
        ['Amount', 45],
        ['Advance', 55],
        ['Starbucks', 70],
        ['United', 45],
        ['2026-11-19', 75],
        ['2026-11-11', 72],
        ['2026-11-10', 75],
        ['$14', 25],
        ['$8.40', 38],
        ['$756.79', 55],
    ] as const) {
        mockBoldWidths.set(measuredText, width);
    }
});

describe('getTableColumnWidths', () => {
    it('fits a short expense table in a narrow message without scrolling', () => {
        // Given the short Merchant / Date / Amount table from the report, whose values easily fit a phone-width message
        const expenseTable = table(EXPENSE_HEADERS, EXPENSE_ROWS);

        // When it is laid out in a narrow message with a chevron column for its row links
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the rows are exactly as wide as the message, so the table doesn't scroll sideways, and the columns fill it
        expect(contentWidth).toBe(NARROW_VIEWPORT_WIDTH);
        expect(sumOf(columnWidths)).toBe(NARROW_VIEWPORT_WIDTH - ROW_PADDING_WIDTH - CHEVRON_WIDTH);
    });

    it('keeps a table inside a wide message and shows a long merchant name in full while there is room for it', () => {
        // Given a table with a merchant name wider than an equal share of a wide message
        mockBoldWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', '$14']]);

        // When it is laid out in the wide dedicated Concierge chat
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, WIDE_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the rows end exactly at the message's edge, so the chevrons aren't clipped, and the merchant column is
        // wide enough for the whole name, since the message has room to spare
        expect(contentWidth).toBe(WIDE_VIEWPORT_WIDTH);
        expect(sumOf(columnWidths)).toBe(WIDE_VIEWPORT_WIDTH - ROW_PADDING_WIDTH - CHEVRON_WIDTH);
        expect(columnWidths.at(0)).toBeGreaterThanOrEqual(LONG_MERCHANT_WIDTH + variables.htmlTableCellSpacing);
    });

    it('leaves the same gap after every column when there is room to spare', () => {
        // Given tables with short and long merchant names, since the gaps have to stay even whatever the content's widths
        mockBoldWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        const widestDateWidth = 75;
        const widestAmountWidth = 55;
        const tables = [
            {rows: EXPENSE_ROWS, widestMerchantWidth: 70},
            {rows: [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-19', '$14']], widestMerchantWidth: LONG_MERCHANT_WIDTH},
        ];

        for (const {rows, widestMerchantWidth} of tables) {
            // When each is laid out in the wide dedicated Concierge chat
            const [merchantWidth = 0, dateWidth = 0, amountWidth = 0] = getTableColumnWidths(table(EXPENSE_HEADERS, rows), WIDE_VIEWPORT_WIDTH, CHEVRON_WIDTH).columnWidths;

            // Then the right-aligned amount column is only as wide as its content, so it adds nothing to the gap before
            // it, and the gaps after the merchant and the date match, give or take the px left over from rounding
            expect(amountWidth).toBe(widestAmountWidth + variables.htmlTableCellSpacing);
            expect(Math.abs(merchantWidth - widestMerchantWidth - (dateWidth - widestDateWidth))).toBeLessThanOrEqual(1);
        }
    });

    it('fills the message with a table of one column', () => {
        // Given a table whose only column is also its last one, which otherwise gets no spare width
        const merchantTable = table(['Merchant'], [['Advance']]);

        // When it is laid out in a wide message
        const {columnWidths} = getTableColumnWidths(merchantTable, WIDE_VIEWPORT_WIDTH, 0);

        // Then the column takes the whole row, so the table has no empty space beside it
        expect(columnWidths).toEqual([WIDE_VIEWPORT_WIDTH - ROW_PADDING_WIDTH]);
    });

    it('squeezes a long merchant name instead of scrolling, and keeps the amount in full', () => {
        // Given a merchant name far wider than a narrow message and a large amount
        mockBoldWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        mockBoldWidths.set(LARGE_AMOUNT, LARGE_AMOUNT_WIDTH);
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', LARGE_AMOUNT]]);

        // When it is laid out in a narrow message
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the merchant column gives up room, down to no less than the readable minimum, so the table still fits
        // without scrolling, and the amount column keeps its widest value plus the cell spacing so no amount is cut off
        expect(contentWidth).toBe(NARROW_VIEWPORT_WIDTH);
        expect(columnWidths.at(0)).toBeGreaterThanOrEqual(variables.htmlTableColumnMinWidth);
        expect(columnWidths.at(0)).toBeLessThan(LONG_MERCHANT_WIDTH);
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(LARGE_AMOUNT_WIDTH + variables.htmlTableCellSpacing);
    });

    it('keeps a date whole when a long merchant name is squeezed', () => {
        // Given a date a little wider than the narrowest a long merchant name may be squeezed to
        const dateWidth = variables.htmlTableColumnMinWidth;
        for (const date of ['2026-11-19', '2026-11-11', '2026-11-10', '2026-11-09']) {
            mockBoldWidths.set(date, dateWidth);
        }
        mockBoldWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', '$14']]);

        // When it is laid out in a narrow message, so the merchant column has to give up room
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the merchant column takes the squeeze and the date column keeps its full width, so no date is truncated
        expect(contentWidth).toBe(NARROW_VIEWPORT_WIDTH);
        expect(columnWidths.at(0)).toBeLessThan(LONG_MERCHANT_WIDTH);
        expect(columnWidths.at(1)).toBeGreaterThanOrEqual(dateWidth + variables.htmlTableCellSpacing);
    });

    it('scrolls only when the columns genuinely need more room than the message has', () => {
        // Given a table with more long free-text columns than a narrow message can hold even at their minimum widths
        const headers = ['Merchant', 'Description', 'Category', 'Tag', 'Amount'];
        const longCell = 'A value long enough to need squeezing';
        mockBoldWidths.set(longCell, 300);
        const wideTable = table(headers, [[longCell, longCell, longCell, longCell, '$14']]);

        // When it is laid out in a narrow message
        const {columnWidths, contentWidth} = getTableColumnWidths(wideTable, NARROW_VIEWPORT_WIDTH, 0);

        // Then the rows are wider than the message, so the table scrolls, and they are exactly as wide as the columns
        // need so the last column's right edge can be scrolled into view rather than clipped
        expect(contentWidth).toBeGreaterThan(NARROW_VIEWPORT_WIDTH);
        expect(contentWidth).toBe(sumOf(columnWidths) + ROW_PADDING_WIDTH);
    });

    it('truncates long text in the last column instead of widening the row for it', () => {
        // Given a two-column table whose last column holds a long sentence rather than an amount
        const sentence = 'Receipts over $75 need an itemized receipt attached before the report is submitted';
        mockBoldWidths.set('Rule', 30).set('Details', 45).set('Receipts', 60).set(sentence, 900);
        const rulesTable = table(['Rule', 'Details'], [['Receipts', sentence]]);

        // When it is laid out in a narrow message
        const {contentWidth} = getTableColumnWidths(rulesTable, NARROW_VIEWPORT_WIDTH, 0);

        // Then the sentence is squeezed like any other text, so the row fits the message instead of scrolling to it
        expect(contentWidth).toBe(NARROW_VIEWPORT_WIDTH);
    });

    it('widens squeezed text columns once the table scrolls anyway', () => {
        // Given a table with more text columns than a narrow message can hold even at their narrowest
        const longCell = 'A long free text value';
        mockBoldWidths.set(longCell, 200);
        const wideTable = table(['Merchant', 'Description', 'Category', 'Tag', 'Amount'], [[longCell, longCell, longCell, longCell, '$14']]);

        // When it is laid out in a narrow message
        const {columnWidths} = getTableColumnWidths(wideTable, NARROW_VIEWPORT_WIDTH, 0);

        // Then the text columns keep the wider minimum used once a table scrolls, instead of staying squeezed while the
        // user already scrolls sideways to read them
        for (const columnWidth of columnWidths.slice(0, 4)) {
            expect(columnWidth).toBeGreaterThanOrEqual(CONST.TABLES.DYNAMIC_COLUMNS.SCROLLED_FREE_TEXT_COLUMN_WIDTH);
        }
    });

    it('gives a header cell beyond the body columns a width of its own', () => {
        // Given a header row with one more cell than the body rows
        mockBoldWidths.set('Note', 30);
        const extraHeaderTable = table([...EXPENSE_HEADERS, 'Note'], EXPENSE_ROWS);

        // When it is laid out
        const {columnWidths} = getTableColumnWidths(extraHeaderTable, WIDE_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then every header cell has a column, so the extra label isn't collapsed to nothing
        expect(columnWidths).toHaveLength(4);
        expect(columnWidths.at(3)).toBeGreaterThanOrEqual(30 + variables.htmlTableCellSpacing);
    });

    it('keeps an amount with a currency code whole when a long merchant name is squeezed', () => {
        // Given an amount in a currency shown with letters, wider than the narrowest a text column may be squeezed to
        const amount = 'CA$1,234.56';
        const amountWidth = variables.htmlTableColumnMinWidth + 5;
        mockBoldWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH).set(amount, amountWidth);
        const expenseTable = table(EXPENSE_HEADERS, [[LONG_MERCHANT, '2026-11-19', amount]]);

        // When it is laid out in a narrow message, so the merchant column has to give up room
        const {columnWidths} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the amount column keeps its full width, since the letters of a currency code don't make it text
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(amountWidth + variables.htmlTableCellSpacing);
    });

    it('keeps a bold amount whole', () => {
        // Given a bold total and a long merchant name that makes the table squeeze its columns down to their minimums
        mockBoldWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH).set(LARGE_AMOUNT, LARGE_AMOUNT_WIDTH);
        const expenseTable = table(EXPENSE_HEADERS, [[LONG_MERCHANT, '2026-11-19', node('strong', [text(LARGE_AMOUNT)])]]);

        // When it is laid out in a narrow message
        const {columnWidths} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the amount column fits the amount's bold width, so the total isn't truncated
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(LARGE_AMOUNT_WIDTH + variables.htmlTableCellSpacing);
    });

    it('fits a short expense table without scrolling on native, where text cannot be measured', () => {
        // Given a platform that can't measure text (native)
        mockCanMeasure = false;

        // When the short expense table is laid out in a message only a little wider than a phone's
        const {contentWidth} = getTableColumnWidths(table(EXPENSE_HEADERS, EXPENSE_ROWS), NATIVE_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the estimated widths still fit, so the table doesn't scroll
        expect(contentWidth).toBe(NATIVE_VIEWPORT_WIDTH);
    });

    it('leaves spare width in the last column on native, where its text can be wider than estimated', () => {
        // Given a platform that can't measure text (native), and a percentage, which renders wider than its estimate,
        // with the width it renders at relative to the font size
        mockCanMeasure = false;
        const percentage = {value: '100%', widthToFontSizeRatio: 2.51};
        const ratesTable = table(['Name', 'Date', 'Tax'], [['United', '2026-11-19', percentage.value]]);

        // When it is laid out in a message with room to spare
        const {columnWidths} = getTableColumnWidths(ratesTable, WIDE_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the last column is at least as wide as its text, so the percentage isn't truncated
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(percentage.widthToFontSizeRatio * variables.fontSizeNormal + variables.htmlTableCellSpacing);
    });

    it('estimates dates and amounts no narrower than they render on native', () => {
        // Given a platform that can't measure text (native), and a date and an amount made of the font's wider
        // characters, with the widths they render at relative to the font size
        mockCanMeasure = false;
        const date = {value: '2026-08-08', widthToFontSizeRatio: 5.33};
        const amount = {value: 'MX$600.00', widthToFontSizeRatio: 5.28};

        // When they are laid out next to a long merchant name, which leaves them no spare room
        const {columnWidths} = getTableColumnWidths(table(EXPENSE_HEADERS, [[LONG_MERCHANT, date.value, amount.value]]), NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then both columns are at least as wide as their text, so neither value is truncated
        expect(columnWidths.at(1)).toBeGreaterThanOrEqual(date.widthToFontSizeRatio * variables.fontSizeNormal + variables.htmlTableCellSpacing);
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(amount.widthToFontSizeRatio * variables.fontSizeNormal + variables.htmlTableCellSpacing);
    });

    it('keeps short amounts whole on native', () => {
        // Given a platform that can't measure text (native), and short amounts whose currency makes up much of their
        // width, with the widths they render at relative to the font size
        mockCanMeasure = false;
        const amounts = [
            {value: '$600', widthToFontSizeRatio: 2.4},
            {value: 'MX$600', widthToFontSizeRatio: 3.88},
            {value: '₩60,000', widthToFontSizeRatio: 4.12},
        ];

        for (const amount of amounts) {
            // When each is laid out next to a long merchant name, which leaves it no spare room, under a header label too
            // short to make its column wider
            const {columnWidths} = getTableColumnWidths(table(['Merchant', 'Date', 'Tax'], [[LONG_MERCHANT, '2026-11-19', amount.value]]), NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH);

            // Then the amount column is at least as wide as its text, so the amount isn't truncated
            expect(columnWidths.at(2)).toBeGreaterThanOrEqual(amount.widthToFontSizeRatio * variables.fontSizeNormal + variables.htmlTableCellSpacing);
        }
    });

    it('shows a merchant name in capitals in full on native while there is room for it', () => {
        // Given a platform that can't measure text (native), and a merchant name in capitals, as card transactions often
        // have, with the width it renders at relative to the font size
        mockCanMeasure = false;
        const merchant = {value: 'HOME DEPOT', widthToFontSizeRatio: 6.49};

        // When it is laid out in a message with room for every value
        const {columnWidths, contentWidth} = getTableColumnWidths(table(EXPENSE_HEADERS, [[merchant.value, '2026-11-19', '$14']]), NATIVE_VIEWPORT_WIDTH, CHEVRON_WIDTH);

        // Then the merchant column is at least as wide as the name, so it isn't truncated, and the table doesn't scroll
        expect(columnWidths.at(0)).toBeGreaterThanOrEqual(merchant.widthToFontSizeRatio * variables.fontSizeNormal + variables.htmlTableCellSpacing);
        expect(contentWidth).toBe(NATIVE_VIEWPORT_WIDTH);
    });

    it('fits a four-figure amount next to a merchant name in capitals on native', () => {
        // Given a platform that can't measure text (native), and an amount whose thousands separator is much narrower
        // than its digits, with the width it renders at relative to the font size
        mockCanMeasure = false;
        const amount = {value: '$1,234.56', widthToFontSizeRatio: 4.14};
        const expenseTable = table(EXPENSE_HEADERS, [['HOME DEPOT', '2026-11-19', amount.value]]);

        // When it is laid out in a message with just enough room once the merchant name is squeezed
        const viewportWidth = 360;
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, viewportWidth, CHEVRON_WIDTH);

        // Then the table doesn't scroll, since the separator isn't given a digit's width, and the amount stays whole
        expect(contentWidth).toBe(viewportWidth);
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(amount.widthToFontSizeRatio * variables.fontSizeNormal + variables.htmlTableCellSpacing);
    });
});
