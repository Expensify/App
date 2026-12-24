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

    it('saves the widths the table shows without marking a column resized, so the table paints the same from them', () => {
        // Given merchant resized in a 500px table, which is 700px now, so description took up the 200px the table gained
        const columns = [freeTextColumn('merchant', 100, 60), freeTextColumn('description', 100, 60)];
        const getLayout = (stored: StoredTableColumnWidths | undefined) =>
            getPersistedColumnLayout({columns, freshColumnWidths: {merchant: 250, description: 250}, storedTableColumnWidths: stored, tableWidth: 700, rowChromeWidths: NO_ROW_CHROME});
        const layout = getLayout({availableColumnsWidth: 500, columnWidths: {merchant: 200, description: 300}, resizedColumnKeys: ['merchant']});
        expect(layout.resolvedColumnWidths).toEqual({merchant: 200, description: 500});

        // When the layout the table shows is saved
        const shown = layout.getShownTableColumnWidths();

        // Then it holds the widths on screen against the room the table has now, and merchant is still the only resized column
        expect(shown).toEqual({availableColumnsWidth: 700, columnWidths: {merchant: 200, description: 500}, resizedColumnKeys: ['merchant']});

        // And the table paints the same from it, so the save by itself moves nothing
        expect(getLayout(shown ?? undefined).resolvedColumnWidths).toEqual(layout.resolvedColumnWidths);

        // And a table nobody resized saves nothing, because a saved layout would stop content from sizing its columns
        expect(getLayout(undefined).getShownTableColumnWidths()).toBeNull();
    });

    it('saves the last column without the leftover room it fills, so that room stays with the row and not the column', () => {
        // Given both columns resized in a 500px table, which is 700px now, so the last column paints 200px of leftover room
        const layout = getPersistedColumnLayout({
            columns: [freeTextColumn('merchant', 100, 60), freeTextColumn('description', 100, 60)],
            freshColumnWidths: {merchant: 250, description: 250},
            storedTableColumnWidths: {availableColumnsWidth: 500, columnWidths: {merchant: 200, description: 300}, resizedColumnKeys: ['merchant', 'description']},
            tableWidth: 700,
            rowChromeWidths: NO_ROW_CHROME,
        });
        expect(layout.resolvedColumnWidths).toEqual({merchant: 200, description: 500});

        // When the layout the table shows is saved
        const shown = layout.getShownTableColumnWidths();

        // Then description keeps the 300px the user gave it, so a narrower table takes the leftover back before the row overflows
        expect(shown).toEqual({availableColumnsWidth: 700, columnWidths: {merchant: 200, description: 300}, resizedColumnKeys: ['merchant', 'description']});
    });
});

