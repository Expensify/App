import {renderHook} from '@testing-library/react-native';

import useSearchColumnWidths from '@components/Search/hooks/useSearchColumnWidths';
import {PINNED_GROUP_TRAILING_INSET} from '@components/Search/pinnedCellStyles';
import {SearchColumnWidthsProvider, useSearchColumnStyles} from '@components/Search/SearchColumnWidthsContext';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import type {SearchColumnType, SearchTableColumn} from '@components/Search/types';
import {getColumnWidthValue} from '@components/Table/columnResize/columnWidthExpressions';
import {getAvailableColumnsWidth} from '@components/Table/columnResize/getResizableColumnLayout';

import useStyleUtils from '@hooks/useStyleUtils';

import getSearchColumnContentToMeasure from '@libs/getSearchColumnContentToMeasure';
import {getSearchTableRowChromeWidths} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';

import {buildTransactionRow} from '../../utils/collections/searchListItems';

// Text renders 10px per character, so a column's width follows its heading.
jest.mock('@libs/measureTextWidth', () => ({
    __esModule: true,
    default: (text: string) => text.length * 10,
    canMeasureText: () => true,
}));

const COLUMNS: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION, CONST.SEARCH.TABLE_COLUMNS.STATUS];

const TABLE_WIDTH = 1200;

function renderSearchColumnWidths(isColumnResizingEnabled: boolean, columns: SearchTableColumn[] = COLUMNS, data: SearchListItem[] = [], pinnedGroupTrailingInset = 0) {
    return renderHook(() =>
        useSearchColumnWidths({
            columns,
            data,
            getColumnContent: getSearchColumnContentToMeasure,
            tableWidth: TABLE_WIDTH,
            isEnabled: true,
            isColumnResizingEnabled,
            storedTableColumnWidths: undefined,
            pinnedGroupTrailingInset,
        }),
    ).result.current;
}

