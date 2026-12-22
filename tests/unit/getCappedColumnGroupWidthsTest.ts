import getCappedColumnGroupWidths, {getCappedGroupLayout, getDraggedGroupColumnWidths} from '@components/Table/columnResize/getCappedColumnGroupWidths';
import type {ResizableColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';
import {getFixedColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';

import CONST from '@src/CONST';

const {MIN_WIDTH} = CONST.TABLES.COLUMN_RESIZE;

/** A headed column sized from its content. */
function contentColumn(key: string): ResizableColumn {
    return {key, label: key, declaredWidth: undefined, contentWidth: 0, minWidth: 0, maxWidth: Number.POSITIVE_INFINITY};
}

const columns = ['a', 'b', 'c', 'd'].map(contentColumn);

describe('getCappedColumnGroupWidths', () => {
    it('narrows the group to its cap even when the row has room for all of it, so the columns after it always get the rest', () => {
        // Given a group of three 200px columns that may take only 300px, in a row with 200px to spare
        const columnWidths = {a: 200, b: 200, c: 200, d: 100};

        // When the group is capped
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 300},
            availableColumnsWidth: 900,
        });

        // Then its columns narrow by one factor to the cap, because the cap doesn't depend on how much room the row has
        expect(cappedWidths).toEqual({a: 100, b: 100, c: 100});
    });

    it('narrows a group that holds every headed column only as far as the row overflows, because its last column would fill the room anyway', () => {
        // Given two 200px columns that may take only 300px, followed only by a 40px arrow column
        const groupColumns = [contentColumn('a'), contentColumn('b'), getFixedColumn('arrow', 40)];
        const columnWidths = {a: 200, b: 200, arrow: 40};
        const getCappedWidths = (availableColumnsWidth: number) =>
            getCappedColumnGroupWidths({columns: groupColumns, columnWidths, cappedColumnGroup: {columnKeys: ['a', 'b'], maxWidth: 300}, availableColumnsWidth});

        // When the group is capped in a row with room for it, and in one that overflows by 40px
        const cappedWidths = [500, 400].map(getCappedWidths);

        // Then it keeps its 400px while the row has room, and gives up only the 40px that overflow
        expect(cappedWidths).toEqual([{}, {a: 180, b: 180}]);
    });

    it('narrows the columns after the held one first, so the column the user resized last keeps its width', () => {
        // Given a group of three 200px columns that may take only 400px
        const columnWidths = {a: 200, b: 200, c: 200, d: 300};

        // When the group is capped with its first column held
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 400},
            availableColumnsWidth: 700,
            heldColumnKey: 'a',
        });

        // Then only the two columns after it narrow, by one factor
        expect(cappedWidths).toEqual({b: 100, c: 100});
    });

    it('narrows the columns before the held one next, once the columns after it are at their floors', () => {
        // Given a group whose last column is already near its floor, 160px over its 300px cap
        const columnWidths = {a: 200, b: 200, c: 60, d: 300};

        // When the group is capped with its middle column held
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 300},
            availableColumnsWidth: 600,
            heldColumnKey: 'b',
        });

        // Then the last column stops at its floor and the first one gives up the rest, so the held column keeps its 200px
        expect(cappedWidths).toEqual({a: 300 - 200 - MIN_WIDTH, c: MIN_WIDTH});
    });

    it('narrows the held column last, once every other column of the group is at its floor', () => {
        // Given the same group, 260px over a 200px cap
        const columnWidths = {a: 200, b: 200, c: 60, d: 300};

        // When the group is capped with its middle column held
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 200},
            availableColumnsWidth: 500,
            heldColumnKey: 'b',
        });

        // Then the other two stop at their floors and only then the held column gives up what is still over the cap
        expect(cappedWidths).toEqual({a: MIN_WIDTH, b: 200 - 2 * MIN_WIDTH, c: MIN_WIDTH});
    });

    it('narrows the group through the widths saved with the held column, the columns after it first and then the ones before it', () => {
        // Given a group whose middle column was saved at 130px, while the first one was painted at 100px and the last one at 70px
        const columnWidths = {a: 200, b: 130, c: 200, d: 300};
        const getCappedWidths = (maxWidth: number) =>
            getCappedColumnGroupWidths({
                columns,
                columnWidths,
                cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth},
                availableColumnsWidth: 600,
                heldColumnKey: 'b',
                narrowedColumnWidths: {a: 100, c: 70},
            });

        // When the cap is 130px under the group's width, then 180px, and then the 230px it was under at that save
        const cappedWidths = [400, 350, 300].map(getCappedWidths);

        // Then the last column narrows to its saved 70px before the first one gives up anything, and the first one ends at its saved 100px
        expect(cappedWidths).toEqual([
            {a: 200, c: 70},
            {a: 150, c: 70},
            {a: 100, c: 70},
        ]);
    });

    it('keeps a group that was saved narrower than its cap asked that much narrower while the cap eases', () => {
        // Given a group whose last column was dragged down to 70px, which left the first two at 100px and the group 30px inside its 300px cap
        const columnWidths = {a: 200, b: 200, c: 70, d: 300};
        const getCappedWidths = (maxWidth: number) =>
            getCappedColumnGroupWidths({
                columns,
                columnWidths,
                cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth},
                availableColumnsWidth: 600,
                heldColumnKey: 'c',
                narrowedColumnWidths: {a: 100, b: 100},
                slackWidth: 30,
            });

        // When the group is capped where it was saved, and again under a cap 50px wider
        const cappedWidths = [300, 350].map(getCappedWidths);

        // Then it paints the saved widths first, and then takes back only the 50px, so it is still 30px narrower than the cap asks
        expect(cappedWidths).toEqual([
            {a: 100, b: 100},
            {a: 125, b: 125},
        ]);
    });

    it('fills the cap to the px, so rounding never leaves the group short and its edge never shakes', () => {
        // Given three 100px columns that may take only 290px, so one factor puts each at 96.67px
        const columnWidths = {a: 100, b: 100, c: 100, d: 300};

        // When the group is capped
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 290},
            availableColumnsWidth: 500,
        });

        // Then the 2px that rounding every column down would lose go to two of them, so the group takes exactly its 290px cap
        expect(cappedWidths).toEqual({a: 97, b: 97, c: 96});
    });

    it("returns when the cap isn't a whole number of px and narrows a column to exactly its floor", () => {
        // Given a 90px and a 160px column that may take two thirds of a 200px table, which narrows the first one to exactly its 48px floor
        const columnWidths = {a: 90, b: 160, c: 200, d: 100};

        // When the group is capped
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b'], maxWidth: (200 * 2) / 3},
            availableColumnsWidth: 200,
        });

        // Then the call returns whole px widths inside the cap. Before, rounding counted the first column as at its floor in one
        // pass and above it in the next, so the passes never ended
        expect(cappedWidths).toEqual({a: MIN_WIDTH, b: 85});
    });
});

