/**
 * Sizes the report's expense table from its content and lets the user drag its column edges behind the
 * `resizableTableColumns` beta, with the same hooks and scope the Search table uses.
 */
import useSearchColumnWidths from '@components/Search/hooks/useSearchColumnWidths';
import useSearchTableWidth from '@components/Search/hooks/useSearchTableWidth';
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

import {View} from 'react-native';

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

    /** Width the table scrolls to when its columns are not resized. */
    minTableWidth: number;

    /** Renders the table at the width it scrolls to, which is a CSS expression while its columns resize. */
    children: (contentWidth: number | string) => React.ReactNode;
};

function ResizableReportTable({columns, transactions, measurementContext, columnSizeOptions, minTableWidth, children}: Omit<ReportTableColumnSizingProps, 'isResizable'>) {
    const styles = useThemeStyles();
    const [nonPersonalAndWorkspaceCards] = useOnyx(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);
    const columnResizingID = CONST.TABLES.COLUMN_RESIZING_IDS.REPORT_TRANSACTIONS;
    const storedTableColumnWidths = useStoredColumnWidths(columnResizingID);
    const {tableWidthRef, tableWidth, onTableLayout} = useSearchTableWidth();

    const {columnWidths, resizableLayout} = useSearchColumnWidths({
        columns,
        data: transactions,
        getColumnContent: (column, transaction, translate) => getTransactionColumnContentToMeasure(column, transaction, translate, {...measurementContext, nonPersonalAndWorkspaceCards}),
        tableWidth,
        isEnabled: true,
        columnSizeOptions,
        isColumnResizingEnabled: true,
        storedTableColumnWidths,
    });

    return (
        <View
            ref={tableWidthRef}
            style={styles.w100}
            onLayout={onTableLayout}
        >
            <SearchColumnResizeScope
                columns={columns}
                columnWidths={columnWidths}
                columnSizeOptions={columnSizeOptions}
                resizableLayout={resizableLayout}
                columnResizingID={columnResizingID}
                hasStoredColumnWidths={!!storedTableColumnWidths}
            >
                {children(resizableLayout?.scrollWidth ?? minTableWidth)}
            </SearchColumnResizeScope>
        </View>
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