describe('getPersistedColumnLayout with a capped column group', () => {
    // Three 200px columns that may take only half the table together, which is 300px in the 600px table, followed by two
    // 300px columns, all resized by the user
    const columns = ['a', 'b', 'c', 'd', 'e'].map((key) => freeTextColumn(key));
    const columnWidths = {a: 200, b: 200, c: 200, d: 300, e: 300};
    const storedTableColumnWidths = {availableColumnsWidth: 600, columnWidths, resizedColumnKeys: ['a', 'b', 'c', 'd', 'e']};
    const cappedColumnGroup = {columnKeys: ['a', 'b', 'c'], maxWidth: 300};

    function getLayout(stored: StoredTableColumnWidths | undefined, tableWidth = 600, maxWidth = tableWidth / 2, columnKeys = cappedColumnGroup.columnKeys) {
        return getPersistedColumnLayout({
            columns,
            freshColumnWidths: columnWidths,
            storedTableColumnWidths: stored,
            tableWidth,
            rowChromeWidths: NO_ROW_CHROME,
            cappedColumnGroup: {columnKeys, maxWidth},
        });
    }

    /** What the table saves once a resize settles: the widths it paints, with the resized column and its absorbers on top. */
    function settle(layout: PersistedColumnLayout, columnKey: string, width: number, isResized: boolean) {
        return layout.getStoredTableColumnWidths({...layout.resolvedColumnWidths, ...layout.getResizedColumnWidths(columnKey, width)}, columnKey, isResized) ?? undefined;
    }

    it("saves the cap's narrowing as temporary, so the group's columns widen back once their cap has room for them", () => {
        // Given the group narrowed to 100px columns in a 600px table
        const layout = getLayout(storedTableColumnWidths);
        expect(layout.resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 100});

        // When the middle column is dragged 30px wider and the save is painted
        const saved = settle(layout, 'b', 130, true);
        const savedLayout = getLayout(saved);

        // Then it paints what the drag showed, the last column giving the 30px, so nothing moves when the drag ends
        expect(savedLayout.resolvedColumnWidths).toMatchObject({a: 100, b: 130, c: 70});

        // When the table widens to 1100px, where the 550px cap is past what the group needs
        const widerLayout = getLayout(saved, 1100);

        // Then the other two are back at the 200px they had before the cap, and the dragged one keeps its width
        expect(widerLayout.resolvedColumnWidths).toMatchObject({a: 200, b: 130, c: 200});
    });

    it("saves the group's other columns at their width before the cap, with the narrower widths they show next to them", () => {
        // Given the group narrowed to 100px columns in a 600px table
        const layout = getLayout(storedTableColumnWidths);

        // When the middle column is dragged 30px wider
        const saved = settle(layout, 'b', 130, true);

        // Then the other two are saved at their 200px, so the cap's narrowing stays temporary, next to the 100px and 70px they show
        expect(saved).toMatchObject({columnWidths: {a: 200, b: 130, c: 200}, cappedGroup: {heldColumnKey: 'b', narrowedColumnWidths: {a: 100, c: 70}}});

        // And nothing says the group is narrower than its cap asks, because the drag left it exactly at the cap
        expect(saved?.cappedGroup).not.toHaveProperty('slackWidth');
    });

    it("saves no slack when the drag leaves the group exactly at its cap, even though one of its columns wasn't narrowed", () => {
        // Given a 1200px table, whose 600px cap is exactly what the three 200px columns take, so the cap narrows none of them
        const layout = getLayout(storedTableColumnWidths, 1200);
        expect(layout.resolvedColumnWidths).toMatchObject({a: 200, b: 200, c: 200});

        // When the middle column is dragged 30px wider, which only the last column makes room for
        const saved = settle(layout, 'b', 230, true);

        // Then only the last column's 170px is saved next to the dragged column, and no slack, because the group is exactly as wide as its cap
        expect(saved?.cappedGroup).toEqual({heldColumnKey: 'b', narrowedColumnWidths: {c: 170}});
    });

    it('widens the column before the dragged one back first as the table widens, and only then the one after it', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When the table widens from 600px to 700px, where the cap asks the group for 50px less than the drag took
        const widerLayout = getLayout(saved, 700);

        // Then the first column takes those 50px back, while the last one stays at 70px until the first is back at its 200px
        expect(widerLayout.resolvedColumnWidths).toMatchObject({a: 150, b: 130, c: 70});
        expect(getLayout(saved, 800).resolvedColumnWidths).toMatchObject({a: 200, b: 130, c: 70});
    });

    it('keeps the dragged column at its width after a column outside the group is resized in a wider table', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When the table widens to 900px with a 350px cap, where the first column is back at 150px, and a column outside the group is resized there
        const widerLayout = getLayout(saved, 900, 350);
        expect(widerLayout.resolvedColumnWidths).toMatchObject({a: 150, b: 130, c: 70});
        const resized = settle(widerLayout, 'd', 310, true);

        // Then the save keeps exactly what the first drag saved for the group
        expect(resized).toHaveProperty('cappedGroup', {heldColumnKey: 'b', narrowedColumnWidths: {a: 100, c: 70}});

        // And back in the 600px table the group paints what the first drag left, instead of the first column keeping its 150px
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 100, b: 130, c: 70});
    });

    it('keeps the dragged column at its new width after it is resized again in a wider table', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When the table widens to 950px and the middle column is dragged 8px wider there
        const resized = settle(getLayout(saved, 950), 'b', 138, true);

        // Then back in the 600px table it keeps its 138px
        expect(getLayout(resized).resolvedColumnWidths.b).toBe(138);
    });

    it('paints what is on screen after the dragged column is narrowed again in a wider table, and keeps its width in a narrower one', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px and the last one at 70px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When the table widens to 700px, where the first column is back at 150px, and the middle column is dragged 20px narrower there
        const widerLayout = getLayout(saved, 700);
        expect(widerLayout.resolvedColumnWidths).toMatchObject({a: 150, b: 130, c: 70});
        const resized = settle(widerLayout, 'b', 110, true);

        // Then the save paints what the drag showed, the last column having taken the 20px, so nothing moves when the drag ends
        expect(getLayout(resized, 700).resolvedColumnWidths).toMatchObject({a: 150, b: 110, c: 90});

        // And back in the 600px table the middle column keeps its 110px
        expect(getLayout(resized).resolvedColumnWidths.b).toBe(110);
    });

    it('narrows the dragged column only once the others are at their floor, and paints that again after a column outside the group is resized', () => {
        // Given the middle column dragged 30px wider, and a cap tightened to 200px, which leaves the other two at their floor
        // and takes the last 26px from the dragged column
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);
        const squeezedLayout = getLayout(saved, 600, 200);
        expect(squeezedLayout.resolvedColumnWidths).toMatchObject({a: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH, b: 104, c: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH});

        // When a column outside the group is resized under that cap
        const resized = settle(squeezedLayout, 'd', 310, true);

        // Then nothing in the group moves when the save is painted
        const {a, b, c} = squeezedLayout.resolvedColumnWidths;
        expect(getLayout(resized, 600, 200).resolvedColumnWidths).toMatchObject({a, b, c});

        // And the dragged column gets its 130px back once the cap eases
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 100, b: 130, c: 70});
    });

    it('moves nothing when a drag starts on a column before the one the user resized last', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px and the last one at 70px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);
        const savedLayout = getLayout(saved);

        // When a drag starts on the first column, before the pointer moves
        const draggedWidths = savedLayout.getResizedColumnWidths('a', savedLayout.resolvedColumnWidths.a ?? 0);

        // Then the two columns after it keep the widths they show, instead of sharing their room again
        expect(draggedWidths).toEqual({a: 100, b: 130, c: 70});
    });

    it('takes only what the pointer travelled from the columns after a dragged one, in the first frame the drag paints', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px and the last one at 70px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);
        const savedLayout = getLayout(saved);

        // When the first column's edge is dragged 4px wider, which is the first travel past the drag slop
        const draggedWidths = savedLayout.getResizedColumnWidths('a', (savedLayout.resolvedColumnWidths.a ?? 0) + 4);

        // Then the two columns after it give up those 4px from the widths they show, instead of sharing their room again
        expect(draggedWidths).toEqual({a: 104, b: 127, c: 69});
    });

    it("leaves the group's other columns where they are when its last column is dragged narrower, and keeps them there when the save is painted", () => {
        // Given the group narrowed to 100px columns in a 600px table
        const layout = getLayout(storedTableColumnWidths);

        // When the last column is dragged 30px narrower, which no column after it can take
        const saved = settle(layout, 'c', 70, true);

        // Then the 30px the group is now inside its cap are saved, so the first two don't widen when the save is painted
        expect(saved).toMatchObject({cappedGroup: {narrowedColumnWidths: {a: 100, b: 100}, slackWidth: 30}});
        expect(getLayout(saved).resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 70});

        // And in a 700px table, where the cap asks the group for 50px less, the first two get those 50px back
        expect(getLayout(saved, 700).resolvedColumnWidths).toMatchObject({a: 125, b: 125, c: 70});
    });

    it("leaves the group as it is when a column outside it is resized, after the group's last column was dragged narrower", () => {
        // Given the last group column dragged 30px narrower in a 600px table, which saves the group 30px narrower than its cap asks
        const saved = settle(getLayout(storedTableColumnWidths), 'c', 70, true);

        // When the table widens to 1100px, where every column fits, and a column outside the group is resized 8px wider there
        const widerLayout = getLayout(saved, 1100);
        expect(widerLayout.resolvedColumnWidths).toEqual({a: 200, b: 200, c: 70, d: 300, e: 330});
        const resized = settle(widerLayout, 'd', 308, true);

        // Then the row overflows by those 8px and the group gives up none of them, because only its cap narrows it
        expect(getLayout(resized, 1100).resolvedColumnWidths).toEqual({a: 200, b: 200, c: 70, d: 308, e: 330});

        // And back in the 600px table the group is still the 30px narrower that the first drag left it
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 70});
    });

    it('keeps the group as narrow as the last drag left it, after a column outside it is resized in a narrower table', () => {
        // Given the last group column dragged 30px narrower in a 600px table, which saves the group 30px narrower than its cap asks
        const saved = settle(getLayout(storedTableColumnWidths), 'c', 70, true);

        // When the table narrows to 500px, where the cap asks for more than that drag left, and a column outside the group is resized there
        const narrowerLayout = getLayout(saved, 500);
        expect(narrowerLayout.resolvedColumnWidths).toMatchObject({a: 90, b: 90, c: 70});
        const resized = settle(narrowerLayout, 'd', 308, true);

        // Then the 30px are still saved, so back in the 600px table the first two paint the 100px the drag left them at
        expect(resized).toMatchObject({cappedGroup: {narrowedColumnWidths: {a: 100, b: 100}, slackWidth: 30}});
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 70});
    });

    it('forgets the narrower width saved for a column that was unpinned since, when a column outside the group is resized', () => {
        // Given the middle group column dragged 30px wider, which saves the 70px the last one shows, and the last one unpinned after that
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);
        expect(saved?.cappedGroup?.narrowedColumnWidths).toEqual({a: 100, c: 70});
        const unpinnedLayout = getLayout(saved, 600, 300, ['a', 'b']);

        // When a column outside the group is resized
        const resized = settle(unpinnedLayout, 'd', 320, true);

        // Then only the width of the column still in the group is kept, so once the last one is pinned again, a 500px cap takes
        // the 30px it asks for from the first one, and not from the last one on its way back to 70px
        expect(resized?.cappedGroup?.narrowedColumnWidths).toEqual({a: 100});
        expect(getLayout(resized, 1000, 500, ['a', 'b', 'c']).resolvedColumnWidths).toMatchObject({a: 170, b: 130, c: 200});
    });

    it("doesn't let the group's columns absorb the room the table loses", () => {
        // Given a table where the user hasn't resized any column, whose middle group column is dragged 30px wider
        const saved = settle(getLayout(undefined), 'b', 130, true);

        // When the table narrows by 100px under the same 300px cap
        const narrowerLayout = getLayout(saved, 500, 300);

        // Then the two columns outside the group absorb the 100px, and the group paints what it did in the 600px table
        expect(narrowerLayout.resolvedColumnWidths).toEqual({a: 100, b: 130, c: 70, d: 250, e: 250});
    });

    it('keeps the dragged column at its width after a column outside the group is resized in a wider table, when the user never resized the others', () => {
        // Given a table where the user hasn't resized any column, whose last group column is dragged 30px narrower
        const saved = settle(getLayout(undefined), 'c', 70, true);

        // When the table widens to 1100px and the last column of the row is dragged 30px wider there
        const widerLayout = getLayout(saved, 1100);
        const resized = settle(widerLayout, 'e', (widerLayout.resolvedColumnWidths.e ?? 0) + 30, true);

        // Then the dragged group column still has its 70px there, and in an 800px table, where the 400px cap narrows the other two and not it
        expect(getLayout(resized, 1100).resolvedColumnWidths.c).toBe(70);
        expect(getLayout(resized, 800).resolvedColumnWidths).toMatchObject({a: 150, b: 150, c: 70});
    });

    it('ends the row at the edge of a table wide enough for every column, after a drag in a narrow table where the cap narrowed the group', () => {
        // Given a table where the user hasn't resized any column, whose middle group column is dragged 30px wider in a 600px table
        const saved = settle(getLayout(undefined), 'b', 130, true);

        // When the table widens to 1200px, where the group fits its 600px cap
        const widerLayout = getLayout(saved, 1200, 600);

        // Then the two columns outside the group share only the 70px the row has left, so the table doesn't scroll sideways
        expect(widerLayout.resolvedColumnWidths).toEqual({a: 200, b: 130, c: 200, d: 335, e: 335});
    });

    it('gives the column before the dragged one its whole width back once it leaves the group', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When the first column is unpinned, so the cap no longer narrows it
        const unpinnedLayout = getLayout(saved, 600, 300, ['b', 'c']);

        // Then it's back at the 200px it had before the cap
        expect(unpinnedLayout.resolvedColumnWidths).toMatchObject({a: 200, b: 130});
    });

    it('keeps the dragged column at its width when the column after it leaves the group', () => {
        // Given the middle column dragged 30px wider, which the last column made room for
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When the last column is unpinned, so it no longer gives up any width to the cap
        const unpinnedLayout = getLayout(saved, 600, 300, ['a', 'b']);

        // Then the first column gives up the 30px the group is past its cap, so the dragged one keeps its 130px
        expect(unpinnedLayout.resolvedColumnWidths).toMatchObject({a: 170, b: 130, c: 200});
    });

    it('forgets the dragged column once it leaves the group and another column is resized', () => {
        // Given the middle column dragged 30px wider, which saves it as the one the group narrows around
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);
        expect(saved).toMatchObject({cappedGroup: {heldColumnKey: 'b', narrowedColumnWidths: {a: 100, c: 70}}});

        // When it is unpinned with the column after it, and a column outside the group is resized
        const unpinnedLayout = getLayout(saved, 600, 300, ['a']);
        const resized = settle(unpinnedLayout, 'd', 310, true);

        // Then the save no longer names it or the widths saved with it
        expect(resized).toEqual({availableColumnsWidth: 600, columnWidths: {a: 200, b: 130, c: 200, d: 310, e: 300}, resizedColumnKeys: ['a', 'b', 'c', 'd', 'e']});
    });

    it('keeps the held column and the widths saved with it when the shown layout is saved', () => {
        // Given the middle column dragged 30px wider, which saved it as held with the narrower widths the other two showed
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When the layout the table shows is saved in a 700px table, as pinning another column does
        const shown = getLayout(saved, 700).getShownTableColumnWidths();

        // Then only the room it was saved at changes, so the group keeps narrowing around the held column
        expect(shown).toEqual({...saved, availableColumnsWidth: 700});
    });

    it('forgets the dragged column once no column is pinned anymore and another column is resized', () => {
        // Given the middle column dragged 30px wider, which saves it as the one the group narrows around
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);

        // When every column is unpinned, so the table has no capped group, and a column is resized
        const unpinnedLayout = getPersistedColumnLayout({columns, freshColumnWidths: columnWidths, storedTableColumnWidths: saved, tableWidth: 600, rowChromeWidths: NO_ROW_CHROME});
        const resized = settle(unpinnedLayout, 'd', 310, true);

        // Then the save holds nothing of the group, so columns pinned again later start from their own widths
        expect(resized).toEqual({availableColumnsWidth: 600, columnWidths: {a: 200, b: 130, c: 200, d: 310, e: 300}, resizedColumnKeys: ['a', 'b', 'c', 'd', 'e']});
    });

    it('narrows the rest of the group together once the dragged column leaves it', () => {
        // Given the last group column dragged 30px narrower, which saves the 100px the first two show next to it
        const saved = settle(getLayout(storedTableColumnWidths), 'c', 70, true);

        // When that column is unpinned, so no column of the group is held anymore
        const unpinnedLayout = getLayout(saved, 600, 300, ['a', 'b']);

        // Then the other two narrow by one factor to the cap, instead of to the widths saved around the column that left
        expect(unpinnedLayout.resolvedColumnWidths).toMatchObject({a: 150, b: 150, c: 70});
    });

    it('keeps holding the dragged column after a column outside the group is resized, when the cap narrowed nothing at that drag', () => {
        // Given the middle column dragged to 130px in a 1300px table, whose 650px cap is past what the group needs, so nothing is saved next to it
        const saved = settle(getLayout(storedTableColumnWidths, 1300), 'b', 130, true);
        expect(saved).toHaveProperty('cappedGroup', {heldColumnKey: 'b'});

        // When a column outside the group is resized there
        const resized = settle(getLayout(saved, 1300), 'd', 310, true);

        // Then the save still names only the dragged column, which keeps its 130px back in the 600px table
        expect(resized).toHaveProperty('cappedGroup', {heldColumnKey: 'b'});
        expect(getLayout(resized).resolvedColumnWidths).toMatchObject({a: 122, b: 130, c: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH});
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
        expect(getLayout(fitted).resolvedColumnWidths).toMatchObject({b: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH, c: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH});

        // When the first column is reset to its 200px fresh width
        const reset = settle(getLayout(fitted), 'a', 200, false);

        // Then the other two are back from their floor, the three narrowing together to the cap again
        expect(reset).not.toHaveProperty('cappedGroup');
        expect(getLayout(reset).resolvedColumnWidths).toMatchObject({a: 100, b: 100, c: 100});
    });

    it('lets the whole group narrow together again once another of its columns is reset', () => {
        // Given the middle column dragged 30px wider, which left the first one at 100px and the last one at 70px
        const saved = settle(getLayout(storedTableColumnWidths), 'b', 130, true);
        const savedLayout = getLayout(saved);

        // When the last column is reset
        const resetWidth = savedLayout.getTargetColumnWidth('c', CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.RESET) ?? 0;
        const reset = settle(savedLayout, 'c', resetWidth, false);

        // Then no column is held anymore, so the three narrow by one factor
        expect(reset).not.toHaveProperty('cappedGroup');
        expect(getLayout(reset).resolvedColumnWidths).toMatchObject({a: 113, b: 74, c: 113});
    });

    it('saves a reset column at its fresh width, even when the cap lets it widen only part of the way', () => {
        // Given the first column, whose fresh width is 260px, dragged down to 60px, which let the other two widen to 120px
        const freshColumnWidths = {...columnWidths, a: 260};
        const getWideFreshLayout = (stored: StoredTableColumnWidths | undefined, tableWidth = 600) =>
            getPersistedColumnLayout({
                columns,
                freshColumnWidths,
                storedTableColumnWidths: stored,
                tableWidth,
                rowChromeWidths: NO_ROW_CHROME,
                cappedColumnGroup: {...cappedColumnGroup, maxWidth: tableWidth / 2},
            });
        const narrowed = settle(getWideFreshLayout(storedTableColumnWidths), 'a', 60, true);
        const narrowedLayout = getWideFreshLayout(narrowed);
        expect(narrowedLayout.resolvedColumnWidths).toMatchObject({a: 60, b: 120, c: 120});

        // When the first column is reset, which widens it only to 204px, because the other two stop at their floor
        const resetWidth = narrowedLayout.getTargetColumnWidth('a', CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.RESET) ?? 0;
        expect(narrowedLayout.getResizedColumnWidths('a', resetWidth)).toMatchObject({a: cappedColumnGroup.maxWidth - 2 * CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH});
        const reset = settle(narrowedLayout, 'a', resetWidth, false);

        // Then it is saved at its 260px, so the group narrows together again and a table whose cap fits the group shows the column at that width
        expect(reset?.columnWidths).toMatchObject({a: 260, b: 200, c: 200});
        expect(getWideFreshLayout(reset).resolvedColumnWidths).toMatchObject({a: 118, b: 91, c: 91});
        expect(getWideFreshLayout(reset, 1400).resolvedColumnWidths).toMatchObject({a: 260, b: 200, c: 200});
    });
});