describe('getCappedGroupLayout', () => {
    const cappedColumnGroup = {columnKeys: ['a', 'b', 'c'], maxWidth: 300};

    it("saves the widths the group's other columns are painted at, so the next render paints them again", () => {
        // Given a group at its cap in a 600px table, whose middle column was dragged to 130px while the first one shows 100px and the last one 70px
        const columnWidths = {a: 200, b: 130, c: 200, d: 300};
        const paintedColumnWidths = {a: 100, b: 130, c: 70, d: 300};

        // When the group's layout is taken for the save
        const cappedGroupLayout = getCappedGroupLayout({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth: 600, heldColumnKey: 'b'});

        // Then it holds the widths the two narrowed columns show, without slack because the group is exactly at its cap
        expect(cappedGroupLayout).toEqual({narrowedColumnWidths: {a: 100, c: 70}});
    });

    it('saves how much narrower than its cap asked the group is painted, after the held column is dragged narrower', () => {
        // Given a group whose last column was dragged from 100px to 70px, which left the first two at 100px and the group 30px inside its cap
        const columnWidths = {a: 200, b: 200, c: 70, d: 300};
        const paintedColumnWidths = {a: 100, b: 100, c: 70, d: 300};

        // When the group's layout is taken for the save
        const cappedGroupLayout = getCappedGroupLayout({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth: 600, heldColumnKey: 'c'});

        // Then those 30px are saved next to the painted widths, so the first two don't widen when the save is painted
        expect(cappedGroupLayout).toEqual({narrowedColumnWidths: {a: 100, b: 100}, slackWidth: 30});
    });

    it('saves nothing when no other column of the group is painted narrower', () => {
        // Given a held middle column resized under a 600px cap, which is wide enough for the whole group
        const columnWidths = {a: 200, b: 138, c: 200, d: 300};

        // When the group's layout is taken for the save, with nothing saved before
        const cappedGroupLayout = getCappedGroupLayout({
            columns,
            columnWidths,
            paintedColumnWidths: columnWidths,
            cappedColumnGroup: {...cappedColumnGroup, maxWidth: 600},
            availableColumnsWidth: 900,
            heldColumnKey: 'b',
        });

        // Then there is nothing to paint again
        expect(cappedGroupLayout).toEqual({});
    });
});