describe('useSearchColumnWidths', () => {
    it('sizes the columns exactly as before when resizing is off', () => {
        // Given a table of a fixed date, two free-text columns and a status badge

        // When it's sized with resizing off and with resizing on
        const withoutResizing = renderSearchColumnWidths(false);
        const withResizing = renderSearchColumnWidths(true);

        // Then turning resizing off lays nothing out for it and leaves the sizing every other path reads unchanged
        expect(withoutResizing.resizableLayout).toBeUndefined();
        expect(withoutResizing.columnWidths).toEqual(withResizing.columnWidths);
    });

    it('lets only the free-text columns resize, not the fixed date or the hugged status badge', () => {
        // Given a table of a fixed date, two free-text columns and a status badge

        // When the table is sized with resizing on
        const {resizableLayout} = renderSearchColumnWidths(true);

        // Then only the merchant and description edges drag
        expect(resizableLayout?.resizableColumnKeys).toEqual([CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]);
    });

    it('lays nothing out for resizing when no column resizes', () => {
        // Given a table of a fixed date and a hugged status badge only
        const columns: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.STATUS];

        // When the table is sized with resizing on
        const {resizableLayout} = renderSearchColumnWidths(true, columns);

        // Then there's no layout, so the table keeps its plain sizing and paints no edges
        expect(resizableLayout).toBeUndefined();
    });

    it('sizes the columns from their rows, with the badge hugged and the last free-text column taking the leftover', () => {
        // Given a row with a long merchant name and a short description, so merchant needs more than an equal share
        const data = [buildTransactionRow(1, '1', {formattedMerchant: 'A merchant name long enough to need room', comment: {comment: 'Lunch'}})];

        // When the table is sized from those rows with resizing on
        const {columnWidths, resizableLayout} = renderSearchColumnWidths(true, COLUMNS, data);
        const merchant = columnWidths[CONST.SEARCH.TABLE_COLUMNS.MERCHANT];
        const status = columnWidths[CONST.SEARCH.TABLE_COLUMNS.STATUS];

        // Then merchant takes exactly its content and the status badge hugs its content rather than sharing spare room
        expect(merchant?.width).toBe(merchant?.contentWidth);
        expect(status).toMatchObject({shouldHug: true, width: status?.contentWidth});

        // And the resizable layout pins the badge at that width, keeps merchant at its content width, and grows
        // description into whatever is left, so the columns fill the row exactly without overflowing it
        const resolvedColumnWidths = resizableLayout?.resolvedColumnWidths ?? {};
        const columnsWidthSum = Object.values(resolvedColumnWidths).reduce((sum, width) => sum + width, 0);

        expect(resolvedColumnWidths).toMatchObject({[CONST.SEARCH.TABLE_COLUMNS.MERCHANT]: merchant?.width, [CONST.SEARCH.TABLE_COLUMNS.STATUS]: status?.contentWidth});
        expect(resolvedColumnWidths[CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]).toBeGreaterThan(columnWidths[CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]?.contentWidth ?? 0);
        expect(columnsWidthSum).toBe(getAvailableColumnsWidth(TABLE_WIDTH, getSearchTableRowChromeWidths(COLUMNS.length)));
    });

    it('gives a row without a checkbox back both the checkbox and its gap', () => {
        // Given the same data columns on an expense row, which starts with a checkbox, and a trip row, which does not
        const data = [buildTransactionRow(1, '1', {formattedMerchant: 'Merchant', comment: {comment: 'Lunch'}})];
        const expenseRow: SearchTableColumn[] = [CONST.SEARCH.TABLE_ROW_SLOTS.SELECTION, ...COLUMNS, CONST.SEARCH.TABLE_ROW_SLOTS.ARROW];
        const tripRow: SearchTableColumn[] = [...COLUMNS, CONST.SEARCH.TABLE_ROW_SLOTS.ARROW];

        // When both tables are sized at the same width with resizing on
        const sumDataColumns = (rowColumns: SearchTableColumn[]) => {
            const {resizableLayout} = renderSearchColumnWidths(true, rowColumns, data);
            return COLUMNS.reduce((sum, column) => sum + (resizableLayout?.resolvedColumnWidths[column] ?? 0), 0);
        };

        // Then the trip row's data columns absorb exactly the width the checkbox and its gap took, so no band is left before the arrow
        expect(sumDataColumns(tripRow) - sumDataColumns(expenseRow)).toBe(variables.tableCheckboxColumnWidth + variables.searchTableColumnGap);
    });

    it("leaves the pinned group's trailing gap out of the columns' room, so pinning doesn't push the last column out of the row", () => {
        // Given a row with a long merchant name, so description grows into whatever room is left
        const data = [buildTransactionRow(1, '1', {formattedMerchant: 'A merchant name long enough to need room', comment: {comment: 'Lunch'}})];

        // When the table is sized without pins and with the room the pinned group keeps after its last column
        const withoutPins = renderSearchColumnWidths(true, COLUMNS, data);
        const withPins = renderSearchColumnWidths(true, COLUMNS, data, PINNED_GROUP_TRAILING_INSET);
        const getColumnsWidthSum = (result: typeof withPins) => Object.values(result.resizableLayout?.resolvedColumnWidths ?? {}).reduce((sum, width) => sum + width, 0);
        const getDescriptionWidth = (result: typeof withPins) => result.columnWidths[CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]?.width ?? 0;

        // Then both the plain sizing and the resizable layout give the columns exactly that gap less, so the row still ends at the table's edge
        expect(getColumnsWidthSum(withoutPins) - getColumnsWidthSum(withPins)).toBe(PINNED_GROUP_TRAILING_INSET);
        expect(getDescriptionWidth(withoutPins) - getDescriptionWidth(withPins)).toBe(PINNED_GROUP_TRAILING_INSET);
    });

    it('narrows the pinned columns to two thirds of the table once the user widened them past it', () => {
        // Given Merchant and Description pinned and dragged to 900px and 300px in a 1200px table, with two 400px columns after them
        const {MERCHANT, DESCRIPTION, FROM, TO, DATE, STATUS} = CONST.SEARCH.TABLE_COLUMNS;
        const storedTableColumnWidths = {
            availableColumnsWidth: 1000,
            columnWidths: {[MERCHANT]: 900, [DESCRIPTION]: 300, [FROM]: 400, [TO]: 400},
            resizedColumnKeys: [MERCHANT, DESCRIPTION, FROM, TO],
        };

        // When the table is sized with the pins holding
        const {resizableLayout} = renderHook(() =>
            useSearchColumnWidths({
                columns: [MERCHANT, DESCRIPTION, FROM, TO, DATE, STATUS],
                data: [],
                getColumnContent: getSearchColumnContentToMeasure,
                tableWidth: TABLE_WIDTH,
                isEnabled: true,
                isColumnResizingEnabled: true,
                storedTableColumnWidths,
                pinnedGroupTrailingInset: PINNED_GROUP_TRAILING_INSET,
                pinnedColumns: [MERCHANT, DESCRIPTION],
            }),
        ).result.current;

        // Then both narrow by the same factor until the pinned group, with its padding, gap and trailing gap, covers two thirds of
        // the table, so the columns after it still show
        const merchantWidth = resizableLayout?.resolvedColumnWidths[MERCHANT] ?? 0;
        const descriptionWidth = resizableLayout?.resolvedColumnWidths[DESCRIPTION] ?? 0;
        const groupWidth = variables.searchTableRowPaddingHorizontal + merchantWidth + variables.searchTableColumnGap + descriptionWidth + PINNED_GROUP_TRAILING_INSET;
        const visibleTableWidth = TABLE_WIDTH - variables.searchTableRowMarginHorizontal;
        expect(groupWidth).toBeGreaterThan((visibleTableWidth * 2) / 3 - 2);
        expect(groupWidth).toBeLessThanOrEqual((visibleTableWidth * 2) / 3);
        expect(merchantWidth / descriptionWidth).toBeCloseTo(3, 1);
    });
});

