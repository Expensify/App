import getPinnedColumnScale, {PINNED_REGION_MAX_SHARE} from '@components/Search/pinnedCellStyles/getPinnedColumnScale';

import CONST from '@src/CONST';

const MIN_COLUMN_WIDTH = CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH;

/** Padding, checkbox and gaps of a group, which never narrow. */
const FIXED_WIDTH = 80;

const VISIBLE_WIDTH = 900;

/** What the pinned groups may cover of `VISIBLE_WIDTH`. */
const BUDGET = VISIBLE_WIDTH * PINNED_REGION_MAX_SHARE;

/** Painted width of a column at the returned scale, the way the column's style floors it. */
function getPaintedWidth(width: number, scale: number) {
    return Math.max(Math.min(width, MIN_COLUMN_WIDTH), width * scale);
}

function getPinnedWidth(columnWidths: number[]) {
    return FIXED_WIDTH + columnWidths.reduce((total, width) => total + width, 0);
}

describe('getPinnedColumnScale', () => {
    it('leaves pinned columns alone while they fit within their share of the table', () => {
        // Given pinned columns that cover less than their share of a table that scrolls far
        const columnWidths = [200, 200];

        // When the scale is worked out
        const result = getPinnedColumnScale({columnWidths, pinnedWidth: getPinnedWidth(columnWidths), visibleWidth: VISIBLE_WIDTH, overflow: 2000, minColumnWidth: MIN_COLUMN_WIDTH});

        // Then nothing narrows, so the widths the user set show as they are
        expect(result).toBeUndefined();
    });

    it('narrows every pinned column by the same factor until the groups fit their share', () => {
        // Given pinned columns 300px over their share of a table that scrolls far
        const columnWidths = [400, 200, 220];
        const pinnedWidth = getPinnedWidth(columnWidths);

        // When the scale is worked out
        const result = getPinnedColumnScale({columnWidths, pinnedWidth, visibleWidth: VISIBLE_WIDTH, overflow: 2000, minColumnWidth: MIN_COLUMN_WIDTH});

        // Then each keeps its share of the narrowed width, and the groups end exactly at their share, leaving the rest of the
        // table visible next to them
        const scale = result?.scale ?? 1;
        const paintedWidths = columnWidths.map((width) => getPaintedWidth(width, scale));
        expect(paintedWidths.at(0)).toBeCloseTo((paintedWidths.at(1) ?? 0) * 2);
        expect(FIXED_WIDTH + paintedWidths.reduce((total, width) => total + width, 0)).toBeCloseTo(BUDGET);
        expect(result?.shrink).toBeCloseTo(pinnedWidth - BUDGET);
    });

    it('keeps narrow columns whole and holds others at the floor, so the rest narrow further instead', () => {
        // Given a receipt icon, a column that would end up below the floor, and two wide ones, all pinned
        const columnWidths = [28, 90, 500, 500];
        const pinnedWidth = getPinnedWidth(columnWidths);

        // When the scale is worked out
        const result = getPinnedColumnScale({columnWidths, pinnedWidth, visibleWidth: VISIBLE_WIDTH, overflow: 2000, minColumnWidth: MIN_COLUMN_WIDTH});

        // Then the icon keeps its own width, the 90px column stops at the floor, and the wide ones take up what's left, so the
        // groups still end at their share
        const scale = result?.scale ?? 1;
        const paintedWidths = columnWidths.map((width) => getPaintedWidth(width, scale));
        expect(paintedWidths.at(0)).toBe(28);
        expect(paintedWidths.at(1)).toBe(MIN_COLUMN_WIDTH);
        expect(FIXED_WIDTH + paintedWidths.reduce((total, width) => total + width, 0)).toBeCloseTo(BUDGET);
    });

    it('narrows only until the table stops scrolling, since the whole unpinned part is visible by then', () => {
        // Given pinned columns over their share of a table that reaches only 100px past its visible part
        const columnWidths = [400, 400];
        const pinnedWidth = getPinnedWidth(columnWidths);

        // When the scale is worked out
        const result = getPinnedColumnScale({columnWidths, pinnedWidth, visibleWidth: VISIBLE_WIDTH, overflow: 100, minColumnWidth: MIN_COLUMN_WIDTH});

        // Then they narrow by those 100px only, so the table ends at the view's edge instead of leaving empty room after it
        expect(result?.shrink).toBeCloseTo(100);
    });

    it('shares one factor between the groups on both sides, so the wider group gives up more', () => {
        // Given a left group and a right group whose columns are measured together, over their shared budget
        const leftColumnWidths = [500];
        const rightColumnWidths = [250];
        const columnWidths = [...leftColumnWidths, ...rightColumnWidths];

        // When the scale is worked out
        const result = getPinnedColumnScale({columnWidths, pinnedWidth: getPinnedWidth(columnWidths), visibleWidth: VISIBLE_WIDTH, overflow: 2000, minColumnWidth: MIN_COLUMN_WIDTH});

        // Then both narrow by the same factor, the left one losing twice what the right one does
        const scale = result?.scale ?? 1;
        expect(500 - getPaintedWidth(500, scale)).toBeCloseTo((250 - getPaintedWidth(250, scale)) * 2);
    });

    it('stops at the floors when even they go past the share, leaving the rest to the scroll', () => {
        // Given so many pinned columns that their floors alone cover more than their share
        const columnWidths = Array.from({length: 14}, () => 150);
        const pinnedWidth = getPinnedWidth(columnWidths);

        // When the scale is worked out
        const result = getPinnedColumnScale({columnWidths, pinnedWidth, visibleWidth: VISIBLE_WIDTH, overflow: 2000, minColumnWidth: MIN_COLUMN_WIDTH});

        // Then every column stops at the floor rather than disappearing
        const scale = result?.scale ?? 1;
        for (const width of columnWidths) {
            expect(getPaintedWidth(width, scale)).toBe(MIN_COLUMN_WIDTH);
        }
        expect(result?.shrink).toBe((150 - MIN_COLUMN_WIDTH) * columnWidths.length);
    });
});
