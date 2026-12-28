import {render} from '@testing-library/react-native';

import ReportTableColumnSizing from '@components/MoneyRequestReportView/ReportTableColumnSizing';
import useSearchColumnWidths from '@components/Search/hooks/useSearchColumnWidths';
import useSearchTableWidth from '@components/Search/hooks/useSearchTableWidth';
import type {SearchColumnType} from '@components/Search/types';
import type {PersistedColumnLayout} from '@components/Table/columnResize/getPersistedColumnLayout';

import CONST from '@src/CONST';

import React from 'react';

const MEASURED_TABLE_WIDTH = 1000;
const MIN_TABLE_WIDTH = 232;

jest.mock('@hooks/useOnyx', () => () => [undefined]);

jest.mock('@components/Table/columnResize/useStoredColumnWidths', () => () => undefined);

jest.mock('@components/Search/hooks/useSearchTableWidth', () => ({
    __esModule: true,
    default: jest.fn(() => ({tableWidthRef: {current: null}, tableWidth: MEASURED_TABLE_WIDTH, onTableLayout: () => {}})),
}));

jest.mock('@components/Search/hooks/useSearchColumnWidths', () => ({
    __esModule: true,
    default: jest.fn(() => ({columnWidths: {}, resizableLayout: undefined})),
}));

const mockRenderedScopes: unknown[] = [];
jest.mock('@components/Search/SearchColumnResizeScope', () => ({
    __esModule: true,
    default: ({children, tableSizing}: {children: React.ReactNode; tableSizing: unknown}) => {
        mockRenderedScopes.push(tableSizing);
        return children;
    },
}));

function renderSizing(isResizable: boolean, columns: SearchColumnType[]) {
    const renderTable = jest.fn<React.ReactNode, [number | string]>(() => null);
    render(
        <ReportTableColumnSizing
            isResizable={isResizable}
            columns={columns}
            transactions={[]}
            measurementContext={{policyCategories: undefined, policyTags: undefined}}
            columnSizeOptions={{}}
            minTableWidth={MIN_TABLE_WIDTH}
        >
            {renderTable}
        </ReportTableColumnSizing>,
    );
    return renderTable;
}

describe('ReportTableColumnSizing', () => {
    beforeEach(() => {
        jest.mocked(useSearchTableWidth).mockClear();
        jest.mocked(useSearchColumnWidths).mockClear();
        mockRenderedScopes.length = 0;
    });

    it('renders the table at its styled width and measures nothing while resizing is off', () => {
        // Given resizing is off, as it is for an empty report, a narrow or medium layout, or a platform that can't measure text
        // When the report table is rendered
        const renderTable = renderSizing(false, [CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);

        // Then it gets its styled width, and nothing subscribes, measures or wraps it
        expect(renderTable).toHaveBeenLastCalledWith(MIN_TABLE_WIDTH);
        expect(useSearchTableWidth).not.toHaveBeenCalled();
        expect(useSearchColumnWidths).not.toHaveBeenCalled();
        expect(mockRenderedScopes).toHaveLength(0);
    });

    it('renders the table inside the resize scope at the width its resized columns add up to', () => {
        // Given a free-text column the user can resize, so the columns have a resizable layout
        const scrollWidth = 'calc(var(--merchant) + 400px)';
        const resizableLayout: PersistedColumnLayout = {
            gridTemplateColumns: [],
            scrollWidth,
            rowWidth: scrollWidth,
            resizableColumnKeys: [CONST.SEARCH.TABLE_COLUMNS.MERCHANT],
            getResizedColumnWidths: () => ({}),
            resolvedColumnWidths: {},
            dragMinWidths: {},
            getTargetColumnWidth: () => undefined,
            getStoredTableColumnWidths: () => null,
            getShownTableColumnWidths: () => null,
        };
        jest.mocked(useSearchColumnWidths).mockReturnValue({columnWidths: {}, resizableLayout});

        // When the report table is rendered with resizing on
        const renderTable = renderSizing(true, [CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);

        // Then the table is wrapped in the resize scope, so its edges can be dragged, and scrolls to its columns' total width
        expect(mockRenderedScopes).toHaveLength(1);
        expect(renderTable).toHaveBeenLastCalledWith(scrollWidth);
    });

    it('fills the pane when no visible column can be resized', () => {
        // Given only fixed-width columns are visible, so there is no resizable layout to size the table from
        jest.mocked(useSearchColumnWidths).mockReturnValue({columnWidths: {}, resizableLayout: undefined});

        // When the report table is rendered with resizing on in a pane wider than its minimum
        const renderTable = renderSizing(true, [CONST.SEARCH.TABLE_COLUMNS.TYPE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);

        // Then it takes the pane's full width rather than shrinking to its minimum, which truncated amounts and violations
        expect(renderTable).toHaveBeenLastCalledWith(MEASURED_TABLE_WIDTH);
    });
});
