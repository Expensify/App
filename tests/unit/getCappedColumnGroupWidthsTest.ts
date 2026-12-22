import getCappedColumnGroupWidths, {getDraggedGroupColumnWidths} from '@components/Table/columnResize/getCappedColumnGroupWidths';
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

        // When the group is capped in a row with room for it, in one that overflows by 40px, and in one too narrow for its cap
        const cappedWidths = [500, 400, 300].map(getCappedWidths);

        // Then it keeps its 400px while the row has room, gives up only the 40px that overflow, and never narrows below its 300px cap
        expect(cappedWidths).toEqual([{}, {a: 180, b: 180}, {a: 150, b: 150}]);
    });

    it("counts the group's fixed column against the cap, and narrows only the columns that resize", () => {
        // Given a group of a 60px fixed column, like the checkbox, and two 200px columns, which may take only 300px together
        const checkboxColumns = [getFixedColumn('checkbox', 60), contentColumn('a'), contentColumn('b'), contentColumn('d')];
        const columnWidths = {checkbox: 60, a: 200, b: 200, d: 300};

        // When the group is capped
        const cappedWidths = getCappedColumnGroupWidths({
            columns: checkboxColumns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['checkbox', 'a', 'b'], maxWidth: 300},
            availableColumnsWidth: 700,
        });

        // Then the two resizable columns give up the whole 160px, because the checkbox takes its 60px of the cap and never narrows
        expect(cappedWidths).toEqual({a: 120, b: 120});
    });

    it('leaves a column that is already narrower than the drag bound at its width', () => {
        // Given a group whose first column is 30px, under the drag bound, and which is 130px over its 300px cap
        const columnWidths = {a: 30, b: 200, c: 200, d: 300};

        // When the group is capped
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 300},
            availableColumnsWidth: 600,
        });

        // Then the other two give up the 130px, and the narrow one keeps its 30px instead of widening to the bound
        expect(cappedWidths).toEqual({a: 30, b: 135, c: 135});
    });

    it('leaves every column at its floor when the cap asks for a little less than the floors take', () => {
        // Given three 100px columns whose floors take 1px more than the group's cap
        const columnWidths = {a: 100, b: 100, c: 100, d: 300};

        // When the group is capped
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 3 * MIN_WIDTH - 1},
            availableColumnsWidth: 500,
        });

        // Then each stops exactly at its floor, so the group ends 1px past its cap and no column is a pixel wider than another
        expect(cappedWidths).toEqual({a: MIN_WIDTH, b: MIN_WIDTH, c: MIN_WIDTH});
    });

    it('narrows the columns after the held one first, so the column the user resized last keeps its width', () => {
        // Given a group of a 200px, a 300px and a 100px column that may take only 500px
        const columnWidths = {a: 200, b: 300, c: 100, d: 300};

        // When the group is capped with its first column held
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 500},
            availableColumnsWidth: 800,
            heldColumnKey: 'a',
        });

        // Then only the two columns after it narrow, by one factor, so the wider one gives up three times as much
        expect(cappedWidths).toEqual({b: 225, c: 75});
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

    it('narrows a column no further than its own drag floor, so the other columns of the group give up the rest', () => {
        // Given a group of two 200px columns that may take only 200px, whose second column can't be dragged below 150px
        const columnsWithDragFloor = [contentColumn('a'), {...contentColumn('b'), dragMinWidth: 150}, contentColumn('c')];
        const columnWidths = {a: 200, b: 200, c: 300};

        // When the group is capped
        const cappedWidths = getCappedColumnGroupWidths({
            columns: columnsWithDragFloor,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b'], maxWidth: 200},
            availableColumnsWidth: 700,
        });

        // Then the second column stops at its own drag floor, the same as when it is dragged, and the first one gives up the rest
        expect(cappedWidths).toEqual({a: 50, b: 150});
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

    it('stops the column growing once the column after it is at its own drag floor', () => {
        // Given a group that fills its 300px cap, whose second column can't be dragged below 150px
        const columnsWithDragFloor = [contentColumn('a'), {...contentColumn('b'), dragMinWidth: 150}, contentColumn('c')];
        const widths = {a: 100, b: 200, c: 300};

        // When the first column is dragged to 250px
        const groupWidths = getDraggedGroupColumnWidths({
            columns: columnsWithDragFloor,
            startWidths: widths,
            uncappedWidths: widths,
            cappedColumnGroup: {columnKeys: ['a', 'b'], maxWidth: 300},
            availableColumnsWidth: 600,
            columnKey: 'a',
            width: 250,
        });

        // Then it grows only into the 50px the second column can give up above its drag floor
        expect(groupWidths).toEqual({a: 150, b: 150});
    });

    it('gives the columns after it back the room the cap took, when the column narrows', () => {
        // Given a group at its cap whose last column the cap narrowed from 200px to 100px
        const uncappedWidths = {...startWidths, c: 200};

        // When its middle column is dragged 30px narrower
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'b', width: 70});

        // Then the last column grows by those 30px, toward the width it had before the cap
        expect(groupWidths).toEqual({b: 70, c: 130});
    });

    it('gives the columns after it back no more than the cap took from them', () => {
        // Given a group at its cap whose last column the cap narrowed from 120px to 100px
        const uncappedWidths = {...startWidths, c: 120};

        // When its middle column is dragged 50px narrower
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'b', width: 50});

        // Then the last column takes back only its 20px, so it never ends wider than it was before the cap
        expect(groupWidths).toEqual({b: 50, c: 120});
    });

    it('takes nothing from the columns after it while the group stays inside its cap', () => {
        // Given a group 30px inside its 300px cap, whose middle column is still 100px short of its uncapped width
        const insideCapWidths = {a: 100, b: 100, c: 70, d: 300};
        const uncappedWidths = {...insideCapWidths, b: 200};

        // When its first column is dragged 20px wider, which the group has room for
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths: insideCapWidths, uncappedWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'a', width: 120});

        // Then the columns after it keep their widths, because the drag fits in the 30px the group has under its cap
        expect(groupWidths).toEqual({a: 120, b: 100, c: 70});
    });

    it("doesn't let the group's last column grow past the cap, because no column after it in the group can make room", () => {
        // Given a group at its cap
        // When its last column is dragged 50px wider
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths: startWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'c', width: 150});

        // Then it keeps its width, because the group is at its cap and no column after it can give room
        expect(groupWidths).toEqual({c: 100});
    });

    it('leaves a fixed column after the dragged one at its width, so only the columns that resize make room', () => {
        // Given a group at its 300px cap whose middle column is a fixed 80px one, like a date
        const dateColumns = [contentColumn('a'), getFixedColumn('date', 80), contentColumn('c'), contentColumn('d')];
        const dateStartWidths = {a: 110, date: 80, c: 110, d: 300};

        // When its first column is dragged far wider
        const groupWidths = getDraggedGroupColumnWidths({
            columns: dateColumns,
            startWidths: dateStartWidths,
            uncappedWidths: dateStartWidths,
            cappedColumnGroup: {columnKeys: ['a', 'date', 'c'], maxWidth: 300},
            availableColumnsWidth: 600,
            columnKey: 'a',
            width: 400,
        });

        // Then only the last column goes to its floor, and the dragged one stops where the group is at its cap with the date still at 80px
        expect(groupWidths).toEqual({a: 300 - 80 - MIN_WIDTH, c: MIN_WIDTH});
    });

    it("gives the columns after it nothing when the cap didn't narrow them", () => {
        // Given a group at its cap whose columns all show their uncapped width
        // When its first column is dragged 30px narrower
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths: startWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'a', width: 70});

        // Then the two columns after it keep their 100px, because they have no room to take back
        expect(groupWidths).toEqual({a: 70, b: 100, c: 100});
    });

    it('gives the room back in proportion to what each column after it is short of its uncapped width', () => {
        // Given a group at its cap whose middle column is 100px short of its uncapped width and whose last column is 50px short
        const uncappedWidths = {...startWidths, b: 200, c: 150};

        // When its first column is dragged 30px narrower
        const groupWidths = getDraggedGroupColumnWidths({columns, startWidths, uncappedWidths, cappedColumnGroup, availableColumnsWidth: 600, columnKey: 'a', width: 70});

        // Then the middle column takes back 20px and the last one 10px
        expect(groupWidths).toEqual({a: 70, b: 120, c: 110});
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
