import estimateTextWidth from '@components/HTMLEngineProvider/HTMLRenderers/estimateTextWidth';
import getTableColumnWidths from '@components/HTMLEngineProvider/HTMLRenderers/getTableColumnWidths';

import FontUtils from '@styles/utils/FontUtils';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

// Text measurement is a web-only canvas call, so it is mocked to return whatever each test declares, keyed by the
// measured string, with bold text and emoji read from their own maps. Setting `mockCanMeasure` to false stands in for native, where
// measurement returns null.
const mockMeasuredWidths = new Map<string, number>();
const mockBoldMeasuredWidths = new Map<string, number>();
const mockEmojiMeasuredWidths = new Map<string, number>();
const mockBoldFontWeight = String(FontUtils.fontWeight.bold);
const mockEmojiFontSize = variables.fontSizeEmojisWithinText;
let mockCanMeasure = true;
jest.mock('@libs/measureTextWidth', () => ({
    __esModule: true,
    default: (measuredText: string, font?: {fontWeight?: string; fontSize?: number}) => {
        if (!mockCanMeasure) {
            return null;
        }
        if (font?.fontSize === mockEmojiFontSize) {
            return mockEmojiMeasuredWidths.get(measuredText) ?? 0;
        }
        const widths = font?.fontWeight === mockBoldFontWeight ? mockBoldMeasuredWidths : mockMeasuredWidths;
        return widths.get(measuredText) ?? 0;
    },
    canMeasureText: () => mockCanMeasure,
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

// The sizes the table's header, body and emoji text render at.
const FONT_SIZES = {header: variables.fontSizeSmall, body: variables.fontSizeNormal, emoji: variables.fontSizeEmojisWithinText};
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
    mockMeasuredWidths.clear();
    mockBoldMeasuredWidths.clear();
    mockEmojiMeasuredWidths.clear();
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
        mockMeasuredWidths.set(measuredText, width);
    }
});

