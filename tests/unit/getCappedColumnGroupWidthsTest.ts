import getCappedColumnGroupWidths from '@components/Table/columnResize/getCappedColumnGroupWidths';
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

        // Then the call returns whole px widths inside the cap. Rounding counts the first column as at its floor in one pass and
        // above it in the next, and the passes still end
        expect(cappedWidths).toEqual({a: MIN_WIDTH, b: 85});
    });
});