describe('useSearchColumnStyles', () => {
    it('pins a resizable column to its width custom property, and only a column of the sized table', () => {
        // Given a sized table whose merchant column resizes, rendering a description column of some inner table too
        const wrapper = ({children}: React.PropsWithChildren) => (
            <SearchColumnWidthsProvider
                columnWidths={{[CONST.SEARCH.TABLE_COLUMNS.MERCHANT]: {width: 200, minWidth: 100, contentWidth: 200, shouldHug: false}}}
                sizedColumns={new Set([CONST.SEARCH.TABLE_COLUMNS.MERCHANT])}
                columnOptions={{}}
                resizableColumnWidths={{[CONST.SEARCH.TABLE_COLUMNS.MERCHANT]: 200}}
            >
                {children}
            </SearchColumnWidthsProvider>
        );

        // When both columns resolve their styles
        const getSearchColumnStyles = renderHook(() => useSearchColumnStyles(), {wrapper}).result.current;
        const merchantStyle = getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
        const descriptionStyle = getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);

        // Then merchant reads the width a drag rewrites, without growing or shrinking, and the inner column keeps its styling
        expect(merchantStyle).toMatchObject({
            width: getColumnWidthValue(CONST.SEARCH.TABLE_COLUMNS.MERCHANT, 200),
            minWidth: getColumnWidthValue(CONST.SEARCH.TABLE_COLUMNS.MERCHANT, 200),
            flexGrow: 0,
            flexShrink: 0,
        });
        expect(descriptionStyle.width).not.toEqual(getColumnWidthValue(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION, 200));
    });

    it('leaves every column as styled outside the Search table', () => {
        // Given a row rendered with no Search provider, like the Money Request report's

        // When a column that resizes in Search resolves its styles
        const {getSearchColumnStyles, StyleUtils} = renderHook(() => ({getSearchColumnStyles: useSearchColumnStyles(), StyleUtils: useStyleUtils()})).result.current;

        // Then it keeps exactly the styling it has without the Search table
        expect(getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.MERCHANT)).toEqual(StyleUtils.getReportTableColumnStyles(CONST.SEARCH.TABLE_COLUMNS.MERCHANT));
    });
});