describe('getPersistedColumnLayout with every resizable column in the capped group', () => {
    // Three 300px free-text columns, all in the group, followed by a fixed 100px column
    const columns = [freeTextColumn('a'), freeTextColumn('b'), freeTextColumn('c'), getFixedColumn('amount', 100)];
    const freshColumnWidths = {a: 300, b: 300, c: 300, amount: 100};

    function getLayout(stored: StoredTableColumnWidths | undefined, tableWidth: number, maxWidth: number) {
        return getPersistedColumnLayout({
            columns,
            freshColumnWidths,
            storedTableColumnWidths: stored,
            tableWidth,
            rowChromeWidths: NO_ROW_CHROME,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth},
        });
    }

    function settle(layout: PersistedColumnLayout, columnKey: string, width: number) {
        return layout.getStoredTableColumnWidths({...layout.resolvedColumnWidths, ...layout.getResizedColumnWidths(columnKey, width)}, columnKey, true) ?? undefined;
    }

    it("takes the row's leftover from the group's last column before the row overflows", () => {
        // Given a 1300px table, where the first column was dragged 100px narrower, so the last one paints the 400px the row has left
        const saved = settle(getLayout(undefined, 1300, 800), 'a', 200);
        const layout = getLayout(saved, 1300, 800);
        expect(layout.resolvedColumnWidths).toEqual({a: 200, b: 300, c: 700, amount: 100});

        // When the first column is dragged 50px wider
        const draggedWidths = layout.getResizedColumnWidths('a', 250);

        // Then the last column gives up 50px of the leftover, so the row still ends at the table's edge
        expect(draggedWidths).toEqual({a: 250, b: 300, c: 650});

        // And the save paints the same widths
        expect(getLayout(settle(layout, 'a', 250), 1300, 800).resolvedColumnWidths).toEqual({a: 250, b: 300, c: 650, amount: 100});
    });

    it('narrows the columns after a dragged column only once the leftover is used up', () => {
        // Given the same table, with 400px of leftover in the last column
        const saved = settle(getLayout(undefined, 1300, 800), 'a', 200);
        const layout = getLayout(saved, 1300, 800);

        // When the first column is dragged 500px wider, 100px more than the leftover
        const draggedWidths = layout.getResizedColumnWidths('a', 700);

        // Then the two columns after it give up those 100px by one factor, and the row ends at the table's edge
        expect(draggedWidths).toEqual({a: 700, b: 250, c: 250});

        // And the save paints the same widths
        expect(getLayout(settle(layout, 'a', 700), 1300, 800).resolvedColumnWidths).toEqual({a: 700, b: 250, c: 250, amount: 100});
    });

    it("doesn't save the leftover as the last column's width, after the dragged column is resized again where that column paints it", () => {
        // Given a 700px table with a 400px cap, where the middle column was dragged 8px wider, which the last column made room for
        const saved = settle(getLayout(undefined, 700, 400), 'b', 208);
        expect(saved).toMatchObject({cappedGroup: {heldColumnKey: 'b', narrowedColumnWidths: {a: 200, c: 192}}});

        // When the table widens to 1300px, where the last column paints 392px of leftover, and the middle column is dragged 8px narrower there
        const widerLayout = getLayout(saved, 1300, 800);
        expect(widerLayout.resolvedColumnWidths).toEqual({a: 300, b: 208, c: 692, amount: 100});
        const resized = settle(widerLayout, 'b', 200);

        // Then the last column is saved at its own 300px, and not as narrowed, because the leftover isn't its width
        expect(resized).toMatchObject({columnWidths: {c: 300}});
        expect(resized?.cappedGroup).toEqual({heldColumnKey: 'b'});

        // And back in the 700px table the middle column keeps its 200px
        expect(getLayout(resized, 700, 400).resolvedColumnWidths.b).toBe(200);
    });

    it("keeps the first column where the drag left it, when the dragged column narrows so far that the last one paints the row's leftover", () => {
        // Given a 700px table with a 400px cap, where the middle column was dragged 8px wider, which left the first one at 200px
        const saved = settle(getLayout(undefined, 700, 400), 'b', 208);
        const layout = getLayout(saved, 700, 400);

        // When the middle column is dragged down to 60px, which gives the last one its 300px back and leaves 40px of the row unused
        const draggedWidths = layout.getResizedColumnWidths('b', 60);
        expect(draggedWidths).toEqual({b: 60, c: 340});

        // Then the save paints the same widths, with the first column still at 200px, because the leftover the last column paints isn't its own width
        expect(getLayout(settle(layout, 'b', 60), 700, 400).resolvedColumnWidths).toEqual({a: 200, b: 60, c: 340, amount: 100});
    });
});
