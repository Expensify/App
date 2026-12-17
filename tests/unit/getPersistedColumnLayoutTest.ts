import getPersistedColumnLayout from '@components/Table/columnResize/getPersistedColumnLayout';
import type {PersistedColumnLayout} from '@components/Table/columnResize/getPersistedColumnLayout';
import type {RowChromeWidths} from '@components/Table/columnResize/getResizableColumnLayout';
import type {ResizableColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';
import {getFixedColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';

import CONST from '@src/CONST';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

// No checkbox, gaps, margin or padding, so the columns share the whole table width.
const NO_ROW_CHROME: RowChromeWidths = {selectionColumnWidth: 0, totalGapWidth: 0, rowMarginWidth: 0, rowPaddingWidth: 0};

/** A headed, content-sized column, so it resizes. */
function freeTextColumn(key: string, contentWidth = 0, minWidth = 0): ResizableColumn {
    return {key, label: key, declaredWidth: undefined, contentWidth, minWidth, maxWidth: Number.POSITIVE_INFINITY};
}

describe('getPersistedColumnLayout', () => {
    it('resizes only the free-text columns and gives the last one the leftover, keeping fixed and hugged columns at their width', () => {
        // Given a date column, two free-text columns and a status badge, whose fresh widths leave 30px of the row unused
        const columns = [getFixedColumn('date', 62), freeTextColumn('merchant'), freeTextColumn('description'), getFixedColumn('status', 70)];

        // When the layout is built with nothing saved
        const layout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: {date: 62, merchant: 200, description: 150, status: 70},
            storedTableColumnWidths: undefined,
            tableWidth: 512,
            rowChromeWidths: NO_ROW_CHROME,
        });

        // Then only the free-text edges drag, and the leftover goes to the last of them rather than to the badge
        expect(layout.resizableColumnKeys).toEqual(['merchant', 'description']);
        expect(layout.resolvedColumnWidths).toEqual({date: 62, merchant: 200, description: 180, status: 70});
    });

    it('keeps a resized column at its width when the table narrows, with the other free-text columns absorbing the change', () => {
        // Given a save where merchant was dragged to 300px in a table whose columns had 600px
        const columns = [getFixedColumn('date', 62), freeTextColumn('merchant', 100, 60), freeTextColumn('description', 100, 60), freeTextColumn('category', 100, 60)];
        const storedTableColumnWidths = {availableColumnsWidth: 600, columnWidths: {date: 62, merchant: 300, description: 119, category: 119}, resizedColumnKeys: ['merchant']};

        // When the table loses 100px
        const layout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: {date: 62, merchant: 179, description: 179, category: 180},
            storedTableColumnWidths,
            tableWidth: 500,
            rowChromeWidths: NO_ROW_CHROME,
        });

        // Then merchant keeps the width the user gave it and the untouched columns split the lost room
        expect(layout.resolvedColumnWidths).toEqual({date: 62, merchant: 300, description: 69, category: 69});
    });

    it('starts a column added since the save at its content width and hands a hidden column’s width to the others', () => {
        // Given a save with merchant dragged to 200px and a 150px category column, which the user has since hidden and
        // replaced with a tag column
        const columns = [freeTextColumn('merchant', 100, 60), freeTextColumn('description', 100, 60), freeTextColumn('tag', 90, 60)];
        const storedTableColumnWidths = {availableColumnsWidth: 600, columnWidths: {merchant: 200, description: 250, category: 150}, resizedColumnKeys: ['merchant']};

        // When the layout is built with the columns given the same 600px
        const layout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: {merchant: 200, description: 200, tag: 200},
            storedTableColumnWidths,
            tableWidth: 600,
            rowChromeWidths: NO_ROW_CHROME,
        });

        // Then the tag column starts at its 90px content, merchant stays at 200px, and description takes the 60px the
        // hidden category column freed beyond what tag needs, so the row still fills the table
        expect(layout.resolvedColumnWidths).toEqual({merchant: 200, description: 310, tag: 90});
    });

    it('fits a column to its whole content and resets it to the width a fresh load gives it', () => {
        // Given a saved layout with merchant dragged to 120px, whose content needs 260px and whose fresh width is 210px
        const columns = [freeTextColumn('merchant', 260, 60), freeTextColumn('description', 100, 60)];
        const storedTableColumnWidths = {availableColumnsWidth: 500, columnWidths: {merchant: 120, description: 380}, resizedColumnKeys: ['merchant']};

        // When the layout is built
        const layout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: {merchant: 210, description: 290},
            storedTableColumnWidths,
            tableWidth: 500,
            rowChromeWidths: NO_ROW_CHROME,
        });

        // Then a click fits it to its content and a second click puts it back where a reload would
        expect(layout.getTargetColumnWidth('merchant', CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.FIT)).toBe(260);
        expect(layout.getTargetColumnWidth('merchant', CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.RESET)).toBe(210);
    });

    it('clears the save once the last resized column is reset, and keeps every other resized column on a reset', () => {
        // Given merchant and description both resized
        const columns = [freeTextColumn('merchant', 100, 60), freeTextColumn('description', 100, 60)];
        const storedTableColumnWidths = {availableColumnsWidth: 500, columnWidths: {merchant: 200, description: 300}, resizedColumnKeys: ['merchant', 'description']};
        const layout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: {merchant: 250, description: 250},
            storedTableColumnWidths,
            tableWidth: 500,
            rowChromeWidths: NO_ROW_CHROME,
        });

        // When merchant is reset
        const afterReset = layout.getStoredTableColumnWidths({merchant: 250, description: 250}, 'merchant', false);

        // Then description stays resized and the save is measured against the room the columns had
        expect(afterReset).toEqual({availableColumnsWidth: 500, columnWidths: {merchant: 250, description: 250}, resizedColumnKeys: ['description']});

        // When the only resized column left is reset instead
        const onlyResizedLayout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: {merchant: 250, description: 250},
            storedTableColumnWidths: {...storedTableColumnWidths, resizedColumnKeys: ['merchant']},
            tableWidth: 500,
            rowChromeWidths: NO_ROW_CHROME,
        });

        // Then nothing is left to save, so the table goes back to content sizing
        expect(onlyResizedLayout.getStoredTableColumnWidths({merchant: 250, description: 250}, 'merchant', false)).toBeNull();
    });
});