describe('getDraggedGroupColumnWidths', () => {
    const cappedColumnGroup = {columnKeys: ['a', 'b', 'c'], maxWidth: 300};
    const startWidths = {a: 100, b: 100, c: 100, d: 300};

    it("takes a widened column's room out of the group's columns after it, so the columns before it and its edge stay put", () => {
        // Given a group at its cap
        // When its middle column is dragged 30px wider
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths: startWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'b', width: 130});

        // Then the column after it gives those 30px and the first one keeps its width, so the group stays within its cap
        expect(groupWidths).toEqual({b: 130, c: 70});
    });

    it('stops the column growing once the columns after it in the group reach their floor', () => {
        // Given a group at its cap
        // When its middle column is dragged far wider
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths: startWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'b', width: 400});

        // Then the column after it stops at the drag bound and the dragged one grows only into what that freed
        expect(groupWidths).toEqual({b: 200 - MIN_WIDTH, c: MIN_WIDTH});
    });

    it('gives the columns after it back the room the cap took, when the column narrows', () => {
        // Given a group at its cap whose last column the cap narrowed from 200px to 100px
        const uncappedWidths = {...startWidths, c: 200};

        // When its middle column is dragged 30px narrower
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'b', width: 70});

        // Then the last column grows by those 30px, toward the width it had before the cap
        expect(groupWidths).toEqual({b: 70, c: 130});
    });

    it('gives the room back in proportion to what each column after it is short of its uncapped width', () => {
        // Given a group at its cap whose middle column is 100px short of its uncapped width and whose last column is 50px short
        const uncappedWidths = {...startWidths, b: 200, c: 150};

        // When its first column is dragged 30px narrower
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'a', width: 70});

        // Then the middle column takes back 20px and the last one 10px
        expect(groupWidths).toEqual({a: 70, b: 120, c: 110});
    });

    it('leaves every column where it is painted when a drag starts, even when the cap narrowed the columns unevenly', () => {
        // Given a group at its cap whose middle column is held, so the first one shows 100px and the last one 70px of their 200px
        const paintedWidths = {a: 100, b: 130, c: 70, d: 300};
        const uncappedWidths = {a: 200, b: 130, c: 200, d: 300};

        // When a drag starts on the first column, before the pointer moves
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths: paintedWidths, uncappedWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'a', width: 100});

        // Then the two columns after it keep their painted widths, instead of sharing their room again from their uncapped widths
        expect(groupWidths).toEqual({a: 100, b: 130, c: 70});
    });

    it('takes no more than the cap for the group while the row has room to spare', () => {
        // Given a group at its cap in a row with 300px to spare
        // When its middle column is dragged far wider
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths: startWidths, cappedColumnGroup, availableColumnsWidth: 900, columnKey: 'b', width: 400});

        // Then it grows only into what the column after it frees, and none of the room the row has left goes to the group
        expect(groupWidths).toEqual({b: 200 - MIN_WIDTH, c: MIN_WIDTH});
    });

    it('leaves a group that is past its cap with every column at its floor where it is when a drag starts', () => {
        // Given a group whose three columns are at the drag bound, which together is more than its 120px cap
        const flooredWidths = {a: MIN_WIDTH, b: MIN_WIDTH, c: MIN_WIDTH, d: 300};

        // When a drag starts on its middle column, before the pointer moves
        const groupWidths = getDraggedGroupColumnWidths({
            columns,
            startWidths: flooredWidths,
            uncappedWidths: {a: 200, b: 200, c: 200, d: 300},
            cappedColumnGroup: {...cappedColumnGroup, maxWidth: 120},
            availableColumnsWidth: 600,
            columnKey: 'b',
            width: MIN_WIDTH,
        });

        // Then it keeps its width, instead of jumping narrower to bring the group back under the cap
        expect(groupWidths).toEqual({b: MIN_WIDTH, c: MIN_WIDTH});
    });

    it('lets a dragged column take the room the row has left when the group holds every headed column, until the columns after it are at their floor', () => {
        // Given two 200px columns that may take only 300px and are the only columns, in a row with 300px to spare
        const columnWidths = {a: 200, b: 200};
        const groupParams = {
            columns: columns.slice(0, 2),
            startWidths: columnWidths,
            uncappedWidths: columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b'], maxWidth: 300},
            availableColumnsWidth: 700,
        };

        // When the first column is dragged 400px wider, and then as far as the pointer goes
        const draggedWidths = getDraggedGroupColumnWidths({...groupParams, columnKey: 'a', width: 600});
        const stoppedWidths = getDraggedGroupColumnWidths({...groupParams, columnKey: 'a', width: 900});

        // Then it takes the 300px the row had left and 100px from the column after it, because no column after the group could use that room
        expect(draggedWidths).toEqual({a: 600, b: 100});

        // And it stops where that column is at its floor and the row ends at the table's edge
        expect(stoppedWidths).toEqual({a: 700 - MIN_WIDTH, b: MIN_WIDTH});
    });
});