describe('getTableColumnWidths', () => {
    it('fits a short expense table in a narrow message without scrolling', () => {
        // Given the short Merchant / Date / Amount table from the report, whose values easily fit a phone-width message
        const expenseTable = table(EXPENSE_HEADERS, EXPENSE_ROWS);

        // When it is laid out in a narrow message with a chevron column for its row links
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the rows are exactly as wide as the message, so the table doesn't scroll sideways, and the columns fill it
        expect(contentWidth).toBe(NARROW_VIEWPORT_WIDTH);
        expect(sumOf(columnWidths)).toBe(NARROW_VIEWPORT_WIDTH - ROW_PADDING_WIDTH - CHEVRON_WIDTH);
    });

    it('keeps a table inside a wide message and shows a long merchant name in full while there is room for it', () => {
        // Given a table with a merchant name wider than an equal share of a wide message
        mockMeasuredWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', '$14']]);

        // When it is laid out in the wide dedicated Concierge chat
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, WIDE_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the rows end exactly at the message's edge, so the chevrons aren't clipped, and the merchant column is
        // wide enough for the whole name, since the message has room to spare
        expect(contentWidth).toBe(WIDE_VIEWPORT_WIDTH);
        expect(sumOf(columnWidths)).toBe(WIDE_VIEWPORT_WIDTH - ROW_PADDING_WIDTH - CHEVRON_WIDTH);
        expect(columnWidths.at(0)).toBeGreaterThanOrEqual(LONG_MERCHANT_WIDTH + variables.htmlTableCellSpacing);
    });

    it('squeezes a long merchant name instead of scrolling, and keeps the amount in full', () => {
        // Given a merchant name far wider than a narrow message and a large amount
        mockMeasuredWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        mockMeasuredWidths.set(LARGE_AMOUNT, LARGE_AMOUNT_WIDTH);
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', LARGE_AMOUNT]]);

        // When it is laid out in a narrow message
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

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
            mockMeasuredWidths.set(date, dateWidth);
        }
        mockMeasuredWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', '$14']]);

        // When it is laid out in a narrow message, so the merchant column has to give up room
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the merchant column takes the squeeze and the date column keeps its full width, so no date is truncated
        expect(contentWidth).toBe(NARROW_VIEWPORT_WIDTH);
        expect(columnWidths.at(0)).toBeLessThan(LONG_MERCHANT_WIDTH);
        expect(columnWidths.at(1)).toBeGreaterThanOrEqual(dateWidth + variables.htmlTableCellSpacing);
    });

    it('scrolls only when the columns genuinely need more room than the message has', () => {
        // Given a table with more long free-text columns than a narrow message can hold even at their minimum widths
        const headers = ['Merchant', 'Description', 'Category', 'Tag', 'Amount'];
        const longCell = 'A value long enough to need squeezing';
        mockMeasuredWidths.set(longCell, 300);
        const wideTable = table(headers, [[longCell, longCell, longCell, longCell, '$14']]);

        // When it is laid out in a narrow message
        const {columnWidths, contentWidth} = getTableColumnWidths(wideTable, NARROW_VIEWPORT_WIDTH, 0, FONT_SIZES);

        // Then the rows are wider than the message, so the table scrolls, and they are exactly as wide as the columns
        // need so the last column's right edge can be scrolled into view rather than clipped
        expect(contentWidth).toBeGreaterThan(NARROW_VIEWPORT_WIDTH);
        expect(contentWidth).toBe(sumOf(columnWidths) + ROW_PADDING_WIDTH);
    });

    it('truncates long text in the last column instead of widening the row for it', () => {
        // Given a two-column table whose last column holds a long sentence rather than an amount
        const sentence = 'Receipts over $75 need an itemized receipt attached before the report is submitted';
        mockMeasuredWidths.set('Rule', 30).set('Details', 45).set('Receipts', 60).set(sentence, 900);
        const rulesTable = table(['Rule', 'Details'], [['Receipts', sentence]]);

        // When it is laid out in a narrow message
        const {contentWidth} = getTableColumnWidths(rulesTable, NARROW_VIEWPORT_WIDTH, 0, FONT_SIZES);

        // Then the sentence is squeezed like any other text, so the row fits the message instead of scrolling to it
        expect(contentWidth).toBe(NARROW_VIEWPORT_WIDTH);
    });

    it('never needs more room for a shorter merchant name than for a longer one', () => {
        // Given merchant names of increasing width, next to a date and an amount that always stay whole
        mockMeasuredWidths.set('2026-11-19', 68).set('$756.79', 62);
        const contentWidths = [60, 80, 100, 111, 112, 113, 140, 200].map((merchantTextWidth) => {
            mockMeasuredWidths.set('Merchant name', merchantTextWidth);

            // When each is laid out in a narrow message
            return getTableColumnWidths(table(EXPENSE_HEADERS, [['Merchant name', '2026-11-19', '$756.79']]), NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES).contentWidth;
        });

        // Then every one fits without scrolling, since a merchant name gives up room down to the floor whatever its width
        expect(contentWidths.every((contentWidth) => contentWidth === NARROW_VIEWPORT_WIDTH)).toBe(true);
    });

    it('widens squeezed text columns once the table scrolls anyway', () => {
        // Given a table with more text columns than a narrow message can hold even at their narrowest
        const longCell = 'A long free text value';
        mockMeasuredWidths.set(longCell, 200);
        const wideTable = table(['Merchant', 'Description', 'Category', 'Tag', 'Amount'], [[longCell, longCell, longCell, longCell, '$14']]);

        // When it is laid out in a narrow message
        const {columnWidths} = getTableColumnWidths(wideTable, NARROW_VIEWPORT_WIDTH, 0, FONT_SIZES);

        // Then the text columns keep the wider minimum used once a table scrolls, instead of staying squeezed while the
        // user already scrolls sideways to read them
        for (const columnWidth of columnWidths.slice(0, 4)) {
            expect(columnWidth).toBeGreaterThanOrEqual(CONST.TABLES.DYNAMIC_COLUMNS.SCROLLED_FREE_TEXT_COLUMN_WIDTH);
        }
    });

    it('gives a header cell beyond the body columns a width of its own', () => {
        // Given a header row with one more cell than the body rows
        mockMeasuredWidths.set('Note', 30);
        const extraHeaderTable = table([...EXPENSE_HEADERS, 'Note'], EXPENSE_ROWS);

        // When it is laid out
        const {columnWidths} = getTableColumnWidths(extraHeaderTable, WIDE_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then every header cell has a column, so the extra label isn't collapsed to nothing
        expect(columnWidths).toHaveLength(4);
        expect(columnWidths.at(3)).toBeGreaterThanOrEqual(30 + variables.htmlTableCellSpacing);
    });

    it('never squeezes a column narrower than its header label', () => {
        // Given a header label wider than the narrowest a long merchant name may be squeezed to
        const longHeader = 'Merchant or vendor name';
        mockMeasuredWidths.set(longHeader, 100).set(LONG_MERCHANT, LONG_MERCHANT_WIDTH).set(LARGE_AMOUNT, LARGE_AMOUNT_WIDTH);
        const expenseTable = table([longHeader, 'Date', 'Amount'], [[LONG_MERCHANT, '2026-11-19', LARGE_AMOUNT]]);

        // When it is laid out in a narrow message, so the merchant column has to give up room
        const {columnWidths} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the merchant column keeps its whole header label
        expect(columnWidths.at(0)).toBeGreaterThanOrEqual(100 + variables.htmlTableCellSpacing);
    });

    it('measures emoji at the size they render at', () => {
        // Given a status column of emoji, which render larger than the text around them, and a long merchant name that
        // makes the table squeeze its columns down to their minimums
        mockMeasuredWidths.set('OK', 12).set('✅', 15).set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        mockEmojiMeasuredWidths.set('✅', 21);
        const statusTable = table(['Merchant', 'OK', 'Amount'], [[LONG_MERCHANT, node('emoji', [text('✅')]), '$14']]);

        // When it is laid out in a narrow message
        const {columnWidths} = getTableColumnWidths(statusTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the status column fits the emoji at its rendered size, so it isn't truncated
        expect(columnWidths.at(1)).toBeGreaterThanOrEqual(21 + variables.htmlTableCellSpacing);
    });

    it('keeps a bold amount whole, sizing its column for the wider bold face', () => {
        // Given a bold total that renders a few px wider than the same amount in the regular face, and a long merchant
        // name that makes the table squeeze its columns down to their minimums
        mockMeasuredWidths.set(LONG_MERCHANT, LONG_MERCHANT_WIDTH);
        mockMeasuredWidths.set(LARGE_AMOUNT, LARGE_AMOUNT_WIDTH);
        mockBoldMeasuredWidths.set(LARGE_AMOUNT, LARGE_AMOUNT_WIDTH + 3);
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', node('strong', [text(LARGE_AMOUNT)])]]);

        // When it is laid out in a narrow message
        const {columnWidths} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the amount column fits the bold amount, so the total isn't truncated
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(LARGE_AMOUNT_WIDTH + 3 + variables.htmlTableCellSpacing);
    });

    it('estimates widths from the font where text cannot be measured, so native tables also fit', () => {
        // Given a platform that can't measure text (native)
        mockCanMeasure = false;
        const expenseTable = table(EXPENSE_HEADERS, EXPENSE_ROWS);

        // When the short expense table is laid out in a message only a little wider than a phone's
        const {columnWidths, contentWidth} = getTableColumnWidths(expenseTable, NATIVE_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then it still fits without scrolling, and the date column is at least as wide as its estimated text, so the
        // dates aren't truncated
        expect(contentWidth).toBe(NATIVE_VIEWPORT_WIDTH);
        expect(columnWidths.at(1)).toBeGreaterThanOrEqual(estimateTextWidth('2026-11-19', FONT_SIZES.body, false) + variables.htmlTableCellSpacing);
    });

    it('estimates a bold amount in the bold face on native', () => {
        // Given a platform that can't measure text (native), a bold total, and a long merchant name that makes the
        // table squeeze its columns down to their minimums
        mockCanMeasure = false;
        const expenseTable = table(EXPENSE_HEADERS, [...EXPENSE_ROWS, [LONG_MERCHANT, '2026-11-09', node('strong', [text(LARGE_AMOUNT)])]]);

        // When it is laid out in a narrow message
        const {columnWidths} = getTableColumnWidths(expenseTable, NARROW_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the amount column fits the total's bold width, which is wider than its regular one, so it isn't truncated
        expect(columnWidths.at(2)).toBeGreaterThanOrEqual(estimateTextWidth(LARGE_AMOUNT, FONT_SIZES.body, true) + variables.htmlTableCellSpacing);
    });

    it('gives a merchant name of wide capitals the room it renders in on native', () => {
        // Given a platform that can't measure text (native), and a merchant name of wide capitals that an estimate
        // from the average character width would size too narrow
        mockCanMeasure = false;
        const expenseTable = table(EXPENSE_HEADERS, [['WOODWARD', '2026-11-19', '$756.79'], ...EXPENSE_ROWS]);

        // When it is laid out in a message wide enough for every value
        const {columnWidths} = getTableColumnWidths(expenseTable, NATIVE_VIEWPORT_WIDTH, CHEVRON_WIDTH, FONT_SIZES);

        // Then the merchant column holds the whole name, so it isn't truncated while the table appears to fit
        expect(columnWidths.at(0)).toBeGreaterThanOrEqual(estimateTextWidth('WOODWARD', FONT_SIZES.body, false) + variables.htmlTableCellSpacing);
    });
});
