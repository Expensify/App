import getCappedColumnGroupWidths, {getDraggedGroupColumnWidths} from '@components/Table/columnResize/getCappedColumnGroupWidths';
import type {ResizableColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';

import CONST from '@src/CONST';

const {MIN_WIDTH} = CONST.TABLES.COLUMN_RESIZE;

/** A headed column sized from its content. */
function contentColumn(key: string): ResizableColumn {
    return {key, label: key, declaredWidth: undefined, contentWidth: 0, minWidth: 0, maxWidth: Number.POSITIVE_INFINITY};
}

const columns = ['a', 'b', 'c', 'd'].map(contentColumn);

describe('getCappedColumnGroupWidths', () => {
    it('narrows the columns after the held one first, so the column the user resized last keeps its width', () => {
        // Given a group of three 200px columns that may take only 400px, in a row that overflows by 200px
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

    it('narrows the whole group, the held column included, once the columns after it are at their floors', () => {
        // Given a group whose last column is already near its floor, 160px over its 300px cap in a row that overflows as much
        const columnWidths = {a: 200, b: 200, c: 60, d: 300};

        // When the group is capped with its middle column held
        const cappedWidths = getCappedColumnGroupWidths({
            columns,
            columnWidths,
            cappedColumnGroup: {columnKeys: ['a', 'b', 'c'], maxWidth: 300},
            availableColumnsWidth: 600,
            heldColumnKey: 'b',
        });

        // Then the last column stops at its floor and the other two share what is still over the cap
        expect(cappedWidths).toEqual({a: (300 - MIN_WIDTH) / 2, b: (300 - MIN_WIDTH) / 2, c: MIN_WIDTH});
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

    it('keeps a group past its cap about as wide, rather than narrowing it when a drag starts', () => {
        // Given a group of 150px columns narrowed only by the 50px the row overflows, so it stays past its 300px cap
        const uncappedWidths = {a: 150, b: 150, c: 150, d: 300};
        const narrowedWidths = {a: 133, b: 133, c: 133, d: 300};

        // When its middle column is dragged 30px wider
        const groupWidths = getDraggedGroupColumnWidths({
            columns,
            startWidths: narrowedWidths,
            uncappedWidths,
            cappedColumnGroup,
            availableColumnsWidth: 700,
            columnKey: 'b',
            width: 163,
        });

        // Then the column after it gives up what the row now overflows by, and the group stays 400px wide
        expect(groupWidths).toEqual({b: 163, c: 104});
    });
});
