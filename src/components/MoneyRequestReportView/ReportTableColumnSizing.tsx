/**
 * Sizes the report's expense table from its content and lets the user drag its column edges behind the
 * `resizableTableColumns` beta, with the same hooks and scope the Search table uses.
 */
import useSearchTableSizing from '@components/Search/hooks/useSearchTableSizing';
import SearchColumnResizeScope from '@components/Search/SearchColumnResizeScope';
import type {SearchColumnType} from '@components/Search/types';
import useStoredColumnWidths from '@components/Table/columnResize/useStoredColumnWidths';

import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import type {MeasurableTransaction, SearchColumnMeasurementContext} from '@libs/getSearchColumnContentToMeasure';
import {getTransactionColumnContentToMeasure} from '@libs/getSearchColumnContentToMeasure';

import type {GetReportTableColumnStylesParams} from '@styles/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type React from 'react';

type ReportTableColumnSizingProps = {
    /** Whether the user can drag the column edges. Off, the table renders exactly as it is styled. */
    isResizable: boolean;

    /** The columns the table renders, in order. */
    columns: SearchColumnType[];

    /** The rows the free-text columns are sized from. */
    transactions: MeasurableTransaction[];

    /** The report policy's categories and tags, so the GL code columns are sized from the codes they render. */
    measurementContext: Pick<SearchColumnMeasurementContext, 'policyCategories' | 'policyTags'>;

    /** Which columns render in their wider variant, as the header and rows are told. */
    columnSizeOptions: GetReportTableColumnStylesParams;

    /** Narrowest the table renders when no column resizes. It fills the pane when the pane is wider. */
    minTableWidth: number;

    /** Renders the table at the width it scrolls to, which is a CSS expression while its columns resize. */
    children: (contentWidth: number | string) => React.ReactNode;
};

function ResizableReportTable({columns, transactions, measurementContext, columnSizeOptions, minTableWidth, children}: Omit<ReportTableColumnSizingProps, 'isResizable'>) {
    const styles = useThemeStyles();
    const [nonPersonalAndWorkspaceCards] = useOnyx(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);
    const columnResizingID = CONST.TABLES.COLUMN_RESIZING_IDS.REPORT_TRANSACTIONS;
    const storedTableColumnWidths = useStoredColumnWidths(columnResizingID);

    const tableSizing = useSearchTableSizing({
        columns: [CONST.SEARCH.TABLE_ROW_SLOTS.SELECTION, ...columns, CONST.SEARCH.TABLE_ROW_SLOTS.ARROW],
        data: transactions,
        getColumnContent: (column, transaction, translate) => getTransactionColumnContentToMeasure(column, transaction, translate, {...measurementContext, nonPersonalAndWorkspaceCards}),
        isEnabled: true,
        columnSizeOptions,
        columnResizingID,
        storedTableColumnWidths,
    });

    return (
        <SearchColumnResizeScope
            tableSizing={tableSizing}
            style={styles.w100}
        >
            {children(tableSizing.resizableLayout?.scrollWidth ?? Math.max(minTableWidth, tableSizing.measuredTableWidth))}
        </SearchColumnResizeScope>
    );
}

/** Left off, the table keeps the widths it is styled with and nothing here subscribes or measures. */
function ReportTableColumnSizing({isResizable, children, ...props}: ReportTableColumnSizingProps) {
    if (!isResizable) {
        return children(props.minTableWidth);
    }

    return <ResizableReportTable {...props}>{children}</ResizableReportTable>;
}

export default ReportTableColumnSizing;
export type {ReportTableColumnSizingProps};
