import {render} from '@testing-library/react-native';

import useSearchColumnWidths from '@components/Search/hooks/useSearchColumnWidths';
import SearchListViewLayout from '@components/Search/SearchListViewLayout';
import type {SearchColumnType} from '@components/Search/types';
import useStoredColumnWidths from '@components/Table/columnResize/useStoredColumnWidths';

import type {SearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';

import React from 'react';

const mockSearchQueryContext: {currentSearchKey: SearchKey | undefined} = {currentSearchKey: undefined};
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => mockSearchQueryContext,
}));

jest.mock('@hooks/usePolicyForMovingExpenses', () => () => ({policyForMovingExpensesID: undefined}));

jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => true}));

jest.mock('@libs/measureTextWidth', () => ({
    __esModule: true,
    default: (text: string) => text.length * 10,
    canMeasureText: () => true,
}));

jest.mock('@components/Table/columnResize/useStoredColumnWidths', () => ({
    __esModule: true,
    default: jest.fn(() => undefined),
}));

const MEASURED_TABLE_WIDTH = 1000;
const VERTICAL_SCROLLBAR_WIDTH = 15;

jest.mock('@components/Search/hooks/useSearchTableWidth', () => () => ({tableWidthRef: {current: null}, tableWidth: MEASURED_TABLE_WIDTH, onTableLayout: () => {}}));

jest.mock('@hooks/useVerticalScrollbarWidth', () => () => ({scrollbarWidth: VERTICAL_SCROLLBAR_WIDTH, measureScrollbarRef: () => {}}));

jest.mock('@components/Search/hooks/useSearchColumnWidths', () => ({
    __esModule: true,
    default: jest.fn(() => ({columnWidths: {date: {minWidth: 100, contentWidth: 120}}, resizableLayout: undefined})),
}));

const mockHorizontalTableScrollProps: Array<{availableWidth?: number}> = [];
jest.mock('@components/Search/primitives/HorizontalTableScroll', () => ({
    __esModule: true,
    default: ({children, ...props}: {availableWidth?: number; children: React.ReactNode}) => {
        mockHorizontalTableScrollProps.push(props);
        return children;
    },
}));

const COLUMNS: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TITLE, CONST.SEARCH.TABLE_COLUMNS.TOTAL];

function renderLayoutFor(searchKey: SearchKey) {
    mockSearchQueryContext.currentSearchKey = searchKey;

    render(
        <SearchListViewLayout
            columns={COLUMNS}
            type={CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}
            isActionColumnWide={false}
            columnSizeOptions={{}}
            isHeaderVisible
            dataKey={undefined}
            isKeyboardShown={false}
            safeAreaPaddingBottomStyle={{}}
            containerStyle={{}}
            data={[]}
        >
            {null}
        </SearchListViewLayout>,
    );
}

describe('SearchListViewLayout', () => {
    beforeEach(() => {
        jest.mocked(useStoredColumnWidths).mockClear();
        jest.mocked(useSearchColumnWidths).mockClear();
        mockHorizontalTableScrollProps.length = 0;
        mockSearchQueryContext.currentSearchKey = undefined;
    });

    it('reads the column widths saved for the current search, not for every search of its data type', () => {
        // Given two searches with the same data type, so their tables show the same columns
        const reportsSearchKey = CONST.SEARCH.SEARCH_KEYS.REPORTS;
        const submitSearchKey = CONST.SEARCH.SEARCH_KEYS.SUBMIT;

        // When the table is rendered for each of them
        renderLayoutFor(reportsSearchKey);
        renderLayoutFor(submitSearchKey);

        // Then each one reads its own widths, so resizing a column on Reports leaves Submit untouched
        expect(useStoredColumnWidths).toHaveBeenCalledWith('search:expense-report:reports');
        expect(useStoredColumnWidths).toHaveBeenCalledWith('search:expense-report:submit');
        expect(useStoredColumnWidths).not.toHaveBeenCalledWith('search:expense-report');
    });

    it("decides whether to scroll on the width without the list's scrollbar, and sizes the columns to the width the bar leaves", () => {
        // Given a 1000px wide table whose list shows a 15px classic vertical scrollbar while it scrolls both ways
        // When the table is rendered
        renderLayoutFor(CONST.SEARCH.SEARCH_KEYS.EXPENSES);

        // Then the scroller decides on the full 1000px, since the list hides its vertical scrollbar until it scrolls sideways, so a table
        // that fits without the bar never starts scrolling just to show it and stays scrolling at the same width
        expect(mockHorizontalTableScrollProps.at(-1)?.availableWidth).toBe(MEASURED_TABLE_WIDTH);
        // And the columns are still sized to the 985px the bar leaves while it shows
        expect(useSearchColumnWidths).toHaveBeenLastCalledWith(expect.objectContaining({tableWidth: MEASURED_TABLE_WIDTH - VERTICAL_SCROLLBAR_WIDTH}));
    });
});
