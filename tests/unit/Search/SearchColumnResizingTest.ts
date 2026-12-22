import {getAvailableColumnsWidth} from '@components/Table/columnResize/getResizableColumnLayout';

import {getSearchColumnResizingID, savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {getSearchTablePinnedColumnGroup, getSearchTableRowChromeWidths, getSearchTableRowInsetWidth} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

describe('getSearchColumnResizingID', () => {
    it('stores every search under its own ID', () => {
        // Given the Expenses and Reports suggested searches, a to-do search, and a saved search
        const searches = [
            {type: CONST.SEARCH.DATA_TYPES.EXPENSE, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES},
            {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS},
            {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE},
            {type: CONST.SEARCH.DATA_TYPES.EXPENSE, searchKey: savedSearchIDToSearchKey('123')},
        ];

        // When each one's ID is built
        const ids = searches.map(({type, searchKey}) => getSearchColumnResizingID(type, searchKey));

        // Then no two share an entry, so resizing one search never changes another's widths
        expect(ids).toEqual(['search:expense:expenses', 'search:expense-report:reports', 'search:expense-report:approve', 'search:expense:savedSearch_123']);
    });

    it('keeps a search edited to another data type apart from its original columns', () => {
        // Given a saved search that was edited from expenses to reports
        const searchKey = savedSearchIDToSearchKey('123');

        // When the ID is built for each type
        const expenseID = getSearchColumnResizingID(CONST.SEARCH.DATA_TYPES.EXPENSE, searchKey);
        const reportID = getSearchColumnResizingID(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, searchKey);

        // Then the report columns don't replay widths saved for the expense columns
        expect(expenseID).not.toBe(reportID);
    });

    it('falls back to one ID per data type when no search matches the query', () => {
        // Given queries that match no suggested or saved search
        const types = [CONST.SEARCH.DATA_TYPES.INVOICE, CONST.SEARCH.DATA_TYPES.TASK];

        // When each one's ID is built
        const ids = types.map((type) => getSearchColumnResizingID(type, undefined));

        // Then they share their data type's layout
        expect(ids).toEqual(['search:invoice', 'search:task']);
    });
});

describe('getSearchTableRowChromeWidths', () => {
    it('leaves the resizable columns exactly the room the dynamic sizing and the scroller give them', () => {
        // Given a table of seven columns, 1200.6px wide
        const columnCount = 7;
        const tableWidth = 1200.6;

        // When the resize layout works out the room its columns share
        const availableColumnsWidth = getAvailableColumnsWidth(tableWidth, getSearchTableRowChromeWidths(columnCount));

        // Then it subtracts the same inset the rest of the Search table does, floored to whole px like the tracks
        expect(availableColumnsWidth).toBe(Math.floor(tableWidth - getSearchTableRowInsetWidth(columnCount)));
    });

    it("spends the pinned group's trailing gap like one more gap between columns", () => {
        // Given a table of seven columns, 1200px wide, whose pinned group keeps a gap after its last column
        const columnCount = 7;
        const tableWidth = 1200;
        const pinnedGroupTrailingInset = variables.searchTableColumnGap;

        // When the resize layout works out the room its columns share, with and without the pins
        const withoutPins = getAvailableColumnsWidth(tableWidth, getSearchTableRowChromeWidths(columnCount));
        const withPins = getAvailableColumnsWidth(tableWidth, getSearchTableRowChromeWidths(columnCount, pinnedGroupTrailingInset));

        // Then the columns get that gap less room, so pinning doesn't push the last column out of the row,
        // and the scroller subtracts the same, so the two still agree on whether the table fits
        expect(withoutPins - withPins).toBe(pinnedGroupTrailingInset);
        expect(withPins).toBe(Math.floor(tableWidth - getSearchTableRowInsetWidth(columnCount, pinnedGroupTrailingInset)));
    });
});

describe('getSearchTablePinnedColumnGroup', () => {
    const {SELECTION, ARROW} = CONST.SEARCH.TABLE_ROW_SLOTS;
    const {MERCHANT, DESCRIPTION, DATE} = CONST.SEARCH.TABLE_COLUMNS;
    const tableWidth = 900;
    const pinnedGroupTrailingInset = variables.searchTableColumnGap;
    // Written out as two thirds, so these tests fail if the share changes.
    const maxGroupShareWidth = Math.floor(((tableWidth - variables.searchTableRowMarginHorizontal) * 2) / 3);

    it('caps the checkbox and the leading pinned columns at two thirds of the table, less what the group spends around them', () => {
        // Given a table whose Merchant and Description columns are pinned, with a column gap kept after the group
        const columns = [SELECTION, MERCHANT, DESCRIPTION, DATE, ARROW];

        // When the pinned group is worked out
        const group = getSearchTablePinnedColumnGroup(columns, [MERCHANT, DESCRIPTION], tableWidth, pinnedGroupTrailingInset);

        // Then it holds the checkbox and both pinned columns, which may take two thirds of the table's width after the wrapper's margin,
        // less the row padding before them, the two gaps between them and the gap after them
        expect(group).toEqual({
            columnKeys: [SELECTION, MERCHANT, DESCRIPTION],
            maxWidth: maxGroupShareWidth - variables.searchTableRowPaddingHorizontal - 2 * variables.searchTableColumnGap - pinnedGroupTrailingInset,
        });
    });

    it('stops at the arrow when every data column is pinned', () => {
        // Given a table whose only data column is pinned
        const columns = [SELECTION, MERCHANT, ARROW];

        // When the pinned group is worked out
        const group = getSearchTablePinnedColumnGroup(columns, [MERCHANT], tableWidth, pinnedGroupTrailingInset);

        // Then the arrow stays out of it, since it never sticks
        expect(group?.columnKeys).toEqual([SELECTION, MERCHANT]);
    });

    it('holds every column when all of them are pinned and no arrow follows', () => {
        // Given a table without an arrow whose two data columns are both pinned
        const columns = [SELECTION, MERCHANT, DESCRIPTION];

        // When the pinned group is worked out
        const group = getSearchTablePinnedColumnGroup(columns, [MERCHANT, DESCRIPTION], tableWidth, pinnedGroupTrailingInset);

        // Then the last column is in the group too, because no column is left to end it
        expect(group?.columnKeys).toEqual(columns);
    });

    it('takes only the pinned columns that lead the row, the way the rows group them', () => {
        // Given Merchant and Description pinned, with unpinned Date rendered between them
        const columns = [SELECTION, MERCHANT, DATE, DESCRIPTION, ARROW];

        // When the pinned group is worked out
        const group = getSearchTablePinnedColumnGroup(columns, [MERCHANT, DESCRIPTION], tableWidth, pinnedGroupTrailingInset);

        // Then it stops at Date, since a row only sticks the pinned columns before its first unpinned one
        expect(group?.columnKeys).toEqual([SELECTION, MERCHANT]);
    });

    it('leaves out a pinned column the table does not show', () => {
        // Given Description pinned but not shown, next to the shown and pinned Merchant
        const columns = [SELECTION, MERCHANT, DATE, ARROW];

        // When the pinned group is worked out
        const group = getSearchTablePinnedColumnGroup(columns, [DESCRIPTION, MERCHANT], tableWidth, pinnedGroupTrailingInset);

        // Then the group is the checkbox and Merchant, and no gap is counted for the hidden column
        expect(group).toEqual({
            columnKeys: [SELECTION, MERCHANT],
            maxWidth: maxGroupShareWidth - variables.searchTableRowPaddingHorizontal - variables.searchTableColumnGap - pinnedGroupTrailingInset,
        });
    });

    it('caps the pinned columns of a row that renders no checkbox', () => {
        // Given a row without the selection slot, like a report row while reports can't be selected
        const columns = [MERCHANT, DESCRIPTION, DATE, ARROW];

        // When the pinned group is worked out
        const group = getSearchTablePinnedColumnGroup(columns, [MERCHANT, DESCRIPTION], tableWidth, pinnedGroupTrailingInset);

        // Then the group is the two columns, with the one gap between them
        expect(group).toEqual({
            columnKeys: [MERCHANT, DESCRIPTION],
            maxWidth: maxGroupShareWidth - variables.searchTableRowPaddingHorizontal - variables.searchTableColumnGap - pinnedGroupTrailingInset,
        });
    });

    it('caps nothing while no column is pinned', () => {
        // Given a table with nothing pinned, or pins that don't hold
        // When the pinned group is worked out
        const group = getSearchTablePinnedColumnGroup([SELECTION, MERCHANT, ARROW], [], tableWidth, 0);

        // Then there is none, so the checkbox alone is never capped
        expect(group).toBeUndefined();
    });
});