describe('getPersistedColumnLayout with a capped column group', () => {
    // Three 200px columns that may take only 300px together, followed by two 300px columns, all resized by the user
    const columns = ['a', 'b', 'c', 'd', 'e'].map((key) => freeTextColumn(key));
    const columnWidths = {a: 200, b: 200, c: 200, d: 300, e: 300};
    const storedTableColumnWidths = {availableColumnsWidth: 600, columnWidths, resizedColumnKeys: ['a', 'b', 'c', 'd', 'e']};
    const cappedColumnGroup = {columnKeys: ['a', 'b', 'c'], maxWidth: 300};

    function getLayout(stored: StoredTableColumnWidths, tableWidth = 600, maxWidth = cappedColumnGroup.maxWidth) {
        return getPersistedColumnLayout({
            columns,
            freshColumnWidths: columnWidths,
            storedTableColumnWidths: stored,
            tableWidth,
            rowChromeWidths: NO_ROW_CHROME,
            cappedColumnGroup: {...cappedColumnGroup, maxWidth},
        });
    }

    /** What the table saves once a resize settles: the widths it paints, with the resized column and its absorbers on top. */
    function settle(layout: PersistedColumnLayout, columnKey: string, width: number, isResized: boolean) {
        return layout.getStoredTableColumnWidths({...layout.resolvedColumnWidths, ...layout.getResizedColumnWidths(columnKey, width)}, columnKey, isResized);
    }

    it("saves the cap's narrowing as temporary, so the group's columns widen back once the table has room", () => {
        // Given the group narrowed to 100px columns in a 600px table
        const layout = getLayout(storedTableColumnWidths);
        expect(layout.resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 100});

        // When the middle column is dragged 30px wider and the save is painted
        const saved = settle(layout, 'b', 130, true);
        const savedLayout = getLayout(saved ?? storedTableColumnWidths);

        // Then it paints what the drag showed, the last column giving the 30px, so nothing moves when the drag ends
        expect(savedLayout.resolvedColumnWidths).toMatchObject({a: 100, b: 130, c: 70});

        // When the table widens past what the columns need
        const widerLayout = getLayout(saved ?? storedTableColumnWidths, 1100);

        // Then the first column is back at the 200px it had before the cap and the dragged one keeps its width, while the last
        // one still gives up the 30px the row overflows by
        expect(widerLayout.resolvedColumnWidths).toMatchObject({a: 200, b: 130, c: 170});
    });

    it('saves the column before the dragged one at the width it shows, so an older app that ignores its uncapped width paints it as the drag left it', () => {
        // Given the group narrowed to 100px columns in a 600px table
        const layout = getLayout(storedTableColumnWidths);

        // When the middle column is dragged 30px wider
        const saved = settle(layout, 'b', 130, true);

        // Then the first column is saved at the 100px it shows, with the 200px it had before the cap next to it
        expect(saved).toMatchObject({columnWidths: {a: 100, b: 130, c: 200}, heldColumnKey: 'b', uncappedColumnWidths: {a: 200}});
    });

    it('widens the column before the dragged one back first as the table widens, and only then the one after it', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true) ?? storedTableColumnWidths;

        // When the table widens from 600px to 950px, where the cap asks the group for 50px less than the drag took
        const widerLayout = getLayout(saved, 950);

        // Then the first column takes those 50px back, while the last one stays at 70px until the first is back at its 200px
        expect(widerLayout.resolvedColumnWidths).toMatchObject({a: 150, b: 130, c: 70});
        expect(getLayout(saved, 1000).resolvedColumnWidths).toMatchObject({a: 200, b: 130, c: 70});
    });

    it('keeps the dragged column at its width after a column outside the group is resized in a wider table', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true) ?? storedTableColumnWidths;

        // When the table widens to 900px with a 350px cap, where the first column is back at 150px, and a column outside the group is resized there
        const widerLayout = getLayout(saved, 900, 350);
        expect(widerLayout.resolvedColumnWidths).toMatchObject({a: 150, b: 130, c: 70});
        const resized = settle(widerLayout, 'd', 310, true) ?? saved;

        // Then back in the 600px table the group paints what the first drag left, instead of the first column keeping its 150px
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 100, b: 130, c: 70});
    });

    it('keeps the dragged column at its new width after it is resized again in a wider table', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true) ?? storedTableColumnWidths;

        // When the table widens to 950px and the middle column is dragged 8px wider there
        const resized = settle(getLayout(saved, 950), 'b', 138, true) ?? saved;

        // Then back in the 600px table it keeps its 138px, the last column giving the 8px and the first one staying at 100px
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 100, b: 138, c: 62});
    });

    it('paints the group as it was when a column outside it is resized while the cap narrows the dragged column too', () => {
        // Given the middle column dragged 30px wider, and a cap tightened to 250px, which narrows the dragged column too
        // because the last column is already at its floor and the first one at the width the drag left it
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true) ?? storedTableColumnWidths;
        const squeezedLayout = getLayout(saved, 600, 250);
        expect(squeezedLayout.resolvedColumnWidths.b).toBeLessThan(130);

        // When a column outside the group is resized under that cap
        const resized = settle(squeezedLayout, 'd', 310, true) ?? saved;

        // Then nothing in the group moves when the save is painted
        const {a, b, c} = squeezedLayout.resolvedColumnWidths;
        expect(getLayout(resized, 600, 250).resolvedColumnWidths).toMatchObject({a, b, c});

        // And the dragged column gets its 130px back once the cap eases
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 100, b: 130, c: 70});
    });

    it('gives the column before the dragged one its whole width back once it leaves the group', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true) ?? storedTableColumnWidths;

        // When the first column is unpinned, so the cap no longer narrows it
        const unpinnedLayout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: columnWidths,
            storedTableColumnWidths: saved,
            tableWidth: 600,
            rowChromeWidths: NO_ROW_CHROME,
            cappedColumnGroup: {...cappedColumnGroup, columnKeys: ['b', 'c']},
        });

        // Then it's back at the 200px it had before the cap
        expect(unpinnedLayout.resolvedColumnWidths).toMatchObject({a: 200, b: 130});
    });

    it('keeps the dragged column at its width when the column after it leaves the group', () => {
        // Given the middle column dragged 30px wider, which the last column made room for
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true) ?? storedTableColumnWidths;

        // When the last column is unpinned, so it no longer gives up any width to the cap
        const unpinnedLayout = getPersistedColumnLayout({
            columns,
            freshColumnWidths: columnWidths,
            storedTableColumnWidths: saved,
            tableWidth: 600,
            rowChromeWidths: NO_ROW_CHROME,
            cappedColumnGroup: {...cappedColumnGroup, columnKeys: ['a', 'b']},
        });

        // Then the first column gives up the 30px the group is past its cap, so the dragged one keeps its 130px
        expect(unpinnedLayout.resolvedColumnWidths).toMatchObject({a: 170, b: 130, c: 200});
    });

    it('gives a column the cap squeezed its room back when the column before it narrows later', () => {
        // Given the middle column dragged 30px wider, which narrowed the last one to 70px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);
        const savedLayout = getLayout(saved ?? storedTableColumnWidths);

        // When the middle column is dragged 30px narrower in a second drag
        const narrowed = settle(savedLayout, 'b', 100, true);

        // Then the last column takes those 30px back
        expect(getLayout(narrowed ?? storedTableColumnWidths).resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 100});
    });

    it('lets the whole group narrow together again once the column the user resized last is reset', () => {
        // Given the first column fitted to 500px of content, which took the other two to their floor
        const fittedColumns = [freeTextColumn('a', 500), ...columns.slice(1)];
        const fittedLayout = getPersistedColumnLayout({
            columns: fittedColumns,
            freshColumnWidths: columnWidths,
            storedTableColumnWidths,
            tableWidth: 600,
            rowChromeWidths: NO_ROW_CHROME,
            cappedColumnGroup,
        });
        const fitWidth = fittedLayout.getTargetColumnWidth('a', CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.FIT) ?? 0;
        const fitted = settle(fittedLayout, 'a', fitWidth, true);
        expect(getLayout(fitted ?? storedTableColumnWidths).resolvedColumnWidths).toMatchObject({b: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH, c: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH});

        // When the first column is reset to its 200px fresh width
        const reset = settle(getLayout(fitted ?? storedTableColumnWidths), 'a', 200, false);

        // Then the other two are back from their floor, the three narrowing together to the cap again
        expect(reset).not.toHaveProperty('heldColumnKey');
        expect(getLayout(reset ?? storedTableColumnWidths).resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 100});
    });
});
